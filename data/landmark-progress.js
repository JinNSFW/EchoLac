'use strict';
// Landmark lesson progress (spec §5). One owner-scoped record per lessonId+revision under the learning key 'landmark-learning'
// (registered in data/storage.js, so owner switching and clearing keep working). Stores only step/quiz IDs: never photos, location, audio or transcripts.
// Results: {ok:true,data,changed?} or {ok:false,code,retryable}. Codes: NOT_FOUND, UNAVAILABLE, INVALID_DATA, OWNER_CHANGED, STORAGE_ERROR.
const LL_STEPS = ['read', 'listen', 'speak', 'quiz'];
const LL_PROGRESS_KEY = 'landmark-learning';

const llEmptyRecord = () => ({ lastStep: null, completedSteps: [], quizAnswers: {}, completedQuiz: false, updatedAt: null });
const llRecordKey = (lessonId, revision) => lessonId + '@' + revision;
const llStore = () => {
  const s = store.get(LL_PROGRESS_KEY, null);
  return { records: { ...(s && s.records) }, cursors: { ...(s && s.cursors) } };
};

function readProgress(lessonId, revision) {
  const r = llStore().records[llRecordKey(lessonId, revision)];
  return llOk({ ...llEmptyRecord(), ...r, completedSteps: [...(r?.completedSteps || [])], quizAnswers: { ...r?.quizAnswers } });
}

function readLandmarkCursor(landmarkId) {
  const c = llStore().cursors[landmarkId];
  return c ? { lessonId: c.lessonId, level: c.level, revision: c.revision } : null;
}

// Applies one event to a copy of the record; returns false when the event is invalid for this lesson.
function llApply(rec, cursor, lesson, event) {
  const step = event.step;
  if (event.type === 'openStep' || event.type === 'completeStep') {
    if (!LL_STEPS.includes(step)) return false;
    if (event.type === 'openStep') {
      rec.lastStep = step;
      Object.assign(cursor, { lessonId: lesson.id, level: lesson.level, revision: lesson.revision });
    } else if (!rec.completedSteps.includes(step)) rec.completedSteps = LL_STEPS.filter(s => s === step || rec.completedSteps.includes(s));
    return true;
  }
  if (event.type === 'retryQuiz') { rec.quizAnswers = {}; return true; }
  if (event.type !== 'answer') return false;
  const q = lesson.quiz.find(x => x.id === event.questionId);
  if (!q || !q.choices.some(c => c.id === event.choiceId)) return false;
  rec.quizAnswers[q.id] = event.choiceId;
  if (lesson.quiz.every(x => rec.quizAnswers[x.id])) {
    rec.completedQuiz = true;
    if (!rec.completedSteps.includes('quiz')) rec.completedSteps = LL_STEPS.filter(s => s === 'quiz' || rec.completedSteps.includes(s));
  }
  return true;
}

function llSaveNow(owner, lessonId, revision, event) {
  const lesson = typeof getLesson === 'function' ? getLesson(lessonId) : null;
  if (!lesson || !lesson.ok) return lesson || llFail('UNAVAILABLE', true);
  if (lesson.data.revision !== revision) return llFail('NOT_FOUND');
  if (!learningSessionCurrent() || learningOwner !== owner) return llFail('OWNER_CHANGED');
  const state = llStore(), key = llRecordKey(lessonId, revision);
  const before = state.records[key] || llEmptyRecord();
  const rec = { ...llEmptyRecord(), ...before, completedSteps: [...(before.completedSteps || [])], quizAnswers: { ...before.quizAnswers } };
  const cursor = { ...state.cursors[lesson.data.landmarkId] };
  if (!llApply(rec, cursor, lesson.data, event)) return llFail('INVALID_DATA');
  const changed = JSON.stringify(rec) !== JSON.stringify({ ...llEmptyRecord(), ...before }) || (cursor.lessonId && JSON.stringify(cursor) !== JSON.stringify(state.cursors[lesson.data.landmarkId] || null));
  if (!changed) return { ...llOk(rec), changed: false };
  rec.updatedAt = new Date().toISOString();
  state.records[key] = rec;
  if (cursor.lessonId) state.cursors[lesson.data.landmarkId] = cursor;
  // Owner is verified again right before the write: another tab may have switched accounts meanwhile.
  if (!learningSessionCurrent() || learningOwner !== owner) return llFail('OWNER_CHANGED');
  return store.set(LL_PROGRESS_KEY, state) ? { ...llOk(rec), changed: true } : llFail('STORAGE_ERROR', true);
}

// Read-merge-write is serialized across tabs per owner with Web Locks when available.
async function saveLessonProgress(lessonId, revision, event) {
  if (!learningSessionCurrent()) return llFail('OWNER_CHANGED');
  const owner = learningOwner;
  const run = () => llSaveNow(owner, lessonId, revision, event || {});
  try {
    return await (globalThis.navigator?.locks ? navigator.locks.request('echolac-landmark:' + owner, run) : run());
  } catch { return llFail('STORAGE_ERROR', true); }
}
