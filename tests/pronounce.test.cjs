// Groq Whisper pronunciation check: Edge Function logic (fake fetch, no network) and the browser client (vm, no mic).
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read } = require('../scripts/project.cjs');

const load = () => import('../supabase/functions/_shared/pronounce.ts');
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

// Browser modules share one context, as with defer scripts.
function client(extra = {}) {
  const ctx = vm.createContext({ Float32Array, Uint8Array, DataView, ArrayBuffer, Set, Math, Number, String, Array, JSON, btoa, ...extra });
  ctx.asrFail = reason => Object.assign(new Error(reason), { reason });
  vm.runInContext(['constants', 'align', 'classify', 'score', 'cloud'].map(f => read(`lib/pron/${f}.js`)).join('\n')
    + '\nthis.api = { pronWav, pronBase64, pronRefText, pronCloudRun, pronCloudScore };', ctx);
  return ctx.api;
}
const tone = (n, amp = 0.2) => Float32Array.from({ length: n }, (_, i) => amp * Math.sin(i / 5));

test('client WAV encoder writes the canonical header the server accepts', async () => {
  const { wavOk, decodeBase64 } = await load();
  const c = client(), wav = c.pronWav(tone(16000));
  assert.equal(wav.length, 44 + 32000);
  assert.ok(wavOk(decodeBase64(c.pronBase64(wav))));
  const clipped = c.pronWav(Float32Array.of(2, -2, 0));
  const v = new DataView(clipped.buffer);
  assert.deepEqual([v.getInt16(44, true), v.getInt16(46, true), v.getInt16(48, true)], [32767, -32768, 0]);
  assert.equal(c.pronRefText('It’s a “bridge” — here'), "It's a bridge - here");
});

test('WAV validation is strict', async () => {
  const { wavOk, LIMITS } = await load();
  const c = client(), good = c.pronWav(tone(16000));
  const bad = (edit) => { const b = good.slice(); edit(new DataView(b.buffer), b); return wavOk(b); };
  assert.ok(wavOk(good));
  assert.equal(bad((v) => v.setUint32(24, 44100, true)), false, 'sample rate');
  assert.equal(bad((v) => v.setUint16(22, 2, true)), false, 'stereo');
  assert.equal(bad((v) => v.setUint16(34, 8, true)), false, 'bit depth');
  assert.equal(bad((v) => v.setUint16(20, 3, true)), false, 'float format');
  assert.equal(bad((v) => v.setUint32(40, 10, true)), false, 'data size');
  assert.equal(bad((v, b) => b.set([0x52, 0x49, 0x46, 0x58])), false, 'RIFF tag');
  assert.equal(wavOk(good.slice(0, 100)), false, 'too short / sizes disagree');
  assert.equal(wavOk(c.pronWav(new Float32Array(16000 * 16))), false, 'over 15 s');
  assert.ok(wavOk(c.pronWav(new Float32Array((LIMITS.maxWavBytes - 44) / 2))), 'exactly 15 s');
  assert.equal(wavOk(null), false);
});

const seg = (o = {}) => ({ id: 0, start: 0, end: 2, text: ' x', avg_logprob: -0.2, no_speech_prob: 0.01, ...o });
const GROQ_OK = { text: ' Cat tink good, good.', segments: [seg()], words: [{ word: 'Cat', start: 0, end: 0.4 }] };

test('word normalisation: case, punctuation, numbers, contractions', async () => {
  const { words } = await load();
  assert.deepEqual(words("It's 25 o'clock, isn't it? I'm OK."), ['it', 'is', 'twenty', 'five', 'oclock', 'is', 'not', 'it', 'i', 'am', 'ok']);
  assert.deepEqual(words('Can’t stop 1,000'), ['can', 'not', 'stop', '1', '0', '0', '0']);
  assert.deepEqual(words('305'), ['three', 'hundred', 'five']);
});

test('transcript aligns to the prompt; score and completeness come only from words', async () => {
  const { scoreTranscript, align } = await load();
  const r = scoreTranscript(GROQ_OK, 'cat think bridge good');
  assert.deepEqual(r.words, [
    { word: 'cat', status: 'ok', heard: 'cat' }, { word: 'think', status: 'mispronounced', heard: 'tink' },
    { word: 'bridge', status: 'mispronounced', heard: 'good' }, { word: 'good', status: 'ok', heard: 'good' },
  ]);
  assert.equal(r.completeness, 50); // 2 ok / 4 prompt words
  assert.equal(r.score, 50);        // 2 ok / (4 prompt + 0 extra)
  const extra = scoreTranscript({ text: 'cat cat', segments: [seg()] }, 'cat');
  assert.deepEqual([extra.words.map(w => w.status), extra.completeness, extra.score], [['extra', 'ok'], 100, 50]); // 1 ok / (1 + 1 extra)
  assert.equal(r.clear, true);
  assert.equal(scoreTranscript({ text: 'It is 5.', segments: [seg()] }, "It's five").score, 100);
  assert.equal(scoreTranscript({ ...GROQ_OK, segments: [seg({ avg_logprob: -1.6 })] }, 'cat').clear, false);
  assert.equal(scoreTranscript({ text: ' ', segments: [] }, 'cat'), 'empty');
  assert.equal(scoreTranscript({ text: 'you', segments: [seg({ no_speech_prob: 0.9 })] }, 'cat'), 'empty');
  assert.equal(scoreTranscript({ segments: [] }, 'cat'), null);
  assert.deepEqual(align([], ['a']), [{ word: '', status: 'extra', heard: 'a' }]);
});

test('client shows word errors plainly and never invents a score', async () => {
  const { scoreTranscript } = await load();
  const c = client(), item = { text: 'cat think bridge good', category: 'th' };
  const r = c.pronCloudScore(scoreTranscript({ ...GROQ_OK, text: 'cat tink good' }, item.text), item, {});
  assert.deepEqual([r.lowConfidence, r.score], [false, 50]);
  assert.deepEqual(r.errors.map(e => [e.cat, e.note.en]), [[null, '“think” sounded like “tink”'], [null, 'Missing word “bridge”']]);
  assert.equal(c.pronCloudScore(scoreTranscript(GROQ_OK, item.text), item).lowConfidence, false, '50% completeness is enough');
  assert.equal(c.pronCloudScore({ words: [], score: 0 }, item).score, null);
  assert.equal(c.pronCloudScore({ words: [{ word: 'cat', status: 'ok' }], score: 100, completeness: 100, clear: false }, item).reason, 'unclear');
  assert.equal(c.pronCloudScore({ words: [{ word: 'cat', status: 'missing' }], score: 30, completeness: 30, clear: true }, item).reason, 'mismatch');
  assert.equal(c.pronCloudScore(scoreTranscript(GROQ_OK, item.text), { category: 'linking' }).reference, true);
});

function handler(options = {}) {
  const calls = [];
  const deps = {
    url: 'https://db.example.test', key: 'service-test-key', groqKey: 'groq-test-key',
    parse: data => (data && typeof data.referenceText === 'string' && typeof data.audio === 'string' ? data : null),
    ...options.deps,
    fetch: async (url, init = {}) => {
      const u = new URL(url);
      calls.push({ host: u.host, path: u.pathname, headers: init.headers || {}, form: init.body instanceof FormData ? init.body : null });
      if (u.pathname === '/auth/v1/user') return json(200, options.user || { id: 'u1', app_metadata: { echolac_verified_adult: true } });
      if (u.pathname === '/rest/v1/profiles') return json(200, [{ voice_upload_consent_at: options.revoked ? null : '2026-11-29T12:00:00Z' }]);
      if (u.pathname === '/rest/v1/rpc/pron_quota_take') return options.quota ? options.quota() : json(200, 1);
      return options.provider ? options.provider() : json(200, GROQ_OK);
    },
  };
  return { calls, deps };
}
async function run(body, options) {
  const { pronounce } = await load();
  const { calls, deps } = handler(options);
  const req = new Request('https://fn.example.test/pronounce', { method: 'POST', headers: { Authorization: 'Bearer user-jwt' }, body: JSON.stringify(body) });
  const res = await pronounce(req, deps);
  return { status: res.status, body: await res.json(), calls };
}
const goodBody = () => ({ referenceText: 'cat think bridge good', audio: client().pronBase64(client().pronWav(tone(32000))) });

test('quota is reserved before Groq; bad input never reaches quota or Groq', async () => {
  const ok = await run(goodBody());
  assert.equal(ok.status, 200);
  assert.deepEqual(ok.calls.map(c => c.host + c.path), ['db.example.test/auth/v1/user', 'db.example.test/rest/v1/profiles', 'db.example.test/rest/v1/rpc/pron_quota_take', 'api.groq.com/openai/v1/audio/transcriptions']);
  const groq = ok.calls[3], form = groq.form;
  assert.equal(groq.headers.Authorization, 'Bearer groq-test-key');
  assert.deepEqual([form.get('model'), form.get('language'), form.get('response_format'), form.get('temperature')], ['whisper-large-v3-turbo', 'en', 'verbose_json', '0']);
  assert.deepEqual(form.getAll('timestamp_granularities[]'), ['word', 'segment']);
  assert.equal(form.get('prompt'), null, 'the prompt text is not sent to Whisper');
  const file = form.get('file');
  assert.deepEqual([file.name, file.type, file.size], ['clip.wav', 'audio/wav', 44 + 64000]);
  assert.ok(new Uint8Array(await file.arrayBuffer()).some(Boolean), 'the Blob holds its own copy before the request buffer is zeroed');

  const refused = await run(goodBody(), { quota: () => json(200, null) });
  assert.deepEqual([refused.status, refused.body.error, refused.calls.length], [429, 'quota', 3]);
  const broken = await run(goodBody(), { quota: () => json(500, {}) });
  assert.deepEqual([broken.status, broken.body.error, broken.calls.length], [503, 'busy', 3]);

  const badWav = await run({ ...goodBody(), audio: btoa('RIFF not a wav file at all, just text padding....') });
  assert.deepEqual([badWav.status, badWav.body.error, badWav.calls.length], [400, 'audio', 1]);
  const badBody = await run({ referenceText: 1 });
  assert.deepEqual([badBody.status, badBody.calls.length], [400, 1]);
  const minor = await run(goodBody(), { user: { id: 'u2', app_metadata: {} } });
  assert.deepEqual([minor.status, minor.body.error, minor.calls.length], [403, 'privacy', 1]);
  const noKey = await run(goodBody(), { deps: { groqKey: '' } });
  assert.deepEqual([noKey.status, noKey.body.error, noKey.calls.length], [503, 'unavailable', 1]);
  const revoked = await run(goodBody(), { revoked: true });
  assert.deepEqual([revoked.status, revoked.body.error, revoked.calls.length], [403, 'privacy', 2]);
});

test('Groq failures map to short error codes', async () => {
  const cases = [[400, 422, 'audio'], [413, 422, 'audio'], [401, 503, 'unavailable'], [403, 503, 'unavailable'], [429, 503, 'busy'], [500, 502, 'busy']];
  for (const [provider, status, error] of cases) {
    const r = await run(goodBody(), { provider: () => json(provider, { error: { message: 'detail' } }) });
    assert.deepEqual([r.status, r.body], [status, { error }]);
  }
  const timeout = await run(goodBody(), { provider: () => { throw new DOMException('timeout', 'TimeoutError'); } });
  assert.deepEqual([timeout.status, timeout.body], [504, { error: 'timeout' }]);
  const silent = await run(goodBody(), { provider: () => json(200, { text: '', segments: [] }) });
  assert.deepEqual([silent.status, silent.body], [422, { error: 'empty' }]);
  const junk = await run(goodBody(), { provider: () => new Response('not json') });
  assert.deepEqual([junk.status, junk.body], [502, { error: 'busy' }]);
});

test('no audio, text or keys reach the console (server and client)', async () => {
  const logged = [], saved = {};
  for (const k of ['log', 'info', 'warn', 'error', 'debug']) { saved[k] = console[k]; console[k] = (...a) => logged.push(a); }
  try {
    await run(goodBody());
    await run(goodBody(), { provider: () => json(500, {}) });
    const c = client({
      console: { log: (...a) => logged.push(a), error: (...a) => logged.push(a), warn: (...a) => logged.push(a), info: (...a) => logged.push(a) },
      S: { user: { voiceConsentAt: '2026-11-29T00:00:00Z' } }, CLOUD: { url: 'https://db.example.test', key: 'anon' }, cloudUserId: () => 'u1', cloudSignal: () => undefined,
      cloudClient: async () => ({ auth: { getSession: async () => ({ data: { session: { access_token: 't', user: { id: 'u1', app_metadata: { echolac_verified_adult: true } } } } }) } }),
      fetch: async () => json(200, { words: [], score: 0, completeness: 0, clear: true }),
    });
    await c.pronCloudRun(tone(16000), 'cat');
  } finally { Object.assign(console, saved); }
  assert.deepEqual(logged, []);
});

test('client: silence is never uploaded; the clip is bounded and uploaded once with the session token', async () => {
  const sent = [];
  const c = client({
    S: { user: { voiceConsentAt: '2026-11-29T00:00:00Z' } }, CLOUD: { url: 'https://db.example.test', key: 'anon' }, cloudUserId: () => 'u1', cloudSignal: () => undefined,
    cloudClient: async () => ({ auth: { getSession: async () => ({ data: { session: { access_token: 't', user: { id: 'u1', app_metadata: { echolac_verified_adult: true } } } } }) } }),
    fetch: async (url, init) => { sent.push({ url, body: JSON.parse(init.body), auth: init.headers.Authorization }); return json(429, { error: 'quota' }); },
  });
  await assert.rejects(c.pronCloudRun(new Float32Array(16000), 'cat'), { reason: 'empty' });
  assert.equal(sent.length, 0);
  const clip = tone(16000 * 8);
  await assert.rejects(c.pronCloudRun(clip, 'cat'), { reason: 'quota' });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].url, 'https://db.example.test/functions/v1/pronounce');
  assert.equal(sent[0].auth, 'Bearer t');
  assert.equal(atob(sent[0].body.audio).length, 44 + 6 * 16000 * 2, 'clipped to PRON_MAX_MS');
});

test('consent gate: asks once before the first upload and stores it with setVoiceConsent', () => {
  const consents = [];
  let clicked;
  const box = { isConnected: true, innerHTML: '', querySelector: () => ({ addEventListener: (_, fn) => { clicked = fn; } }) };
  const ctx = vm.createContext({
    S: { user: { voiceConsentAt: null } }, V: (vi, en) => en, esc: String, $: () => null,
    document: { hidden: false, addEventListener() {} },
    setVoiceConsent: on => { consents.push(on); ctx.S.user.voiceConsentAt = on ? '2026-11-28T00:00:00Z' : null; },
  });
  vm.runInContext(read('lib/pron/ui.js') + '\nthis.ui = { pronConsent, setSession: s => { pronSession = s; } };', ctx);
  const session = { box, item: {}, opts: { box: '#x', mic: '#y' } };
  ctx.ui.setSession(session);
  assert.equal(ctx.ui.pronConsent(session), false);
  assert.match(box.innerHTML, /sent to Groq for speech recognition and is not stored/);
  assert.deepEqual(consents, []);
  clicked();
  assert.deepEqual(consents, [true]);
  box.innerHTML = '';
  assert.equal(ctx.ui.pronConsent(session), true);
  assert.equal(box.innerHTML, '');
});
