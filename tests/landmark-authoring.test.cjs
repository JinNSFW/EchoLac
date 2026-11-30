// Local lesson-authoring tool: guards, source import, prompt jobs, draft import, review state machine, export gate.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { root, read } = require('../scripts/project.cjs');
const { listenAuthoring } = require('../scripts/authoring-serve.cjs');
const schema = require('../lib/landmark-schema.js');

const draftTemplate = fs.readFileSync(path.join(root, 'tests/fixtures/landmark-draft-a2.json'), 'utf8');
const TEXT = 'Ma nhai tại danh thắng Ngũ Hành Sơn là một hệ thống văn bản khắc.\nGhi trên vách đá.\n\nHồ sơ nêu 78 văn bản bằng chữ Hán và chữ Nôm.\n';

async function start() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'echolac-authoring-'));
  const exportFile = path.join(dir, 'out', 'landmark-learning.v1.json'); // never the real assets/data catalog
  fs.mkdirSync(path.dirname(exportFile));
  fs.copyFileSync(path.join(root, 'assets/data/landmark-learning.v1.json'), exportFile);
  const server = await new Promise(ok => { const s = listenAuthoring({ dataDir: path.join(dir, 'data'), exportFile }, 0, () => ok(s)); });
  const port = server.address().port, origin = `http://127.0.0.1:${port}`;
  const api = async (method, url, body, headers = {}) => {
    const r = await fetch(origin + url, { method, headers: { Origin: origin, ...(body !== undefined && { 'Content-Type': 'application/json' }), ...headers },
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) });
    return { status: r.status, headers: r.headers, ...(await r.json()) };
  };
  const ok = async (...args) => { const r = await api(...args); assert.equal(r.ok, true, JSON.stringify(r)); return r.data; };
  return { server, port, origin, api, ok, exportFile, dir, stop() { server.close(); fs.rmSync(dir, { recursive: true, force: true }); } };
}

const importText = (t, name = 'ma-nhai.txt', text = TEXT) => t.ok('POST', '/api/sources', { name, kind: 'local_text', text });
const jobParams = (sourceId, extra = {}) => ({ landmarkId: 'marble-mountains', level: 'A2', strand: 'culture-heritage', learnerGroup: 'Hướng dẫn viên trẻ', topic: 'ma-nhai', sourceIds: [sourceId], ...extra });
const evidence = (src, extra = {}) => ({ reviewedBy: 'Nguyễn Thị Lan', reviewedAt: '2026-11-30T08:00:00Z', sourceRevisions: [{ sourceId: src.sourceId, sourceRevision: src.sourceRevision }], confirmed: true, ...extra });
const draftJson = (src, mutate = () => {}) => {
  const d = JSON.parse(draftTemplate.replaceAll('SRC', src.sourceId));
  mutate(d);
  return JSON.stringify(d);
};

// Takes a lesson from import to published through the real endpoints.
async function publish(t, src, params, mutate) {
  const job = await t.ok('POST', '/api/prompt', params);
  const draft = await t.ok('POST', '/api/drafts', { jobId: job.jobId, json: draftJson(src, mutate) });
  const id = job.lessonId, rev = job.revision;
  await t.ok('POST', '/api/review', { lessonId: id, expectedRevision: rev, transition: 'submit' });
  await t.ok('POST', '/api/review', { lessonId: id, expectedRevision: rev, transition: 'approve', reviewEvidence: evidence(src) });
  await t.ok('POST', '/api/review', { lessonId: id, expectedRevision: rev, transition: 'publish', reviewEvidence: evidence(src) });
  return { job, draft };
}

test('authoring server: loopback host/origin guards, JSON only, body cap, strict CSP, UI allowlist', async () => {
  const t = await start();
  try {
    assert.equal(t.server.address().address, '127.0.0.1');
    const list = await t.api('GET', '/api/sources');
    assert.deepEqual(list.data, []);
    const csp = list.headers.get('content-security-policy');
    assert.match(csp, /default-src 'none'/);
    assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval|\*/);
    const rebound = await new Promise(res => http.get({ host: '127.0.0.1', port: t.port, path: '/api/sources', headers: { Host: 'evil.test' } }, r => res(r.statusCode)));
    assert.equal(rebound, 421);
    const body = { name: 'a.txt', kind: 'local_text', text: 'x' };
    assert.equal((await t.api('POST', '/api/sources', body, { Origin: 'https://evil.test' })).status, 403);
    assert.equal((await t.api('POST', '/api/sources', body, { Origin: '' })).status, 403);
    assert.equal((await t.api('DELETE', '/api/sources/src-a', undefined, { Origin: 'https://evil.test' })).status, 403);
    assert.equal((await t.api('POST', '/api/sources', JSON.stringify(body), { 'Content-Type': 'text/plain' })).status, 415);
    assert.equal((await t.api('POST', '/api/sources', '{not json')).code, 'INVALID_REQUEST');
    assert.equal((await t.api('POST', '/api/sources', { name: 'a.txt', kind: 'local_text', text: 'x'.repeat(5 * 1024 * 1024) })).code, 'TOO_LARGE');
    assert.equal((await t.api('GET', '/api/nope')).status, 404);
    for (const p of ['/db.json', '/../package.json', '/authoring-data/db.json', '/%2e%2e/package.json']) {
      assert.equal((await fetch(t.origin + p)).status, 404, p);
    }
    assert.equal((await fetch(t.origin + '/', { method: 'POST' })).status, 405);
    const ui = await fetch(t.origin + '/authoring.js');
    if (ui.status === 200) assert.match(ui.headers.get('content-security-policy'), /script-src 'self'/); // written by the frontend agent
  } finally { t.stop(); }
});

test('sources: unsupported/too large/unextractable imports are refused and never replace the previous revision', async () => {
  const t = await start();
  try {
    const src = await importText(t);
    assert.equal(src.sourceId, 'src-ma-nhai');
    assert.deepEqual(src.segments.map(s => s.locator), ['line 1-2', 'line 4']);
    assert.equal((await importText(t)).sourceRevision, 1); // same content: same revision
    const bad = (body, code) => t.api('POST', '/api/sources', body).then(r => assert.equal(r.code, code, JSON.stringify(r).slice(0, 200)));
    await bad({ name: 'ma-nhai.docx', kind: 'local_text', text: 'x' }, 'UNSUPPORTED_FORMAT');
    await bad({ name: 'ma-nhai.txt', kind: 'local_text', text: 'bad � bytes' }, 'UNSUPPORTED_FORMAT');
    await bad({ name: 'ma-nhai.txt', kind: 'web', text: 'x' }, 'UNSUPPORTED_FORMAT');
    await bad({ name: 'ma-nhai.txt', kind: 'local_text', text: 'a'.repeat(2 * 1024 * 1024 + 1) }, 'TOO_LARGE');
    await bad({ name: 'ma-nhai.pdf', kind: 'local_pdf', text: '%PDF-1.7 binary' }, 'EXTRACT_FAILED');
    await bad({ name: 'ma-nhai.txt', kind: 'local_text', text: '   \n' }, 'EXTRACT_FAILED');
    const after = await t.ok('GET', '/api/sources');
    assert.equal(after.length, 1);
    assert.equal(after[0].sourceRevision, 1);
    assert.equal(after[0].segments.length, 2);
    const pdf = await t.ok('POST', '/api/sources', { name: 'giao-an.pdf', kind: 'local_pdf', text: '[[page 6]]\nMa nhai text.\n[[page 7]]\nSecond page.' });
    assert.deepEqual(pdf.segments.map(s => s.locator), ['page 6', 'page 7']);
    const changed = await importText(t, 'ma-nhai.txt', TEXT + 'More.\n');
    assert.equal(changed.sourceRevision, 2);
  } finally { t.stop(); }
});

test('prompt job: limits, stable lesson id, bound snapshot, template filled', async () => {
  const t = await start();
  try {
    const src = await importText(t);
    const job = await t.ok('POST', '/api/prompt', jobParams(src.sourceId));
    assert.equal(job.lessonId, 'marble-mountains-ma-nhai-a2'); // derived as `${landmarkId}-${topic}-${level.toLowerCase()}`
    assert.equal(job.revision, 1);
    assert.match(job.text, /lessonId=marble-mountains-ma-nhai-a2, revision=1/);
    assert.match(job.text, /final_consonant/);
    assert.match(job.text, /BEGIN SOURCE src-ma-nhai line 1-2/);
    assert.doesNotMatch(job.text, /\{\{/);
    assert.equal((await t.ok('POST', '/api/prompt', jobParams(src.sourceId))).jobId, job.jobId); // same inputs, same job
    assert.equal((await t.api('POST', '/api/prompt', jobParams(src.sourceId, { level: 'A3' }))).code, 'INVALID_REQUEST');
    assert.equal((await t.api('POST', '/api/prompt', jobParams('src-missing'))).code, 'NOT_FOUND');
    const ids = [];
    for (let i = 0; i < 6; i++) ids.push((await importText(t, `s${i}.txt`, 'text ' + i)).sourceId);
    assert.equal((await t.api('POST', '/api/prompt', { ...jobParams(ids[0]), sourceIds: ids })).code, 'TOO_LARGE');
    const big = await importText(t, 'big.txt', ('a'.repeat(1000) + '\n').repeat(130));
    assert.equal((await t.api('POST', '/api/prompt', jobParams(big.sourceId))).code, 'TOO_LARGE');
    const some = await t.ok('POST', '/api/prompt', jobParams(big.sourceId, { segmentIds: big.segments.slice(0, 3).map(s => s.id) }));
    assert.ok(some.text.length < 20000);
  } finally { t.stop(); }
});

test('every camera-library location is available in authoring and newly reviewed lessons can be exported', async () => {
  const t = await start();
  try {
    const places = await t.ok('GET', '/api/landmarks');
    assert.deepEqual(places.map(p => p.id).sort(), [
      'apec-park', 'covered-bridge', 'dragon-bridge', 'dragon-carp', 'han-market', 'han-river-bridge',
      'hoi-an-ancient-town', 'linh-ung-lady-buddha', 'marble-mountains',
    ]);
    const src = await importText(t);
    const params = jobParams(src.sourceId, { landmarkId: 'covered-bridge', topic: 'review-flow' });
    const { job } = await publish(t, src, params, d => {
      d.lesson.id = 'covered-bridge-review-flow-a2';
      d.lesson.landmarkId = 'covered-bridge';
    });
    assert.match(job.text, /covered-bridge \(Chùa Cầu \/ Japanese Covered Bridge\)/);
    await t.ok('POST', '/api/export', { confirmed: true });
    const catalog = JSON.parse(fs.readFileSync(t.exportFile, 'utf8'));
    assert.deepEqual(catalog.landmarks.find(m => m.id === 'covered-bridge').lessonIds, ['covered-bridge-review-flow-a2']);
    assert.deepEqual(catalog.landmarks.find(m => m.id === 'marble-mountains').lessonIds, []);
  } finally { t.stop(); }
});

test('drafts: parse errors keep the previous draft, same JSON is one draft, self-declared status and reviewer fields are never trusted', async () => {
  const t = await start();
  try {
    const src = await importText(t);
    const job = await t.ok('POST', '/api/prompt', jobParams(src.sourceId));
    const good = await t.ok('POST', '/api/drafts', { jobId: job.jobId, json: draftJson(src) });
    assert.deepEqual(good.issues, []);
    const again = await t.ok('POST', '/api/drafts', { jobId: job.jobId, json: draftJson(src) });
    assert.equal(again.draftId, good.draftId);
    assert.equal((await t.api('POST', '/api/drafts', { jobId: job.jobId, json: '{"lesson": ' })).code, 'INVALID_DRAFT');
    assert.equal((await t.api('POST', '/api/drafts', { jobId: job.jobId, json: '[]' })).code, 'INVALID_DRAFT');
    assert.equal((await t.api('POST', '/api/drafts', { jobId: 'job-x', json: '{}' })).code, 'NOT_FOUND');
    assert.equal((await t.ok('GET', '/api/drafts')).length, 1);

    const claimed = await t.ok('POST', '/api/drafts', { jobId: job.jobId, json: draftJson(src, d => { d.status = 'published'; d.lesson.reviewedBy = 'Someone'; d.reviewedAt = '2026-01-01'; }) });
    assert.equal(claimed.draftId, good.draftId); // reviewer fields are stripped, so the content is the same draft
    assert.deepEqual(claimed.issues.map(i => i.code).sort(), ['REVIEW_FIELDS_IGNORED', 'SELF_DECLARED_STATUS']);
    const detail = await t.ok('GET', '/api/drafts/' + claimed.draftId);
    assert.equal(detail.status, 'draft');
    assert.equal(detail.lesson.reviewedBy, undefined);
    assert.equal((await t.api('POST', '/api/review', { lessonId: job.lessonId, expectedRevision: 1, transition: 'submit' })).code, 'INVALID_DRAFT');

    const other = await t.ok('POST', '/api/drafts', { jobId: job.jobId, json: draftJson(src, d => {
      d.lesson.level = 'B1'; d.lesson.facts[0].evidence[0].sourceId = 'src-other'; d.lesson.facts[1].status = 'conflict'; d.lesson.reading.factIds = ['f9'];
    }) });
    assert.deepEqual([...new Set(other.issues.map(i => i.code))].sort(), ['EVIDENCE_SOURCE', 'FACT_REF', 'FACT_UNRESOLVED', 'ID_MISMATCH']);
    assert.notEqual(other.draftId, good.draftId);
  } finally { t.stop(); }
});

test('review: human evidence required for the exact revision; publish; edit after approval makes the next revision', async () => {
  const t = await start();
  try {
    const src = await importText(t);
    const job = await t.ok('POST', '/api/prompt', jobParams(src.sourceId));
    await t.ok('POST', '/api/drafts', { jobId: job.jobId, json: draftJson(src) });
    const review = (transition, extra = {}, revision = 1) => t.api('POST', '/api/review', { lessonId: job.lessonId, expectedRevision: revision, transition, ...extra });
    assert.equal((await review('approve')).code, 'REVISION_CONFLICT'); // still a draft: cannot skip review
    assert.equal((await review('submit', {}, 9)).code, 'REVISION_CONFLICT');
    assert.equal((await review('submit')).data.status, 'in_review');
    assert.equal((await review('approve')).code, 'REVIEW_REQUIRED');
    for (const bad of [{ confirmed: false }, { reviewedBy: 'Claude' }, { reviewedBy: 'GPT-5' }, { reviewedBy: '' }, { reviewedAt: 'yesterday' }, { sourceRevisions: [] },
      { sourceRevisions: [{ sourceId: src.sourceId, sourceRevision: 9 }] }, { revision: 2 }]) {
      assert.equal((await review('approve', { reviewEvidence: evidence(src, bad) })).code, 'REVIEW_REQUIRED', JSON.stringify(bad));
    }
    assert.equal((await review('return')).data.status, 'draft');
    assert.equal((await review('submit')).data.status, 'in_review');
    const approved = await review('approve', { reviewEvidence: evidence(src) });
    assert.deepEqual([approved.data.status, approved.data.reviewedBy], ['approved', 'Nguyễn Thị Lan']);
    assert.equal((await review('publish', { reviewEvidence: evidence(src, { confirmed: false }) })).code, 'REVIEW_REQUIRED');
    assert.equal((await review('publish', { reviewEvidence: evidence(src) })).data.status, 'published');

    // Re-importing into a published revision is refused; a new job starts revision 2 and r1 stays published.
    assert.equal((await t.api('POST', '/api/drafts', { jobId: job.jobId, json: draftJson(src, d => { d.lesson.title.en = 'Changed'; }) })).code, 'REVISION_CONFLICT');
    const next = await t.ok('POST', '/api/prompt', jobParams(src.sourceId));
    assert.equal(next.revision, 2);
    const r2 = await t.ok('POST', '/api/drafts', { jobId: next.jobId, json: draftJson(src, d => { d.lesson.revision = 2; d.lesson.title.en = 'Changed'; }) });
    assert.equal(r2.revision, 2);
    assert.deepEqual(r2.issues, []);
    const lessons = await t.ok('GET', '/api/lessons');
    assert.deepEqual(lessons[0].revisions.map(r => [r.revision, r.status]), [[1, 'published'], [2, 'draft']]);
    assert.equal((await t.api('POST', '/api/prompt', jobParams(src.sourceId, { learnerGroup: 'x' }))).ok, true);
    await review('submit', {}, 2);
    assert.equal((await t.api('POST', '/api/prompt', jobParams(src.sourceId, { learnerGroup: 'y' }))).code, 'REVISION_CONFLICT'); // r2 is in review
    assert.equal((await review('withdraw')).data.status, 'withdrawn');
  } finally { t.stop(); }
});

test('export: public projection only; refusals keep the previous catalog byte for byte', async () => {
  const t = await start();
  try {
    const src = await importText(t);
    const before = fs.readFileSync(t.exportFile, 'utf8');
    assert.equal((await t.api('POST', '/api/export', {})).code, 'REVIEW_REQUIRED'); // needs confirmation
    await publish(t, src, jobParams(src.sourceId));
    // Lessons whose landmark is not in the catalog, or whose asset audio has no license, block the whole export.
    const stray = jobParams(src.sourceId, { landmarkId: 'unknown-place', topic: 'x' });
    await publish(t, src, stray, d => { d.lesson.id = 'unknown-place-x-a2'; d.lesson.landmarkId = 'unknown-place'; });
    let refused = await t.api('POST', '/api/export', { confirmed: true });
    assert.equal(refused.code, 'INVALID_DRAFT');
    assert.ok(refused.issues.some(i => i.code === 'LESSON_REF'));
    assert.equal(fs.readFileSync(t.exportFile, 'utf8'), before);
    await t.ok('POST', '/api/review', { lessonId: 'unknown-place-x-a2', expectedRevision: 1, transition: 'withdraw' });

    await publish(t, src, jobParams(src.sourceId, { level: 'B1' }), d => {
      d.lesson.id = 'marble-mountains-ma-nhai-b1'; d.lesson.level = 'B1'; d.lesson.vocabulary[0].audio = { kind: 'asset', src: 'assets/audio/x.mp3' };
    });
    refused = await t.api('POST', '/api/export', { confirmed: true });
    assert.ok(refused.issues.some(i => i.code === 'ASSET_RIGHTS'), JSON.stringify(refused));
    assert.equal(fs.readFileSync(t.exportFile, 'utf8'), before);
    await t.ok('POST', '/api/review', { lessonId: 'marble-mountains-ma-nhai-b1', expectedRevision: 1, transition: 'withdraw' });

    const done = await t.ok('POST', '/api/export', { confirmed: true });
    assert.deepEqual(done.lessonIds, ['marble-mountains-ma-nhai-a2']);
    const text = fs.readFileSync(t.exportFile, 'utf8'), catalog = JSON.parse(text);
    assert.equal(catalog.catalogVersion, JSON.parse(read('assets/data/landmark-learning.v1.json')).catalogVersion + 1);
    assert.deepEqual(schema.validateCatalog(catalog), []);
    assert.deepEqual(catalog.landmarks.find(m => m.id === 'marble-mountains').lessonIds, ['marble-mountains-ma-nhai-a2']);
    assert.doesNotMatch(text, /excerpt|evidence|rightsNote|"fixture"|authoring-data|SRC|reviewedBy|[A-Z]:\\/);
    assert.equal(catalog.lessons[0].facts[0].sources[0].title, 'ma-nhai');
    assert.equal(fs.readdirSync(path.dirname(t.exportFile)).length, 1); // no temp file left behind
  } finally { t.stop(); }
});

test('delete source: drops unreviewed derived drafts, keeps reviewed lessons without source text', async () => {
  const t = await start();
  try {
    const a = await importText(t, 'a.txt'), b = await importText(t, 'b.txt', 'Other text.');
    const jobA = await t.ok('POST', '/api/prompt', jobParams(a.sourceId));
    await t.ok('POST', '/api/drafts', { jobId: jobA.jobId, json: draftJson(a) });
    const keep = await publish(t, b, jobParams(b.sourceId, { topic: 'kept' }), d => { d.lesson.id = 'marble-mountains-kept-a2'; });
    const gone = await t.ok('DELETE', '/api/sources/' + a.sourceId);
    assert.deepEqual([gone.removedJobs, gone.removedDrafts], [1, 1]);
    assert.equal((await t.api('GET', '/api/drafts/' + keep.draft.draftId)).data.status, 'published');
    const removed = await t.ok('DELETE', '/api/sources/' + b.sourceId);
    assert.deepEqual(removed.keptReviewed, ['marble-mountains-kept-a2']);
    const detail = await t.ok('GET', '/api/drafts/' + keep.draft.draftId);
    assert.deepEqual(detail.sources.map(s => s.sourceId), [b.sourceId]);
    assert.equal((await t.api('DELETE', '/api/sources/src-none')).code, 'NOT_FOUND');
    assert.deepEqual(await t.ok('GET', '/api/lessons').then(l => l.map(x => x.lessonId)), ['marble-mountains-kept-a2']);
  } finally { t.stop(); }
});

test('authoring never reaches the public site; files stay small', () => {
  const { siteFiles, shellFiles } = require('../scripts/site.cjs');
  for (const f of [...siteFiles(), ...shellFiles()]) assert.ok(!/^(authoring|authoring-data)\//.test(f) && !f.includes('fixture') && !f.includes('landmark-draft'), f);
  assert.match(read('.gitignore'), /^authoring-data\/$/m);
  for (const f of ['scripts/authoring-serve.cjs', ...fs.readdirSync(path.join(root, 'scripts/authoring')).map(n => 'scripts/authoring/' + n),
    'lib/landmark-schema.js', 'data/landmark-catalog.js', 'data/landmark-progress.js']) assert.ok(read(f).trimEnd().split(/\r?\n/).length <= 300, f);
});
