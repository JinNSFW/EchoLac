'use strict';
// T-06. SM-2 intervals for self-rated review of the account's pronunciation words.
const PRON_REVIEW_KEY = 'pron-review';
const PRON_REVIEW_DAILY_LIMIT = 5;
const PRON_REVIEW_GRADES = [2, 3, 5];

function schedulePronReview(previous, grade, day) {
  const repetitions = grade < 3 ? 0 : (previous?.repetitions || 0) + 1;
  const previousEase = previous?.ease ?? 2.5;
  const difficulty = 5 - grade;
  const ease = Math.max(1.3, previousEase + .1 - difficulty * (.08 + difficulty * .02));
  const interval = repetitions < 2 ? 1 : repetitions === 2 ? 6 : Math.ceil(previous.interval * previousEase);
  return { repetitions, ease, interval, lastDay: day, dueDay: priorStudyDate(day, -interval) };
}

function pronReviewWords(errors) {
  const words = new Map();
  for (const error of errors) {
    if (!error || typeof error.id !== 'string' || !Object.hasOwn(ERR_CAT, error.cat) || error.cat === 'grammar'
      || typeof error.word !== 'string' || !/^\p{L}[\p{L}\p{M}'’-]*$/u.test(error.word.trim())) continue;
    // Older roleplay used canned scores for w-* items. A later real attempt can make the word eligible.
    if (error.id.startsWith('w-') && error.observedPronunciation !== true) continue;
    if (!(error.attemptCount > 0 || Array.isArray(error.attempts) && error.attempts.some(Number.isFinite))) continue;
    const word = error.word.trim(), key = 'word:' + word.normalize('NFKC').toLowerCase();
    const at = Math.max(Number(error.at) || 0, Date.parse(error.updatedAt) || 0);
    const saved = words.get(key);
    if (!saved || at > saved.at) words.set(key, { key, word, itemId: error.itemId, tip: error.tip, at });
  }
  return [...words.values()];
}

function pronReviewSummary(day = studyDate()) {
  const errors = store.get('errors', []);
  const saved = store.get(PRON_REVIEW_KEY, null);
  const cards = saved?.version === 1 && saved.cards && typeof saved.cards === 'object' ? saved.cards : {};
  const words = pronReviewWords(Array.isArray(errors) ? errors : []);
  const completed = Object.values(cards).filter(card => card?.lastDay === day).length;
  const dueDay = word => cards[word.key]?.dueDay || day;
  const due = words.filter(word => dueDay(word) <= day)
    .sort((a, b) => dueDay(a).localeCompare(dueDay(b)) || a.at - b.at)
    .slice(0, Math.max(0, PRON_REVIEW_DAILY_LIMIT - completed));
  return { cards, due, dueCount: due.length, completed, savedCount: words.length };
}

async function savePronReview(session, key, grade) {
  if (!PRON_REVIEW_GRADES.includes(grade) || !session.owner) return 'stale';
  const update = () => {
    if (!learningSessionCurrent() || learningId !== session.id || learningOwner !== session.owner || studyDate() !== session.day) return 'stale';
    const current = pronReviewSummary(session.day);
    if (!current.due.some(word => word.key === key)) return 'stale';
    const cards = { ...current.cards, [key]: schedulePronReview(current.cards[key], grade, session.day) };
    return store.set(PRON_REVIEW_KEY, { version: 1, cards }) ? 'saved' : 'failed';
  };
  // Serialize storage read/modify/write across tabs on browsers with Web Locks.
  try {
    return await (navigator.locks?.request ? navigator.locks.request('echolac-pron-review:' + session.owner, update) : update());
  } catch {
    return 'failed';
  }
}
