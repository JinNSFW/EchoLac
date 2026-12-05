'use strict';
// Account state, local progress and practice dates.

const emptyScores = () => ({ fluency: null, vocab: null, grammar: null, pron: null });
const defaultSettings = () => ({ accent: 'en-GB', rate: 'medium', subs: true });
const studyDateFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });
const studyDate = () => studyDateFormat.format(new Date());
const priorStudyDate = (date, days) => new Date(Date.parse(date) - days * 864e5).toISOString().slice(0, 10);
const demoScores = { fluency: 62, vocab: 71, grammar: 58, pron: 49 };
const demoError = e => SEED_ERRORS.find(seed => seed.id === e?.id);
const unchangedDemoError = e => {
  const seed = demoError(e);
  return seed && Math.max(e.attemptCount || 0, e.attempts?.length || 0) <= seed.attempts.length;
};

function migrateLearningProgress(owner) {
  const savedErrors = rawStore.get('errors', []), errors = Array.isArray(savedErrors) ? savedErrors.filter(Boolean) : [];
  const scores = rawStore.get('scores', {}) ?? {};
  const seeded = errors.some(demoError) || Object.entries(demoScores).every(([key, score]) => scores[key] === score);
  const counter = (key, seed) => Math.max(0, (Number(rawStore.get(key, 0)) || 0) - (seeded ? seed : 0));
  const done = rawStore.get('done', []);
  const progress = {
    errors: errors.filter(e => !unchangedDemoError(e)),
    scores: Object.fromEntries(Object.keys(emptyScores()).map(key => [key, scores[key] === demoScores[key] && seeded ? null : scores[key] ?? null])),
    xp: counter('xp', 1240), sessions: counter('sessions', 12), minutes: counter('minutes', 96),
    done: Array.isArray(done) ? done.filter(id => id !== 'dragon' || !seeded || counter('sessions', 12) > 0) : [],
  };
  for (const key of learningKeys) {
    const value = Object.hasOwn(progress, key) ? progress[key] : rawStore.get(key, undefined);
    if (value !== undefined && rawStore.get(learningKey(owner, key), undefined) === undefined) {
      rawStore.set(learningKey(owner, key), value);
    }
  }
}

const judgeLearner = globalThis.ECHOLAC_CONFIG?.judgeDemo === true
  && ['127.0.0.1', 'localhost'].includes(globalThis.location?.hostname);
const judgeEntry = judgeLearner ? new URLSearchParams(location.search).get('judge') : null;
if (judgeEntry === 'start' || judgeEntry === 'tourist') {
  const tourist = judgeEntry === 'tourist';
  const demoId = tourist ? 'judge-tourist' : 'judge-learner';
  const current = rawStore.get('user', null);
  if (current?.learningId !== demoId) {
    rawStore.remove('cloud-owner');
    openLearningSession({ name: tourist ? 'Demo tourist' : 'Giám khảo EchoLạc', learningId: demoId,
      consent: { terms: true }, placeId: 'danang', placeType: 'hometown', themeId: 'danang' });
    rawStore.set('place', 'danang');
  }
  rawStore.set('connect-role', tourist ? 'tourist' : 'student');
  history.replaceState(null, '', '/' + (location.hash || (tourist ? '#discover' : '#home')));
}
const initialUser = rawStore.get('user', null);
if (initialUser) {
  const owner = rawStore.get('cloud-owner', null);
  const legacyProfile = !initialUser.learningId && initialUser.consent?.terms;
  if (initialUser.consent?.terms && !owner && !Object.hasOwn(initialUser, 'legacyCloudId')) {
    const legacyUserId = rawStore.get('sb-auth', null)?.user?.id;
    if (legacyUserId) initialUser.legacyCloudId = legacyUserId;
  }
  openLearningSession(initialUser, owner);
  if (legacyProfile) migrateLearningProgress(learningOwner);
}
const legacyProfileSnapshot = initialUser?.legacyCloudId ? rawStore.get('user', null) : null;

function loadLearningProgress() {
  const today = store.get('today', { date: studyDate(), min: 0 });
  const days = store.get('study-days', []);
  if (today.min > 0 && !days.includes(today.date)) days.push(today.date);
  return {
    errors: store.get('errors', []), scores: store.get('scores', emptyScores()),
    xp: store.get('xp', 0), sessions: store.get('sessions', 0), minutes: store.get('minutes', 0),
    done: store.get('done', []), cam: store.get('cam', {}),
    today: today.date === studyDate() ? today : { date: studyDate(), min: 0 }, 'study-days': days,
  };
}

const S = {
  lang: store.get('lang', 'vi'),
  user: initialUser,
  settings: initialUser ? store.get('settings', defaultSettings()) : defaultSettings(),
  place: initialUser ? store.get('place', 'other') : 'other',
  ...loadLearningProgress(),
  rpMode: 'journey', libCat: 'all', tutorCat: 'all', weekOff: 0, heard: new Set(), learnTab: 'discover',
};
const progressSnapshot = new Map();
function rememberProgress() {
  for (const key of progressStateKeys) progressSnapshot.set(key, JSON.stringify(S[key]));
}
rememberProgress();

function startLearningAccount(user, owner) {
  if (!owner) user.legacyCloudId = null; // A new account must never adopt a leftover browser session.
  openLearningSession(user, owner);
  Object.assign(S, { user, settings: defaultSettings(), place: 'other' });
  reloadLearningProgress();
}

function reloadLearningProgress(keepPending = false) {
  const latest = loadLearningProgress();
  const pending = {};
  if (keepPending) {
    for (const key of progressStateKeys) {
      const snapshot = progressSnapshot.get(key);
      if (JSON.stringify(S[key]) === snapshot) continue;
      pending[key] = JSON.stringify(latest[key]) === snapshot
        ? S[key] : mergeLearningProgress(key, JSON.parse(snapshot), S[key], latest[key]);
    }
  }
  Object.assign(S, latest);
  rememberProgress();
  Object.assign(S, pending);
}

const sameProgress = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const mergeProgressSet = (before, local, stored) =>
  [...new Set([...stored.filter(value => !before.includes(value) || local.includes(value)), ...local.filter(value => !before.includes(value))])];

// Apply this tab's changes to the latest record, preserving keys it never edited.
function mergeProgressRecord(before, local, stored, mergeValue = (_, old, next, recent) => next) {
  const result = { ...stored };
  for (const key of new Set([...Object.keys(before), ...Object.keys(local)])) {
    if (sameProgress(before[key], local[key])) continue;
    if (!Object.hasOwn(local, key)) delete result[key];
    else result[key] = mergeValue(key, before[key], local[key], stored[key]);
  }
  return result;
}

function mergeProgressError(before, local, stored) {
  if (!stored) return local;
  return mergeProgressRecord(before || {}, local, stored, (key, old, next, recent) => {
    if (key === 'attempts' && Array.isArray(next) && Array.isArray(recent)) {
      return [...recent, ...next.slice(old?.length || 0)];
    }
    if (key === 'attemptCount') {
      const previousCount = Math.max(old || 0, before?.attempts?.length || 0);
      const storedCount = Math.max(recent || 0, stored.attempts?.length || 0);
      return storedCount + next - previousCount;
    }
    if (key === 'days') return mergeProgressSet(old || [], next, recent || []);
    if (key === 'best' && Number.isFinite(next) && Number.isFinite(recent)) return Math.max(recent, next);
    if (key === 'status' && recent === 'mastered') return recent;
    return next;
  });
}

function mergeLearningProgress(key, before, local, stored) {
  if (['xp', 'sessions', 'minutes'].includes(key)) return Math.max(0, stored + local - before);
  if (key === 'today') {
    if (stored.date !== local.date) return local.date > stored.date ? local : stored;
    const previousMin = before.date === local.date ? before.min : 0;
    return { date: local.date, min: Math.max(0, stored.min + local.min - previousMin) };
  }
  if (key === 'done' || key === 'study-days') return mergeProgressSet(before, local, stored);
  if (key === 'errors') {
    const byId = errors => Object.fromEntries(errors.filter(e => e?.id).map(e => [e.id, e]));
    return Object.values(mergeProgressRecord(byId(before), byId(local), byId(stored),
      (_, old, next, recent) => mergeProgressError(old, next, recent)));
  }
  if (key === 'cam') return mergeProgressRecord(before, local, stored, (_, old, next, recent) =>
    mergeProgressRecord(old || {}, next, recent || {}, (field, was, now, latest) =>
      field === 'w' ? mergeProgressSet(was || [], now, latest || []) : now));
  return mergeProgressRecord(before, local, stored);
}

function saveProgressField(key, replace = false) {
  const snapshot = progressSnapshot.get(key);
  const local = S[key];
  if (!replace && JSON.stringify(local) === snapshot) return;
  const stored = store.get(key, undefined);
  const current = stored === undefined ? loadLearningProgress()[key] : stored;
  const next = replace || JSON.stringify(current) === snapshot
    ? local : mergeLearningProgress(key, JSON.parse(snapshot), local, current);
  if (store.set(key, next)) {
    S[key] = next;
    progressSnapshot.set(key, JSON.stringify(next));
  }
}

window.addEventListener('storage', event => {
  if (!learningSessionCurrent() || !event.key) return;
  const key = progressStateKeys.find(k => event.key === 'lt:' + learningKey(learningOwner, k));
  if (!key || JSON.stringify(S[key]) !== progressSnapshot.get(key)) return;
  S[key] = loadLearningProgress()[key];
  progressSnapshot.set(key, JSON.stringify(S[key]));
});
function save() {
  store.set('lang', S.lang);
  if (!S.user || !learningSessionCurrent()) return;
  for (const key of ['user', 'settings', 'place']) store.set(key, S[key]);
  // Saving preferences in a background tab must not write its old progress back.
  for (const key of progressStateKeys) saveProgressField(key);
}

function recordStudy(minutes) {
  const date = studyDate();
  if (S.today.date !== date) S.today = { date, min: 0 };
  S.today.min += minutes;
  if (!S['study-days'].includes(date)) S['study-days'].push(date);
}

const level = () => Math.floor(S.xp / 250) + 1;
function streakNow() {
  const date = studyDate(), days = new Set(S['study-days']);
  let offset = days.has(date) ? 0 : 1, streak = 0;
  while (days.has(priorStudyDate(date, offset++))) streak++;
  return streak;
}
const hasSkillScore = key => Number.isFinite(S.scores[key]);
const skillScoreText = key => hasSkillScore(key) ? S.scores[key] + '%' : '—';
const avgScore = () => CRIT.every(c => hasSkillScore(c.k)) ? Math.round(CRIT.reduce((sum, c) => sum + S.scores[c.k], 0) / CRIT.length) : null;
const cefr = v => CEFR.find(([min]) => v >= min);
const nextScen = () => scen(JOURNEY.find(id => !S.done.includes(id)) || 'hoian');
const stopState = i => {
  if (S.done.includes(JOURNEY[i])) return 'done';
  const judge = (judgeLearner && S.user?.learningId === 'judge-learner')
    || (typeof judgeLearningUnlocked === 'function' && judgeLearningUnlocked());
  return judge || i <= S.done.length + 1 ? 'open' : 'locked';
};
const isLocked = id => stopState(JOURNEY.indexOf(id)) === 'locked';
