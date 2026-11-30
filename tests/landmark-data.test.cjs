// Landmark lesson contract: schema validators, catalog adapter, owner-scoped progress, fixture serving, public build exclusion.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');
const { root, read } = require('../scripts/project.cjs');
const schema = require('../lib/landmark-schema.js');

const fixturePath = path.join(root, 'tests/fixtures/landmark-learning.fixture.json');
const fixture = () => JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
const codes = issues => issues.map(i => i.code);

// Browser-like context: scripts share one global lexical scope exactly as the deferred <script> tags do.
function makeCtx({ catalog, hostname = '127.0.0.1', locks, status = 200 } = {}) {
  const mem = new Map();
  const ctx = vm.createContext({
    console: { warn() {}, log() {} }, JSON, Date, Promise, setTimeout, Object, Array, Set, Map, Number, Math, String, Error, Symbol,
    location: { hostname },
    navigator: locks ? { locks: { request: (_n, fn) => new Promise(r => setTimeout(() => r(fn()), 5)) } } : {},
    localStorage: { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) },
    fetch: async () => { if (status === 0) throw new Error('offline'); return { ok: status === 200, status, json: async () => structuredClone(catalog) }; },
  });
  for (const f of ['data/storage.js', 'lib/landmark-schema.js', 'data/landmark-catalog.js', 'data/landmark-progress.js']) vm.runInContext(read(f), ctx, { filename: f });
  ctx.run = code => vm.runInContext(code, ctx);
  return ctx;
}
const signIn = (ctx, name) => ctx.run(`(() => { const u = ${JSON.stringify({ name })}; openLearningSession(u); return rawStore.get('user').learningId; })()`);
const user = (ctx, id) => ctx.run(`openLearningSession({ name: 'x', learningId: '${id}' })`);

test('schema: fixture lessons, catalog and the draft form validate; public catalog is empty and valid', () => {
  const f = fixture();
  assert.deepEqual(schema.validateCatalog(f), []);
  for (const l of f.lessons) assert.deepEqual(schema.validateLesson(l), [], l.id);
  const draft = JSON.parse(fs.readFileSync(path.join(root, 'tests/fixtures/landmark-draft-a2.json'), 'utf8'));
  assert.deepEqual(schema.validateLesson(draft.lesson, { draft: true }), []);
  const pub = JSON.parse(read('assets/data/landmark-learning.v1.json'));
  assert.deepEqual(schema.validateCatalog(pub), []);
  assert.deepEqual(pub.lessons, []);
  assert.ok(!('fixture' in pub));
});

test('schema: broken lessons are rejected with specific codes', () => {
  const bad = (mutate, code, opts) => {
    const l = structuredClone(fixture().lessons[0]); mutate(l);
    assert.ok(codes(schema.validateLesson(l, opts)).includes(code), code);
  };
  bad(l => { l.level = 'A3'; }, 'ENUM');
  bad(l => { l.id = 'Marble_A2'; }, 'ID');
  bad(l => { l.revision = 0; }, 'REVISION');
  bad(l => { l.strand = 'sport'; }, 'ENUM');
  bad(l => { l.reading.factIds = ['f9']; }, 'FACT_REF');
  bad(l => { l.quiz[0].factIds = []; }, 'FACT_REF');
  bad(l => { l.vocabulary[1].id = l.vocabulary[0].id; }, 'DUPLICATE_ID');
  bad(l => { l.vocabulary.pop(); l.vocabulary.pop(); }, 'VOCAB_COUNT');
  bad(l => { l.vocabulary[0].audio = { kind: 'file' }; }, 'AUDIO');
  bad(l => { l.roleplay.turns.pop(); }, 'TURN_COUNT');
  bad(l => { l.pronunciation.categoryId = 'accent'; }, 'ENUM');
  bad(l => { l.quiz[0].correctChoiceId = 'z'; }, 'CORRECT_CHOICE');
  bad(l => { l.quiz[0].choices[1].id = 'a'; }, 'CHOICES');
  bad(l => { delete l.quiz[0].explanation.en; }, 'LOCALIZED');
  bad(l => { l.facts[0].kind = 'time_sensitive'; }, 'AS_OF_REQUIRED');
  bad(l => { l.facts[0].status = 'conflict'; }, 'FACT_UNRESOLVED');
  bad(l => { l.facts[0].sources = []; }, 'MISSING_EVIDENCE');
  bad(l => { l.facts[0].sources[0].url = 'http://x.test'; }, 'MISSING_EVIDENCE');
  const f = fixture(); f.landmarks[0].lessonIds.push('nope');
  assert.ok(codes(schema.validateCatalog(f)).includes('LESSON_REF'));
  const g = fixture(); g.landmarks[1].pin.lat = 99;
  assert.ok(codes(schema.validateCatalog(g)).includes('PIN'));
});

test('catalog adapter: lookups, levels, fixture only on localhost, invalid lessons dropped, errors', async () => {
  const ctx = makeCtx({ catalog: fixture() });
  assert.equal(ctx.run('getLesson("x").code'), 'UNAVAILABLE');
  const res = await ctx.run('loadCatalog()');
  assert.equal(res.ok, true);
  assert.equal(ctx.run('catalogIsFixture()'), true);
  assert.deepEqual(JSON.parse(ctx.run('JSON.stringify(publishedLevels("marble-mountains").data)')), ['A2', 'B1']);
  assert.equal(ctx.run('lessonFor("marble-mountains","B1").data.id'), 'marble-mountains-ma-nhai-b1');
  assert.equal(ctx.run('lessonFor("marble-mountains","C1").code'), 'NOT_FOUND');
  assert.equal(ctx.run('getLandmark("dragon-bridge").data.lessonIds.length'), 0);
  assert.equal(ctx.run('getLandmark("nope").code'), 'NOT_FOUND');
  assert.equal(ctx.run('getLesson("nope").code'), 'NOT_FOUND');

  const remote = makeCtx({ catalog: fixture(), hostname: 'echolac.netlify.app' });
  assert.equal((await remote.run('loadCatalog()')).code, 'INVALID_DATA');

  const broken = fixture(); broken.lessons[1].vocabulary.length = 3;
  const partial = makeCtx({ catalog: broken });
  assert.equal((await partial.run('loadCatalog()')).ok, true);
  assert.deepEqual(JSON.parse(partial.run('JSON.stringify(publishedLevels("marble-mountains").data)')), ['A2']);

  const real = JSON.parse(read('assets/data/landmark-learning.v1.json'));
  const pub = makeCtx({ catalog: real, hostname: 'echolac.netlify.app' });
  assert.equal((await pub.run('loadCatalog()')).ok, true);
  assert.equal(pub.run('catalogIsFixture()'), false);
  assert.deepEqual(JSON.parse(pub.run('JSON.stringify(publishedLevels("marble-mountains").data)')), []);

  const down = await makeCtx({ catalog: fixture(), status: 0 }).run('loadCatalog()');
  assert.deepEqual({ code: down.code, retryable: down.retryable }, { code: 'UNAVAILABLE', retryable: true });
  assert.equal((await makeCtx({ catalog: { schemaVersion: 2 } }).run('loadCatalog()')).code, 'INVALID_DATA');
});

async function progressCtx(opts) {
  const ctx = makeCtx({ catalog: fixture(), ...opts });
  await ctx.run('loadCatalog()');
  return ctx;
}
const save = (ctx, lesson, rev, ev) => ctx.run(`saveLessonProgress("${lesson}", ${rev}, ${JSON.stringify(ev)})`);
const A2 = 'marble-mountains-ma-nhai-a2', B1 = 'marble-mountains-ma-nhai-b1';

test('progress: steps, idempotent answers, quiz completion, retry keeps completion, cursor', async () => {
  const ctx = await progressCtx();
  signIn(ctx, 'a');
  assert.equal((await save(ctx, A2, 1, { type: 'openStep', step: 'read' })).ok, true);
  assert.equal((await save(ctx, A2, 1, { type: 'completeStep', step: 'read' })).changed, true);
  const again = await save(ctx, A2, 1, { type: 'completeStep', step: 'read' });
  assert.equal(again.changed, false);
  assert.deepEqual(JSON.parse(ctx.run('JSON.stringify(readLandmarkCursor("marble-mountains"))')), { lessonId: A2, level: 'A2', revision: 1 });
  const a1 = await save(ctx, A2, 1, { type: 'answer', questionId: 'q1', choiceId: 'b' });
  assert.equal(a1.data.completedQuiz, false);
  const same = await save(ctx, A2, 1, { type: 'answer', questionId: 'q1', choiceId: 'b' });
  assert.equal(same.changed, false);
  const done = await save(ctx, A2, 1, { type: 'answer', questionId: 'q2', choiceId: 'a' });
  assert.equal(done.data.completedQuiz, true);
  assert.deepEqual(JSON.parse(JSON.stringify(done.data.completedSteps)), ['read', 'quiz']);
  const retry = await save(ctx, A2, 1, { type: 'retryQuiz' });
  assert.deepEqual(JSON.parse(JSON.stringify(retry.data.quizAnswers)), {});
  assert.equal(retry.data.completedQuiz, true);
  assert.ok(retry.data.completedSteps.includes('quiz'));
  // Invalid input never writes.
  for (const ev of [{ type: 'openStep', step: 'dance' }, { type: 'answer', questionId: 'q9', choiceId: 'a' }, { type: 'answer', questionId: 'q1', choiceId: 'zz' }, { type: 'x' }, null]) {
    assert.equal((await save(ctx, A2, 1, ev)).code, 'INVALID_DATA', JSON.stringify(ev));
  }
  assert.equal((await save(ctx, 'nope', 1, { type: 'retryQuiz' })).code, 'NOT_FOUND');
  assert.equal((await save(ctx, A2, 7, { type: 'retryQuiz' })).code, 'NOT_FOUND'); // revision the catalog does not serve
  // Nothing but IDs and timestamps is stored.
  const stored = ctx.localStorage.getItem('lt:' + ctx.run('learningKey(learningOwner, "landmark-learning")'));
  assert.ok(stored.includes('completedSteps'));
  assert.doesNotMatch(stored, /audio|transcript|photo|"lat"|"lng"/);
});

test('progress: owners are isolated, reopen restores, new revision is a separate record, owner switch mid-save is refused', async () => {
  const ctx = await progressCtx({ locks: true });
  const idA = signIn(ctx, 'a');
  await save(ctx, A2, 1, { type: 'completeStep', step: 'read' });
  await save(ctx, B1, 1, { type: 'openStep', step: 'listen' });
  signIn(ctx, 'b');
  assert.deepEqual(JSON.parse(ctx.run(`JSON.stringify(readProgress("${A2}", 1).data)`)), { lastStep: null, completedSteps: [], quizAnswers: {}, completedQuiz: false, updatedAt: null });
  assert.equal(ctx.run('readLandmarkCursor("marble-mountains")'), null);
  user(ctx, idA);
  assert.deepEqual(JSON.parse(ctx.run(`JSON.stringify(readProgress("${A2}", 1).data.completedSteps)`)), ['read']);
  assert.equal(ctx.run(`readProgress("${B1}", 1).data.lastStep`), 'listen');
  assert.equal(ctx.run(`readProgress("${A2}", 2).data.updatedAt`), null); // another revision = another record, old one kept
  // Switch account while a save waits for the lock.
  const pending = save(ctx, A2, 1, { type: 'completeStep', step: 'speak' });
  signIn(ctx, 'c');
  assert.equal((await pending).code, 'OWNER_CHANGED');
  user(ctx, idA);
  assert.ok(!JSON.parse(ctx.run(`JSON.stringify(readProgress("${A2}", 1).data.completedSteps)`)).includes('speak'));
  // Signed-out: reads are empty, writes refused.
  ctx.run('learningId = null');
  assert.equal((await save(ctx, A2, 1, { type: 'completeStep', step: 'speak' })).code, 'OWNER_CHANGED');
});

test('progress: storage failure is STORAGE_ERROR and owner clearing wipes the record', async () => {
  const ctx = await progressCtx();
  signIn(ctx, 'a');
  await save(ctx, A2, 1, { type: 'completeStep', step: 'read' });
  ctx.run('clearLearningProgress()');
  assert.deepEqual(JSON.parse(ctx.run(`JSON.stringify(readProgress("${A2}", 1).data.completedSteps)`)), []);
  ctx.localStorage.setItem = () => { throw new Error('quota'); };
  const r = await save(ctx, A2, 1, { type: 'completeStep', step: 'read' });
  assert.deepEqual({ ok: r.ok, code: r.code }, { ok: false, code: 'STORAGE_ERROR' });
});

test('dev server: fixture only when ECHOLAC_LANDMARK_FIXTURE=1, never in the build', async () => {
  const { createSiteServer } = require('../scripts/serve.cjs');
  const get = async env => {
    const prev = process.env.ECHOLAC_LANDMARK_FIXTURE;
    if (env) process.env.ECHOLAC_LANDMARK_FIXTURE = env; else delete process.env.ECHOLAC_LANDMARK_FIXTURE;
    const server = await new Promise(ok => { const s = createSiteServer({}).listen(0, '127.0.0.1', () => ok(s)); });
    try {
      const r = await fetch(`http://127.0.0.1:${server.address().port}/assets/data/landmark-learning.v1.json`);
      return { status: r.status, cache: r.headers.get('cache-control'), body: await r.json() };
    } finally { server.close(); if (prev === undefined) delete process.env.ECHOLAC_LANDMARK_FIXTURE; else process.env.ECHOLAC_LANDMARK_FIXTURE = prev; }
  };
  const off = await get(null), on = await get('1');
  assert.equal(off.body.fixture, undefined);
  assert.equal(off.body.lessons.length, 0);
  assert.equal(on.body.fixture, true);
  assert.equal(on.body.lessons.length, 2);
  assert.equal(on.cache, 'no-store');

  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'echolac-build-'));
  try {
    const run = spawnSync(process.execPath, [path.join(root, 'scripts/build-site.cjs'), out], { cwd: root, encoding: 'utf8', env: { ...process.env, ECHOLAC_LANDMARK_FIXTURE: '1' } });
    assert.equal(run.status, 0, run.stderr);
    const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
    for (const file of walk(out)) {
      const rel = path.relative(out, file).split(path.sep).join('/');
      assert.ok(!/^(authoring|authoring-data|tests)\//.test(rel) && !/fixture|landmark-draft/.test(rel), rel);
      if (/\.(?:js|html|json|css)$/.test(rel)) assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /"fixture":\s*true/, rel);
    }
    assert.ok(fs.existsSync(path.join(out, 'assets/data/landmark-learning.v1.json')));
    // Legacy Ngũ Hành Sơn entry points stay in the public build.
    assert.match(fs.readFileSync(path.join(out, 'content/scenarios.js'), 'utf8'), /id: 'marble'/);
    assert.match(fs.readFileSync(path.join(out, 'assets/data/locations.js'), 'utf8'), /id: 'marble-mountains'/);
  } finally { fs.rmSync(out, { recursive: true, force: true }); }
});
