'use strict';
// Landmark lesson contract v1 (docs/landmark-learning-spec.md §5): pure validation shared by browser and Node. Owner: backend agent.
// validateLesson(lesson, {draft}) and validateCatalog(catalog) return issues[] of {code, path, message}; [] means valid.
// draft=true checks the authoring form (facts carry evidence[]); default checks the public projection (facts carry sources[]).
const LL_CEFR = ['A1', 'A2', 'B1', 'B2', 'C1'];
const LL_STRANDS = ['landmarks', 'food', 'weather-climate', 'culture-heritage', 'history-place-names', 'location-people-life'];
// PRD §6 pronunciation taxonomy (closed enum).
const LL_PRON = ['final_consonant', 's_ed_ending', 'final_voicing', 'cluster', 'th', 'sibilant', 'consonant_sub', 'vowel_length',
  'vowel_quality', 'word_stress', 'rhythm', 'weak_form', 'linking', 'intonation'];
const LL_FACT_KINDS = ['stable', 'time_sensitive', 'contested'];
const LL_FACT_STATUS = ['supported', 'missing', 'conflict'];
const LL_KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const LL_DATE = /^\d{4}-\d{2}-\d{2}$/;

const llStr = v => typeof v === 'string' && v.trim() !== '';
const llInt = v => Number.isInteger(v) && v > 0;
const llLoc = v => !!v && typeof v === 'object' && llStr(v.vi) && llStr(v.en);
const llArr = (v, min = 0, max = Infinity) => Array.isArray(v) && v.length >= min && v.length <= max;

function llCollect() {
  const issues = [];
  const add = (code, path, message) => issues.push({ code, path, message });
  return { issues, add, need: (ok, code, path, message) => { if (!ok) add(code, path, message); return ok; } };
}

function llFacts(c, lesson, draft) {
  const ids = new Set();
  if (!c.need(llArr(lesson.facts, 1), 'FACTS', 'facts', 'facts must be a non-empty array')) return ids;
  lesson.facts.forEach((f, i) => {
    const p = `facts[${i}]`;
    if (!c.need(f && llStr(f.id) && LL_KEBAB.test(f.id), 'ID', p + '.id', 'fact id must be kebab-case')) return;
    c.need(!ids.has(f.id), 'DUPLICATE_ID', p + '.id', 'duplicate fact id ' + f.id);
    ids.add(f.id);
    c.need(llLoc(f.text), 'LOCALIZED', p + '.text', 'text needs vi and en');
    c.need(LL_FACT_KINDS.includes(f.kind), 'ENUM', p + '.kind', 'kind must be stable|time_sensitive|contested');
    if (f.status !== undefined || draft) c.need(LL_FACT_STATUS.includes(f.status), 'ENUM', p + '.status', 'status must be supported|missing|conflict');
    if (f.status === 'missing' || f.status === 'conflict') c.add('FACT_UNRESOLVED', p + '.status', `fact ${f.id} is ${f.status}`);
    if (f.kind === 'time_sensitive') c.need(LL_DATE.test(f.asOf || ''), 'AS_OF_REQUIRED', p + '.asOf', 'time_sensitive fact needs asOf YYYY-MM-DD');
    else if (f.asOf !== undefined) c.need(LL_DATE.test(f.asOf), 'AS_OF_REQUIRED', p + '.asOf', 'asOf must be YYYY-MM-DD');
    if (draft) {
      const ev = f.evidence;
      c.need(llArr(ev, f.status === 'supported' ? 1 : 0) && ev.every(e => e && llStr(e.sourceId) && llStr(e.location) && llStr(e.excerpt)),
        'MISSING_EVIDENCE', p + '.evidence', 'evidence needs {sourceId, location, excerpt}');
    } else {
      c.need(llArr(f.sources, 1) && f.sources.every(s => s && llStr(s.title) && llStr(s.location) && (s.url === undefined || /^https:\/\//.test(s.url))),
        'MISSING_EVIDENCE', p + '.sources', 'sources need {title, location, url? https}');
    }
  });
  return ids;
}

function llVocab(c, vocab) {
  if (!c.need(llArr(vocab, 8, 12), 'VOCAB_COUNT', 'vocabulary', 'vocabulary needs 8-12 items')) return;
  const ids = new Set(), terms = new Set();
  vocab.forEach((v, i) => {
    const p = `vocabulary[${i}]`;
    c.need(v && LL_KEBAB.test(v.id || ''), 'ID', p + '.id', 'vocabulary id must be kebab-case');
    c.need(v && !ids.has(v.id), 'DUPLICATE_ID', p + '.id', 'duplicate vocabulary id');
    c.need(v && !terms.has(String(v.termEn).toLowerCase()), 'DUPLICATE_ID', p + '.termEn', 'duplicate vocabulary term');
    if (!v) return;
    ids.add(v.id); terms.add(String(v.termEn).toLowerCase());
    for (const k of ['termEn', 'ipa', 'meaningVi', 'exampleEn']) c.need(llStr(v[k]), 'REQUIRED', `${p}.${k}`, k + ' is required');
    const a = v.audio;
    c.need(a && ((a.kind === 'tts' && llStr(a.textEn)) || (a.kind === 'asset' && llStr(a.src))), 'AUDIO', p + '.audio', 'audio must be {kind:"tts",textEn} or {kind:"asset",src}');
  });
}

function llRoleplay(c, rp, ref) {
  if (!c.need(rp && typeof rp === 'object', 'REQUIRED', 'roleplay', 'roleplay is required')) return;
  c.need(LL_KEBAB.test(rp.id || ''), 'ID', 'roleplay.id', 'roleplay id must be kebab-case');
  c.need(llStr(rp.persona) && llStr(rp.openingEn), 'REQUIRED', 'roleplay', 'persona and openingEn are required');
  ref('roleplay.factIds', rp.factIds);
  if (!c.need(llArr(rp.turns, 3), 'TURN_COUNT', 'roleplay.turns', 'roleplay needs at least 3 prompt/answer pairs')) return;
  rp.turns.forEach((t, i) => {
    const p = `roleplay.turns[${i}]`;
    for (const k of ['promptEn', 'learnerGoalEn', 'modelAnswerEn']) c.need(t && llStr(t[k]), 'REQUIRED', `${p}.${k}`, k + ' is required');
    ref(p + '.factIds', t && t.factIds);
  });
}

function llQuiz(c, quiz, ref) {
  if (!c.need(llArr(quiz, 1), 'QUIZ', 'quiz', 'quiz needs at least one question')) return;
  const qids = new Set();
  quiz.forEach((q, i) => {
    const p = `quiz[${i}]`;
    if (!c.need(q && LL_KEBAB.test(q.id || '') && !qids.has(q.id), 'ID', p + '.id', 'quiz id must be unique kebab-case')) return;
    qids.add(q.id);
    c.need(llStr(q.promptEn), 'REQUIRED', p + '.promptEn', 'promptEn is required');
    const ch = llArr(q.choices, 2) ? q.choices.map(x => x && x.id) : [];
    c.need(ch.length >= 2 && ch.every(id => LL_KEBAB.test(id || '')) && new Set(ch).size === ch.length && q.choices.every(x => llStr(x.textEn)),
      'CHOICES', p + '.choices', 'choices need unique ids and textEn (min 2)');
    c.need(ch.filter(id => id === q.correctChoiceId).length === 1, 'CORRECT_CHOICE', p + '.correctChoiceId', 'correctChoiceId must match exactly one choice');
    c.need(llLoc(q.explanation), 'LOCALIZED', p + '.explanation', 'explanation needs vi and en');
    ref(p + '.factIds', q.factIds);
  });
}

function validateLesson(lesson, opts = {}) {
  const c = llCollect();
  if (!c.need(lesson && typeof lesson === 'object', 'INVALID', '', 'lesson must be an object')) return c.issues;
  const draft = !!opts.draft;
  c.need(LL_KEBAB.test(lesson.id || ''), 'ID', 'id', 'lesson id must be kebab-case');
  c.need(LL_KEBAB.test(lesson.landmarkId || ''), 'ID', 'landmarkId', 'landmarkId must be kebab-case');
  c.need(LL_CEFR.includes(lesson.level), 'ENUM', 'level', 'level must be A1|A2|B1|B2|C1');
  c.need(LL_STRANDS.includes(lesson.strand), 'ENUM', 'strand', 'unknown strand');
  c.need(llInt(lesson.revision), 'REVISION', 'revision', 'revision must be a positive integer');
  c.need(llLoc(lesson.title), 'LOCALIZED', 'title', 'title needs vi and en');
  c.need(llLoc(lesson.canDo), 'LOCALIZED', 'canDo', 'canDo needs vi and en');
  const facts = llFacts(c, lesson, draft);
  const ref = (path, ids) => {
    if (!c.need(llArr(ids, 1), 'FACT_REF', path, 'factIds must be a non-empty array')) return;
    for (const id of ids) c.need(facts.has(id), 'FACT_REF', path, 'unknown fact ' + id);
  };
  const r = lesson.reading, s = lesson.sample;
  c.need(r && llLoc(r), 'LOCALIZED', 'reading', 'reading needs vi and en');
  ref('reading.factIds', r && r.factIds);
  c.need(s && llStr(s.textEn), 'REQUIRED', 'sample.textEn', 'sample.textEn is required');
  ref('sample.factIds', s && s.factIds);
  llVocab(c, lesson.vocabulary);
  llRoleplay(c, lesson.roleplay, ref);
  const pr = lesson.pronunciation;
  c.need(pr && LL_PRON.includes(pr.categoryId), 'ENUM', 'pronunciation.categoryId', 'categoryId must be a PRD §6 category');
  c.need(pr && llStr(pr.targetTextEn) && llLoc(pr.tip), 'REQUIRED', 'pronunciation', 'targetTextEn and tip{vi,en} are required');
  llQuiz(c, lesson.quiz, ref);
  return c.issues;
}

function llPin(c, pin, p) {
  if (!pin) return;
  const ok = Number.isFinite(pin.lat) && Math.abs(pin.lat) <= 90 && Number.isFinite(pin.lng) && Math.abs(pin.lng) <= 180;
  c.need(ok && llStr(pin.sourceRef) && LL_DATE.test(pin.checkedOn || ''), 'PIN', p, 'pin needs finite lat/lng in range, sourceRef and checkedOn');
}

function validateCatalog(catalog) {
  const c = llCollect();
  if (!c.need(catalog && typeof catalog === 'object', 'INVALID', '', 'catalog must be an object')) return c.issues;
  c.need(catalog.schemaVersion === 1, 'SCHEMA_VERSION', 'schemaVersion', 'schemaVersion must be 1');
  c.need(Number.isInteger(catalog.catalogVersion) && catalog.catalogVersion >= 0, 'REVISION', 'catalogVersion', 'catalogVersion must be an integer');
  c.need(llArr(catalog.landmarks) && llArr(catalog.lessons), 'INVALID', '', 'landmarks and lessons must be arrays');
  if (!llArr(catalog.landmarks) || !llArr(catalog.lessons)) return c.issues;
  const lessons = new Map(), seen = new Set();
  catalog.lessons.forEach((l, i) => {
    c.need(l && !lessons.has(l.id), 'DUPLICATE_ID', `lessons[${i}].id`, 'duplicate lesson id');
    if (l) lessons.set(l.id, l);
  });
  const ids = new Set();
  catalog.landmarks.forEach((m, i) => {
    const p = `landmarks[${i}]`;
    c.need(m && LL_KEBAB.test(m.id || '') && !ids.has(m.id), 'ID', p + '.id', 'landmark id must be unique kebab-case');
    if (!m) return;
    ids.add(m.id);
    c.need(llLoc(m.name) && llStr(m.cityId), 'REQUIRED', p, 'name{vi,en} and cityId are required');
    llPin(c, m.pin, p + '.pin');
    if (m.image) c.need(['src', 'alt', 'credit', 'license'].every(k => llStr(m.image[k])), 'IMAGE', p + '.image', 'image needs src, alt, credit, license');
    if (!c.need(llArr(m.lessonIds), 'REQUIRED', p + '.lessonIds', 'lessonIds must be an array')) return;
    for (const id of m.lessonIds) {
      const l = lessons.get(id);
      if (!c.need(l, 'LESSON_REF', p + '.lessonIds', 'unknown lesson ' + id)) continue;
      c.need(l.landmarkId === m.id, 'LESSON_REF', p + '.lessonIds', `lesson ${id} belongs to ${l.landmarkId}`);
      c.need(!seen.has(m.id + l.level), 'DUPLICATE_ID', p + '.lessonIds', 'two lessons for level ' + l.level);
      seen.add(m.id + l.level);
    }
  });
  for (const l of lessons.values()) c.need(ids.has(l.landmarkId), 'LESSON_REF', 'lessons', `lesson ${l.id} has unknown landmark`);
  return c.issues;
}

if (typeof module !== 'undefined') module.exports = { validateLesson, validateCatalog, LL_CEFR, LL_STRANDS, LL_PRON, LL_FACT_KINDS, LL_FACT_STATUS, LL_KEBAB, LL_DATE };
