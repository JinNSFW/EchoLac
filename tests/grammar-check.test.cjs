// grammar-check: Edge Function logic (fake fetch, no network) and the browser client (vm, stubbed globals).
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read } = require('../scripts/project.cjs');

const load = () => import('../supabase/functions/_shared/grammar-check.ts');
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const LT = { matches: [{ offset: 3, length: 4, message: 'Use "has" with "it".', shortMessage: 'Agreement',
  replacements: [{ value: 'has' }, { value: 'had' }, { value: 'is' }, { value: 'was' }], rule: { id: 'HE_VERB_AGR', category: { id: 'GRAMMAR' } },
  context: { text: 'drop me' }, sentence: 'drop me too' }] };

function server(over = {}) {
  const calls = [];
  const routes = { user: () => json(200, { id: 'u1', app_metadata: { echolac_verified_adult: true } }), quota: () => json(200, 1), lt: () => json(200, LT), ...over };
  const fetch = async (url, init) => {
    calls.push({ url, init });
    if (url.endsWith('/auth/v1/user')) return routes.user();
    if (url.includes('/rpc/grammar_quota_take')) return routes.quota();
    if (url.includes('languagetool')) return routes.lt(init);
    throw new Error('unexpected ' + url);
  };
  return { calls, deps: { url: 'https://p.supabase.co', key: 'service', fetch } };
}
const ok = text => ({ text, lang: 'en-US', consent: true });
const post = body => new Request('https://x/grammar-check', { method: 'POST', headers: { Authorization: 'Bearer jwt' }, body: typeof body === 'string' ? body : JSON.stringify(body) });
const errorOf = async res => [res.status, (await res.json()).error];

test('request validation: exact {text, lang, consent}, text only, 300 characters', async () => {
  const { parseRequest, LIMITS } = await load();
  assert.equal(LIMITS.textChars, 300); assert.equal(LIMITS.userDaily, 20);
  assert.deepEqual(parseRequest(ok(' It have two lanes. ')), ok(' It have two lanes. '));
  const g = { text: 'a', lang: 'en-US', consent: true };
  for (const bad of [null, [], 'x', { text: 'a' }, { text: 'a', lang: 'en-US' }, { ...g, lang: 'vi' }, { ...g, text: '   ' }, { ...g, text: 5 },
    { ...g, consent: 'yes' }, { ...g, audio: 'x' }]) assert.equal(parseRequest(bad), null);
  assert.equal(parseRequest(ok('a'.repeat(301))), 'too_long');
  assert.ok(parseRequest(ok('a'.repeat(300))));
  assert.equal(parseRequest({ ...g, consent: false }), 'no_consent');
});

test('quota decision and response mapping', async () => {
  const { quotaDecision, mapMatches } = await load();
  assert.deepEqual([1, 20, null, 0, 21, undefined, '3'].map(quotaDecision), ['ok', 'ok', 'quota', 'rate_limited', 'busy', 'busy', 'busy']);
  const { matches } = mapMatches(LT, 20);
  assert.deepEqual(matches, [{ offset: 3, length: 4, message: 'Use "has" with "it".', shortMessage: 'Agreement', ruleId: 'HE_VERB_AGR', category: 'GRAMMAR', replacements: ['has', 'had', 'is'] }]);
  assert.deepEqual(mapMatches(LT, 5).matches, [], 'match outside the text is dropped');
  assert.equal(mapMatches({}, 5), null);
});

test('handler: auth and age gate before any quota or provider call', async () => {
  const { grammarCheck } = await load();
  let s = server({ user: () => json(401, {}) });
  assert.deepEqual(await errorOf(await grammarCheck(post(ok('Hi')), s.deps)), [401, 'auth']);
  s = server({ user: () => json(200, { id: 'u1', user_metadata: { echolac_verified_adult: true } }) });
  assert.deepEqual(await errorOf(await grammarCheck(post(ok('Hi')), s.deps)), [403, 'privacy']);
  assert.equal(s.calls.length, 1);
  s = server();
  assert.deepEqual(await errorOf(await grammarCheck(post(ok('x'.repeat(301))), s.deps)), [413, 'too_long']);
  assert.deepEqual(await errorOf(await grammarCheck(post('not json'), s.deps)), [400, 'request']);
  assert.ok(!s.calls.some(c => c.url.includes('rpc') || c.url.includes('languagetool')));
});

test('handler: no consent is refused 403 before quota or provider; adult gate comes first', async () => {
  const { grammarCheck } = await load();
  const s = server();
  assert.deepEqual(await errorOf(await grammarCheck(post({ ...ok('Hi'), consent: false }), s.deps)), [403, 'consent']);
  assert.ok(!s.calls.some(c => c.url.includes('rpc') || c.url.includes('languagetool')), 'quota not taken');
  const minor = server({ user: () => json(200, { id: 'u1' }) });
  assert.deepEqual(await errorOf(await grammarCheck(post({ ...ok('Hi'), consent: false }), minor.deps)), [403, 'privacy']);
});

test('migration 0014: 20/200 limits, additive, lesson/user source, no DROP', () => {
  const sql = read('supabase/migrations/0014_grammar_check_quota.sql');
  assert.match(sql, /account_limit constant integer := 20/);
  assert.match(sql, /project_ceiling constant integer := 200/);
  assert.doesNotMatch(sql.replace(/--.*$/gm, ''), /drop/i);
  const all = require('node:fs').readdirSync(require('node:path').join(__dirname, '../supabase/migrations')).map(f => read('supabase/migrations/' + f)).join(' ');
  assert.match(all, /add column if not exists source/i);
  assert.match(all, /check\s*\(\s*source in \('lesson',\s*'user'\)/i);
});

test('handler: quota refusals and LanguageTool limits', async () => {
  const { grammarCheck } = await load();
  const body = ok('It have two lanes.');
  for (const [quota, expected] of [[null, [429, 'quota']], [0, [429, 'rate_limited']]]) {
    const s = server({ quota: () => json(200, quota) });
    assert.deepEqual(await errorOf(await grammarCheck(post(body), s.deps)), expected);
    assert.ok(!s.calls.some(c => c.url.includes('languagetool')));
  }
  assert.deepEqual(await errorOf(await grammarCheck(post(body), server({ lt: () => json(429, {}) }).deps)), [429, 'rate_limited']);
  assert.deepEqual(await errorOf(await grammarCheck(post(body), server({ lt: () => json(500, {}) }).deps)), [503, 'busy']);
  assert.deepEqual(await errorOf(await grammarCheck(post(body), server({ lt: () => { throw new Error('t'); } }).deps)), [504, 'timeout']);
});

test('handler: sends form-encoded text server-side and returns only mapped matches', async () => {
  const { grammarCheck } = await load();
  const s = server();
  const res = await grammarCheck(post(ok('It have two lanes.')), s.deps);
  assert.equal(res.status, 200);
  const out = await res.json();
  assert.deepEqual(Object.keys(out), ['matches']);
  assert.equal(out.matches[0].context, undefined);
  const lt = s.calls.find(c => c.url === 'https://api.languagetool.org/v2/check');
  assert.equal(lt.init.headers['Content-Type'], 'application/x-www-form-urlencoded');
  assert.ok(!lt.init.body.includes('consent'));
  assert.deepEqual(Object.fromEntries(new URLSearchParams(lt.init.body)), { text: 'It have two lanes.', language: 'en-US', enabledOnly: 'false' });
  assert.equal(JSON.parse(s.calls[1].init.body).p_user, 'u1');
});

function client(extra = {}) {
  const S = { errors: [] }, saved = [], kv = { 'grammar-consent': true };
  const ctx = vm.createContext({
    S, store: { get: (k, d) => k in kv ? kv[k] : d, set: (k, v) => { kv[k] = v; return true; } }, JSON, Math, Number, String, Array, Set, Date, Promise,
    CLOUD: { enabled: true, url: 'https://p.supabase.co', key: 'anon' }, navigator: { onLine: true },
    cloudUserId: () => 'u1', cloudVerifiedAdult: true, cloudSignal: () => undefined,
    cloudClient: async () => ({ auth: { getSession: async () => ({ data: { session: { access_token: 't', user: { id: 'u1' } } } }) } }),
    learningSessionCurrent: () => true, saveProgressField: k => saved.push(k), AI_CHARS: 400,
    aiReady: () => false, aiConverse: async () => { throw new Error('busy'); }, ...extra,
  });
  vm.runInContext(read('lib/grammar-check.js') + '\nthis.api = { checkGrammar, explainGrammarMatch, recordGrammarErrors, grammarCategory, GRAMMAR_PRIVACY };', ctx);
  return { ...ctx.api, S, saved, kv };
}

test('client: codes for cloud off, not deployed, signed out, too long and server errors', async () => {
  const call = async (status, body, extra) => (await client({ fetch: async () => json(status, body), ...extra }).checkGrammar('It have two lanes.'));
  assert.equal((await call(200, {}, { CLOUD: { enabled: false } })).code, 'NOT_OPEN');
  const notDeployed = await call(404, {});
  assert.equal(notDeployed.code, 'NOT_OPEN');
  assert.match(notDeployed.reason.vi, /^Chưa mở: máy chủ kiểm tra ngữ pháp chưa được triển khai/);
  assert.match(notDeployed.reason.en, /^Not open yet: the grammar-check server is not deployed/);
  assert.equal((await call(200, {}, { cloudUserId: () => null })).code, 'SIGNED_OUT');
  assert.equal((await client().checkGrammar('a'.repeat(301))).code, 'TOO_LONG');
  assert.equal((await call(429, { error: 'quota' })).reason.vi, 'Chưa mở · Hết lượt hôm nay.');
  assert.equal((await call(403, { error: 'consent' })).code, 'NO_CONSENT');
  for (const [error, code] of [['quota', 'QUOTA'], ['rate_limited', 'RATE_LIMITED'], ['privacy', 'SIGNED_OUT'], ['busy', 'UNAVAILABLE']]) {
    assert.equal((await call(429, { error })).code, code);
  }
  const ok = await call(200, { matches: [{ offset: 3, length: 4 }] });
  assert.equal(ok.ok, true); assert.equal(ok.matches.length, 1);
  assert.match(client().GRAMMAR_PRIVACY.vi, /^Chỉ gửi chữ bạn gõ, không gửi âm thanh/);
});

test('client: no consent means NO_CONSENT and no fetch; request body carries consent:true', async () => {
  let n = 0, body;
  const fetch = async (u, i) => { n++; body = JSON.parse(i.body); return json(200, { matches: [] }); };
  const c = client({ fetch }); c.kv['grammar-consent'] = false;
  const r = await c.checkGrammar('It have two lanes.');
  assert.deepEqual([r.ok, r.code, n], [false, 'NO_CONSENT', 0]);
  c.kv['grammar-consent'] = true;
  assert.equal((await c.checkGrammar('It have two lanes.')).ok, true);
  assert.deepEqual(body, ok('It have two lanes.'));
});

test('client: taxonomy mapping, local-only error record and Tutor explanation fallback', async () => {
  const c = client();
  const cat = (ruleId, category = 'GRAMMAR') => c.grammarCategory({ ruleId, category });
  assert.deepEqual([cat('HE_VERB_AGR'), cat('EN_A_VS_AN'), cat('PRP_PAST_PART'), cat('WORD_ORDER'), cat('SOME_RULE'), cat('MORFOLOGIK_RULE_EN_US', 'TYPOS')],
    ['agreement', 'article', 'tense', 'word_order', 'other', null]);
  const text = 'I like Hoi An. It have two lanes. Nice';
  const m = { offset: 18, length: 4, message: 'Use "has".', ruleId: 'HE_VERB_AGR', category: 'GRAMMAR', replacements: ['has'] };
  assert.equal(c.recordGrammarErrors(text, [m, { ...m }]), 1, 'one item per sentence');
  const e = c.S.errors[0];
  assert.deepEqual([e.cat, e.grammarCat, e.word, e.wrong, e.scen], ['grammar', 'agreement', 'It has two lanes.', 'It have two lanes.', 'directions']);
  assert.deepEqual(c.saved, ['errors']);
  assert.deepEqual({ ...await c.explainGrammarMatch(text, m) }, { ai: false, text: 'Use "has".' });
  let sent;
  const ai = client({ aiReady: () => true, aiConverse: async body => { sent = body; return { text: 'Chủ ngữ “it” đi với “has”.' }; } });
  assert.deepEqual({ ...await ai.explainGrammarMatch(text, m) }, { ai: true, text: 'Chủ ngữ “it” đi với “has”.' });
  assert.deepEqual(JSON.parse(JSON.stringify(sent)), { mode: 'tutor', scenario: 'directions', locale: 'vi', turns: [], focus: { word: 'It has two lanes.', wrong: 'It have two lanes.' } });
});
