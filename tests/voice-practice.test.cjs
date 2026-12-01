const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { read, root } = require('../scripts/project.cjs');
const { runtime } = require('./helpers/runtime.cjs');

const load = () => import('../supabase/functions/_shared/voice-practice.ts');
const json = (status, body) => new Response(JSON.stringify(body), { status });
const transcript = 'Welcome to the bridge. You can see lights along the river.';
const feedback = { strength: 'detail', quote: 'lights along the river', next: 'closing', try: 'I recommend looking at the lights.' };
const longer = `${transcript} First we walk to the water and watch the boats go by. On a clear evening you can also see the city lights from the bridge.`;
const criteriaKeys = ['task', 'coherence', 'range', 'accuracy', 'fluency'];
const cefr = { range: ['A2', 'B1'], criteria: Object.fromEntries(criteriaKeys.map(key => [key, { band: 'A2', evidence: ['watch the boats go by'] }])), confidence: 'medium' };
const reviewed = { id: 'learner', app_metadata: { echolac_verified_adult: true } };

function wavAudio(seconds) {
  const encode = vm.runInNewContext(read('lib/pron/constants.js') + read('lib/pron/cloud.js') + '\npronWav;');
  return Buffer.from(encode(new Float32Array(16000 * seconds))).toString('base64');
}

function setup(options = {}) {
  const calls = [];
  // Same strict shapes as the dependency injected by the Edge Function entry point.
  const parse = body => {
    if (!body || !['guide', 'story'].includes(body.mode)) return null;
    const keys = Object.keys(body).sort().join(',');
    if (keys === 'mode') return body;
    const valid = body.consent === true && typeof body.audio === 'string'
      && (keys === 'audio,consent,mode' || keys === 'audio,consent,mode,place,readSample' && body.readSample === true && body.mode === 'guide' && /^[a-z0-9-]+$/.test(body.place));
    return valid ? body : null;
  };
  const parseFeedback = body => {
    if (!body || !['next,quote,strength,try', 'next,quote,revisions,strength,try'].includes(Object.keys(body).sort().join(','))) return null;
    if (body.revisions && (!Array.isArray(body.revisions) || body.revisions.length < 1 || body.revisions.length > 2
      || body.revisions.some(item => typeof item.from !== 'string' || typeof item.to !== 'string'))) return null;
    return ['opening', 'detail', 'closing'].includes(body.next) && ['opening', 'detail', 'closing'].includes(body.strength)
      && typeof body.quote === 'string' && typeof body.try === 'string' ? body : null;
  };
  return {
    calls,
    deps: {
      url: 'https://db.example.test', key: 'service-test', env: options.env ?? { GROQ_API_KEY: 'test' },
      parse, parseFeedback,
      async fetch(url, init) {
        const path = new URL(url).pathname;
        calls.push({ path, init });
        if (path === '/auth/v1/user') return json(200, options.user || reviewed);
        if (path === '/rest/v1/profiles') return json(200, [{ voice_upload_consent_at: options.noVoiceConsent ? null : '2026-11-29T10:00:00Z' }]);
        if (path.endsWith('/pron_quota_take')) {
          const requested = calls.filter(c => c.path === path).length;
          return json(200, requested > (options.quota ?? Infinity) ? null : requested);
        }
        if (path.endsWith('/ai_project_quota_take')) return json(200, 1);
        if (path.endsWith('/audio/transcriptions')) {
          return json(200, { text: options.transcript ?? transcript, words: options.timestamps,
            segments: [{ avg_logprob: options.logprob ?? -0.1, no_speech_prob: 0.01 }] });
        }
        const delta = { choices: [{ delta: { content: JSON.stringify(options.feedback ?? feedback) } }] };
        return new Response(`data: ${JSON.stringify(delta)}\n\ndata: [DONE]\n\n`);
      },
    },
  };
}

async function run(body, opts = {}) {
  const { voicePractice } = await load(), { deps, calls } = setup(opts);
  const req = new Request('https://fn.example.test/voice-practice', {
    method: 'POST', headers: { Authorization: 'Bearer test-session' }, body: JSON.stringify(body),
  });
  const response = await voicePractice(req, deps);
  return { status: response.status, body: await response.json(), calls };
}

test('preflight checks current approval without audio or quota; retired and user-managed flags fail', async () => {
  const ok = await run({ mode: 'story' });
  assert.deepEqual([ok.status, ok.body, ok.calls.map(c => c.path)], [200, { available: true }, ['/auth/v1/user', '/rest/v1/profiles']]);
  const legacy = await run({ mode: 'story', consent: true, audio: 'AA==' }, {
    user: { id: 'learner', app_metadata: {}, user_metadata: { echolac_verified_adult: true } },
  });
  assert.deepEqual([legacy.status, legacy.calls.length], [403, 1]);
  const noProvider = await run({ mode: 'guide' }, { env: {} });
  assert.deepEqual([noProvider.status, noProvider.body.error, noProvider.calls.length], [503, 'unavailable', 2]);

  const revoked = await run({ mode: 'story', consent: true, audio: 'AA==' }, { user: { id: 'learner', app_metadata: {} } });
  assert.deepEqual([revoked.status, revoked.calls.length], [403, 1]);
  const noConsent = await run({ mode: 'story', consent: true, audio: 'AA==' }, { noVoiceConsent: true });
  assert.deepEqual([noConsent.status, noConsent.calls.map(c => c.path)], [403, ['/auth/v1/user', '/rest/v1/profiles']]);
});

test('consent, WAV duration and quotas are enforced before sending a recording', async () => {
  const audio = wavAudio(30);
  for (const payload of [{ mode: 'guide', audio }, { mode: 'guide', consent: false, audio }]) {
    const noConsent = await run(payload);
    assert.deepEqual([noConsent.status, noConsent.calls.length], [400, 2]);
  }
  const tooLong = await run({ mode: 'guide', consent: true, audio: wavAudio(31) });
  assert.deepEqual([tooLong.status, tooLong.body.error, tooLong.calls.length], [400, 'audio', 2]);
  const huge = await run({ mode: 'story', consent: true, audio: 'A'.repeat(2_561_000) });
  assert.deepEqual([huge.status, huge.calls.length], [400, 2]);
  const quota = await run({ mode: 'guide', consent: true, audio }, { quota: 1 });
  assert.deepEqual([quota.status, quota.calls.length], [429, 4]);
  const success = await run({ mode: 'guide', consent: true, audio });
  assert.equal(success.status, 200);
  assert.deepEqual(success.body, { ...feedback, wordCount: 11, cefr: null });
  assert.deepEqual(success.calls.map(c => c.path), [
    '/auth/v1/user', '/rest/v1/profiles', '/rest/v1/rpc/pron_quota_take', '/rest/v1/rpc/pron_quota_take', '/openai/v1/audio/transcriptions',
    '/rest/v1/rpc/ai_project_quota_take', '/openai/v1/chat/completions',
  ]);
  assert.equal(success.calls[4].init.body.get('file').size, 44 + 30 * 32000);
  const prompt = JSON.parse(success.calls.at(-1).init.body).messages;
  assert.deepEqual(prompt[1], { role: 'user', content: transcript });
  const story = await run({ mode: 'story', consent: true, audio: wavAudio(60) });
  assert.equal(story.status, 200);
  assert.equal(story.calls.filter(c => c.path.endsWith('/pron_quota_take')).length, 4);
  assert.match(JSON.parse(story.calls.at(-1).init.body).messages[0].content, /one-minute hometown story/);
});

test('E-04 scores either free-speaking activity in the existing LLM call and includes timing when available', async () => {
  const tokens = longer.split(' ');
  const timestamps = tokens.map((word, i) => ({ word, start: i * 0.5, end: (i + 1) * 0.5 }));
  for (const mode of ['story', 'guide']) {
    const result = await run({ mode, consent: true, audio: wavAudio(20) }, { transcript: longer, feedback: { ...feedback, cefr }, timestamps });
    assert.equal(result.status, 200);
    assert.deepEqual(result.body.cefr, { ...cefr, rubricVersion: '2026-12-02-v1' });
    assert.equal(result.body.wordCount, tokens.length);
    assert.equal(result.body.wordsPerMinute, 120);
    for (const path of ['/chat/completions', '/ai_project_quota_take', '/audio/transcriptions']) {
      assert.equal(result.calls.filter(c => c.path.endsWith(path)).length, 1);
    }
    assert.equal(result.calls.filter(c => c.path.endsWith('/pron_quota_take')).length, 2);
    assert.match(JSON.parse(result.calls.at(-1).init.body).messages[0].content, /sustains a clear purpose/);
  }
});

test('E-04 discards the whole optional estimate for weak confidence, malformed bands, or any nonverbatim quote', async () => {
  const badResults = [
    { ...cefr, confidence: 'low' }, { ...cefr, range: ['A1', 'B1'] }, { ...cefr, range: ['B1', 'A2'] }, { ...cefr, range: ['C1', 'C1'] },
    { ...cefr, criteria: { ...cefr.criteria, fluency: { band: 'A2', evidence: ['Watch the boats go by'] } } },
    { ...cefr, criteria: { ...cefr.criteria, fluency: { band: 'A2', evidence: ['see the boats go by'] } } },
  ];
  const body = { mode: 'story', consent: true, audio: wavAudio(1) };
  for (const bad of badResults) {
    const result = await run(body, { transcript: longer, feedback: { ...feedback, cefr: bad } });
    assert.equal(result.body.cefr, null);
    assert.equal(result.body.quote, feedback.quote);
    assert.equal(result.calls.filter(c => c.path.endsWith('/chat/completions')).length, 1);
    assert.equal(Object.hasOwn(result.body, 'wordsPerMinute'), false);
  }
  const short = await run(body, { feedback: { ...feedback, cefr } });
  assert.equal(short.body.cefr, null);
  const weak = await run(body, { transcript: longer, logprob: -2, feedback: { ...feedback, cefr } });
  assert.equal(weak.status, 422);
  assert.equal(weak.calls.filter(c => c.path.endsWith('/chat/completions')).length, 0);
});

test('E-04 takes the median of each endpoint for the latest three, and storage drops transcript and evidence', () => {
  const app = runtime();
  const records = [['C1','C1'], ['A2','B1'], ['B1','B1'], ['A1','A2']].map((range, i) => ({
    id: `cefr:a0000000-0000-4000-8000-00000000000${i}`, scoredAt: `2026-10-0${i + 1}T00:00:00Z`,
    ...cefr, range, rubricVersion: '2026-12-02-v1', transcript: longer,
  }));
  const evaluate = expression => JSON.parse(app.run(`JSON.stringify(${expression})`));
  const serialized = JSON.stringify(records);
  assert.deepEqual(evaluate(`voiceCefrMedian(${serialized})`), ['A2', 'B1']);
  assert.equal(evaluate(`voiceCefrMedian(${serialized}.slice(0, 2))`), null);
  const history = evaluate(`latestVoiceCefr(${serialized})`);
  assert.equal(history.length, 3);
  assert.doesNotMatch(JSON.stringify(history), /transcript|watch the boats|evidence/);
  assert.equal(history[0].criteria.task.band, 'A2');
});

test('E-04 queues a compact record once and refuses to save or merge using an old account context', async () => {
  const app = runtime();
  const input = JSON.stringify({ ...cefr, rubricVersion: '2026-12-02-v1', transcript: longer, audio: 'synthetic audio' });
  app.run(`const originalOwner = learningOwner, originalId = learningId, writes = [];
    queueUpsert = (table, row) => { writes.push({ table, row }); return true; };
    flushSync = async () => 0;`);
  const key = 'cefr:55555555-0000-4000-8000-000000000001';
  for (let submit = 0; submit < 2; submit++) {
    await app.run(`saveVoiceCefr('${key}', ${input}, originalOwner, originalId)`);
  }
  assert.equal(app.run('voiceCefrHistory().length'), 1);
  assert.equal(app.run('writes.length'), 1);
  assert.doesNotMatch(app.run('JSON.stringify(writes)'), /evidence|watch the boats|transcript|audio/);
  app.run('openLearningSession({ name: "Other", learningId: "other" }, "other")');
  await app.run(`saveVoiceCefr('${key}', ${input}, originalOwner, originalId)`);
  await app.run('pullVoiceCefr(writes.map(w => w.row), originalOwner, originalId)');
  assert.equal(app.run('voiceCefrHistory().length'), 0);
  assert.equal(app.run('writes.length'), 1);
});

test('read-aloud scores the place script; scripts match the app content; unknown place is refused', async () => {
  const w = {};
  vm.runInNewContext(read('assets/data/locations.js'), { window: w });
  const scripts = JSON.parse(fs.readFileSync(path.join(root, 'supabase/functions/_shared/guide-scripts.json'), 'utf8'));
  assert.equal(Object.keys(scripts).sort().join(), w.ECHOLAC_LOCATIONS.map(p => p.id).sort().join());
  const app = runtime();
  for (const p of w.ECHOLAC_LOCATIONS) {
    assert.equal(app.run(`voiceGuideScript(loc('${p.id}'))`), scripts[p.id], p.id);
    assert.ok(scripts[p.id].split(' ').length <= 70, p.id);
  }
  const place = 'covered-bridge', sample = scripts[place];
  const body = { mode: 'guide', consent: true, audio: wavAudio(1), readSample: true, place };
  const matched = await run(body, { transcript: sample });
  assert.deepEqual([matched.status, matched.body.kind, matched.body.matched === matched.body.total, matched.body.total >= 30, matched.calls.length], [200, 'read-aloud', true, true, 4]);
  const other = await run(body, { transcript: scripts['han-market'] });
  assert.deepEqual([other.status, other.body.error], [422, 'empty']);
  const unknown = await run({ ...body, place: 'no-such-place' });
  assert.deepEqual([unknown.status, unknown.calls.length], [400, 2]);
  const proto = await run({ ...body, place: 'constructor' });
  assert.equal(proto.status, 400);
  const story = await run({ ...body, mode: 'story' });
  assert.deepEqual([story.status, story.calls.length], [400, 2]);
});

test('unclear or identifying speech stops before the AI provider; invented quotes are rejected', async () => {
  const body = { mode: 'guide', consent: true, audio: wavAudio(1) };
  const unclear = await run(body, { logprob: -2 });
  assert.deepEqual([unclear.status, unclear.body.error, unclear.calls.length], [422, 'empty', 4]);
  const privateText = await run(body, { transcript: 'My email is learner@example.test. I like the bridge.' });
  assert.deepEqual([privateText.status, privateText.body.error, privateText.calls.length], [422, 'privacy', 4]);
  const hallucination = await run(body, { feedback: { ...feedback, quote: 'stone steps down the bank' } });
  assert.deepEqual([hallucination.status, hallucination.body.error], [503, 'unavailable']);
});

test('story feedback returns multiple suggestions only when edits match the transcript', async () => {
  const body = { mode: 'story', consent: true, audio: wavAudio(1) };
  const revisions = [
    { from: 'Welcome to the bridge.', to: 'Welcome to our bridge.' },
    { from: 'You can see lights along the river.', to: 'Along the river, you can see lights.' },
  ];
  const response = await run(body, { feedback: { ...feedback, revisions } });
  assert.deepEqual([response.status, response.body.revisions], [200, revisions]);
  const invented = await run(body, { feedback: { ...feedback, revisions: [{ ...revisions[0], from: 'We saw a boat.' }] } });
  assert.equal(invented.status, 503);
  assert.equal((await run(body, { feedback: { ...feedback, revisions: [revisions[0], revisions[0]] } })).status, 503);
});

test('bilingual practice sheets have a local timer, playback and a self-check; unsupported places have no CTA', () => {
  const app = runtime();
  for (const [lang, storyTitle, guideTitle] of [
    ['vi', /Kể chuyện quê hương/, /Hướng dẫn viên tập sự/],
    ['en', /My hometown/, /Be a tour guide/],
  ]) {
    app.run(`S.lang = '${lang}'`);
    const story = app.run("voicePracticeHtml(voicePracticeCopy.story, null, voicePracticeSeconds.story)");
    const guide = app.run("voicePracticeHtml(voicePracticeCopy.guide, loc('dragon-bridge'), voicePracticeSeconds.guide)");
    assert.match(story, storyTitle);
    assert.match(story, /1:00/);
    assert.match(guide, guideTitle);
    assert.match(guide, /0:30/);
    assert.match(guide, /Cầu Rồng|Dragon Bridge/);
    assert.match(guide, /Nghe mẫu|Listen to the sample/);
    assert.match(guide, /data-voice-cloud hidden/);
    assert.match(guide, /data-voice-send disabled/);
    assert.equal((guide.match(/data-voice-check/g) || []).length, 3);
  }
  const guideBtn = /data-click="openVoicePractice" data-args="\[&quot;guide&quot;,&quot;dragon-bridge&quot;\]"/;
  assert.match(app.run("voiceGuideButton('dragon-bridge')"), guideBtn);
  assert.equal(app.run("voiceGuideButton('unknown')"), '');
  assert.match(app.run("openLesson('dragon-bridge', 'manual'); VIEWS.learn.render('dragon-bridge')"), new RegExp('Confirmed by you[\\s\\S]*' + guideBtn.source));
  assert.doesNotMatch(app.run("openLesson('dragon-bridge', 'library'); VIEWS.learn.render('dragon-bridge')"), /openVoicePractice/);
  assert.equal(app.run("cloudUid = 'u1'; S.user.dob = '2012-01-01'; S.user.voiceConsentAt = '2026-11-12'; voicePracticeCloudAllowed()"), false);
});
