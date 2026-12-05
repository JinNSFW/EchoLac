const fs = require('node:fs');
const { validateLesson, validateCatalog } = require('../../lib/landmark-schema.js');
const { fail, sha, stable, latestRevision, atomicWrite } = require('./store.cjs');

// draft -> in_review -> approved -> published; in_review -> draft (return); published -> withdrawn.
const FLOW = { submit: ['draft', 'in_review'], return: ['in_review', 'draft'], approve: ['in_review', 'approved'], publish: ['approved', 'published'], withdraw: ['published', 'withdrawn'] };
const NOT_HUMAN = /\b(ai|gpt|claude|llm|bot|model|assistant|auto|system|test|todo|n\/a|none)\b/i;
const digest = lesson => sha(stable(lesson));

function checkEvidence(ev, rec) {
  const bad = message => fail('REVIEW_REQUIRED', message, 409);
  if (!ev || typeof ev !== 'object') bad('Review evidence is required.');
  if (ev.confirmed !== true) bad('The reviewer must confirm (confirmed: true).');
  const name = typeof ev.reviewedBy === 'string' ? ev.reviewedBy.trim() : '';
  if (name.length < 2 || name.length > 100 || NOT_HUMAN.test(name) || !/\p{L}/u.test(name)) bad('reviewedBy must be a real person name or reviewer code.');
  if (typeof ev.reviewedAt !== 'string' || Number.isNaN(Date.parse(ev.reviewedAt)) || Date.parse(ev.reviewedAt) > Date.now() + 5 * 60000) bad('reviewedAt must be a valid past ISO time.');
  if (ev.revision !== undefined && ev.revision !== rec.revision) bad('Review evidence is for a different revision.');
  const key = list => stable((Array.isArray(list) ? list : []).map(s => ({ sourceId: s?.sourceId, sourceRevision: s?.sourceRevision })).sort((a, b) => String(a.sourceId).localeCompare(b.sourceId)));
  if (key(ev.sourceRevisions) !== key(rec.sourceRevisions)) bad('sourceRevisions must list exactly the source revisions this draft was written from.');
  return { reviewedBy: name, reviewedAt: new Date(ev.reviewedAt).toISOString() };
}

function reviewTransition(db, body) {
  const { lessonId, expectedRevision, expectedDraftId, transition, reviewEvidence } = body || {};
  const flow = FLOW[transition];
  if (!flow) fail('INVALID_REQUEST', 'Unknown transition');
  const lesson = db.lessons[lessonId];
  if (!lesson) fail('NOT_FOUND', 'Unknown lesson', 404);
  const rec = lesson.revisions[expectedRevision];
  if (!rec) fail('REVISION_CONFLICT', `${lessonId} has no revision ${expectedRevision}; latest is ${latestRevision(lesson)}.`, 409);
  if (expectedDraftId !== undefined && rec.draftId !== expectedDraftId) fail('REVISION_CONFLICT', 'Bản nháp đã đổi. Mở lại nội dung để duyệt.', 409);
  if (rec.status !== flow[0]) fail('REVISION_CONFLICT', `${lessonId} r${rec.revision} is ${rec.status}; ${transition} needs ${flow[0]}.`, 409);
  const draft = db.drafts[rec.draftId];
  if (transition === 'submit' && draft.issues.length) fail('INVALID_DRAFT', 'Resolve the draft issues (fix the JSON and re-import) before review.', 422, draft.issues);
  if (transition === 'approve') Object.assign(rec, checkEvidence(reviewEvidence, rec), { approvedDigest: digest(draft.lesson), confirmedAt: new Date().toISOString() });
  if (transition === 'return') for (const k of ['reviewedBy', 'reviewedAt', 'approvedDigest']) delete rec[k];
  if (transition === 'publish') {
    if (rec.approvedDigest !== digest(draft.lesson) || !rec.reviewedBy) fail('REVIEW_REQUIRED', 'The lesson changed after approval or has no review record.', 409);
    if (reviewEvidence?.confirmed !== true) fail('REVIEW_REQUIRED', 'Publishing needs reviewEvidence.confirmed: true.', 409);
    // A newer published revision replaces the previous one (one published lesson per id).
    for (const r of Object.values(lesson.revisions)) if (r.status === 'published') { r.status = 'withdrawn'; r.history.push({ at: new Date().toISOString(), transition: 'superseded' }); }
  }
  rec.status = flow[1];
  rec.history.push({ at: new Date().toISOString(), transition });
  return { lessonId, revision: rec.revision, status: rec.status, reviewedBy: rec.reviewedBy, reviewedAt: rec.reviewedAt };
}

// Public projection: whitelisted learner fields only; evidence excerpts, rights notes and paths never leave the tool.
const pick = (o, keys) => Object.fromEntries(keys.filter(k => o?.[k] !== undefined).map(k => [k, o[k]]));
function project(lesson, job) {
  const titles = new Map(job.sources.map(s => [s.sourceId, s]));
  const loc = o => pick(o, ['vi', 'en']);
  return { ...pick(lesson, ['id', 'landmarkId', 'level', 'strand', 'revision']), title: loc(lesson.title), canDo: loc(lesson.canDo),
    reading: { ...loc(lesson.reading), factIds: lesson.reading.factIds }, sample: pick(lesson.sample, ['textEn', 'factIds', 'audioSrc', 'audioLicense']),
    vocabulary: lesson.vocabulary.map(v => ({ ...pick(v, ['id', 'termEn', 'ipa', 'meaningVi', 'exampleEn']), audio: pick(v.audio, ['kind', 'textEn', 'src', 'license']) })),
    roleplay: { ...pick(lesson.roleplay, ['id', 'persona', 'openingEn', 'factIds', 'scenarioId']), turns: lesson.roleplay.turns.map(t => pick(t, ['promptEn', 'learnerGoalEn', 'modelAnswerEn', 'hintEn', 'factIds'])) },
    pronunciation: { ...pick(lesson.pronunciation, ['categoryId', 'targetTextEn', 'unitId']), tip: loc(lesson.pronunciation.tip) },
    quiz: lesson.quiz.map(q => ({ ...pick(q, ['id', 'promptEn', 'correctChoiceId', 'factIds']), explanation: loc(q.explanation), choices: q.choices.map(c => pick(c, ['id', 'textEn'])) })),
    facts: lesson.facts.map(f => ({ ...pick(f, ['id', 'kind', 'asOf']), text: loc(f.text), sources: f.evidence.map(e => {
      const s = titles.get(e.sourceId);
      return { title: s?.title || e.sourceId, ...(s?.url && { url: s.url }), location: e.location };
    }) })) };
}

// Everything that must hold before a revision may reach the public catalog.
function exportProblems(rec, draft, job, projected) {
  const out = [];
  if (!rec.reviewedBy || !rec.reviewedAt || rec.approvedDigest !== digest(draft.lesson)) out.push({ code: 'REVIEW_REQUIRED', path: 'review', message: `${draft.lessonId} r${rec.revision}: no review record for exactly this content` });
  if (stable(rec.sourceRevisions) !== stable(job.sources.map(s => ({ sourceId: s.sourceId, sourceRevision: s.sourceRevision })))) out.push({ code: 'REVIEW_REQUIRED', path: 'review', message: 'source revisions differ from the reviewed snapshot' });
  out.push(...validateLesson(draft.lesson, { draft: true }), ...draft.issues, ...validateLesson(projected));
  for (const [i, v] of projected.vocabulary.entries()) if (v.audio.kind === 'asset' && !v.audio.license) out.push({ code: 'ASSET_RIGHTS', path: `vocabulary[${i}].audio`, message: 'asset audio needs a license' });
  if (projected.sample.audioSrc && !projected.sample.audioLicense) out.push({ code: 'ASSET_RIGHTS', path: 'sample.audioSrc', message: 'sample audio needs audioLicense' });
  if (/[A-Za-z]:[\\/]|authoring-data|\/Users\/|\/home\//.test(JSON.stringify(projected))) out.push({ code: 'LOCAL_PATH', path: '', message: 'a local path would leak into the public catalog' });
  return out;
}

// Writes the public catalog from published revisions only. The previous file is replaced atomically and only after every check passes.
function exportCatalog(db, outFile, body, baseFile = outFile) {
  if (body?.confirmed !== true) fail('REVIEW_REQUIRED', 'Export needs confirmed: true.', 409);
  let current = { landmarks: [], catalogVersion: 0 };
  try { current = JSON.parse(fs.readFileSync(fs.existsSync(outFile) ? outFile : baseFile, 'utf8')); } catch (error) {
    if (error.code !== 'ENOENT') fail('INVALID_DRAFT', 'The current catalog is unreadable; nothing was exported.', 422);
  }
  const catalog = buildCatalog(db, current);
  atomicWrite(outFile, JSON.stringify(catalog, null, 2) + '\n');
  return catalogSummary(catalog);
}

function buildCatalog(db, current) {
  const lessons = [], problems = [];
  for (const [id, l] of Object.entries(db.lessons)) {
    const rec = Object.values(l.revisions).find(r => r.status === 'published');
    if (!rec) continue;
    const draft = db.drafts[rec.draftId], job = db.jobs[rec.jobId];
    if (!draft || !job) { problems.push({ code: 'REVIEW_REQUIRED', path: id, message: 'draft or job record is missing' }); continue; }
    let projected;
    try { projected = project(draft.lesson, job); } catch { problems.push({ code: 'INVALID_DRAFT', path: id, message: 'lesson cannot be projected' }); continue; }
    problems.push(...exportProblems(rec, draft, job, projected).map(p => ({ ...p, path: `${id}:${p.path}` })));
    lessons.push(projected);
  }
  const landmarks = (current.landmarks || []).map(m => ({ ...m, lessonIds: lessons.filter(l => l.landmarkId === m.id).map(l => l.id) }));
  const catalog = { schemaVersion: 1, catalogVersion: (current.catalogVersion || 0) + 1, landmarks, lessons };
  if (!problems.length) problems.push(...validateCatalog(catalog));
  if (/"fixture"\s*:/.test(JSON.stringify(catalog))) problems.push({ code: 'INVALID_DRAFT', path: '', message: 'fixture marker in catalog' });
  if (problems.length) fail(problems.some(p => p.code === 'REVIEW_REQUIRED') ? 'REVIEW_REQUIRED' : 'INVALID_DRAFT', 'Export refused; the previous catalog is untouched.', 422, problems);
  return catalog;
}

const catalogSummary = catalog => ({ catalogVersion: catalog.catalogVersion, lessonIds: catalog.lessons.map(l => l.id) });

module.exports = { reviewTransition, exportCatalog, buildCatalog, catalogSummary };
