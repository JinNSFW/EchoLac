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
    const card = { ...schedulePronReview(current.cards[key], grade, session.day), reviewedAt: new Date().toISOString() };
    if (!store.set(PRON_REVIEW_KEY, { version: 1, cards: { ...current.cards, [key]: card } })) return 'failed';
    queuePronReviewCards({ [key]: card });
    return 'saved';
  };
  // Serialize storage read/modify/write across tabs on browsers with Web Locks.
  try {
    return await (navigator.locks?.request ? navigator.locks.request('echolac-pron-review:' + session.owner, update) : update());
  } catch {
    return 'failed';
  }
}

// Cloud mapping: srs_cards.item_id = card key, fsrs_state = SM-2 card (+ reviewedAt), due = dueDay at 00:00 Vietnam.
// updated_at is server-set, so conflicts use reviewedAt: the latest review wins (local wins ties).
const PRON_CARD_KEY = /^word:[\p{L}\p{M}'’ -]{1,100}$/u;
const PRON_DAY = /^\d{4}-\d{2}-\d{2}$/;
const pronDayMs = day => PRON_DAY.test(day) ? Date.parse(day + 'T00:00:00+07:00') : NaN;
const pronReviewedMs = card => Date.parse(card?.reviewedAt) || pronDayMs(card?.lastDay) || 0;

function pronCardFromRemote(row) {
  const s = row?.fsrs_state;
  if (typeof row?.item_id !== 'string' || !PRON_CARD_KEY.test(row.item_id) || !s || typeof s !== 'object') return null;
  const { repetitions: r, ease, interval, lastDay, dueDay, reviewedAt } = s;
  if (!Number.isInteger(r) || r < 0 || r > 1000 || !Number.isFinite(ease) || ease < 1.3 || ease > 10
    || !Number.isInteger(interval) || interval < 1 || interval > 3650
    || !Number.isFinite(pronDayMs(lastDay)) || !Number.isFinite(pronDayMs(dueDay))) return null;
  const at = Date.parse(reviewedAt);
  // A far-future stamp would otherwise win every later conflict.
  if (!Number.isFinite(at) || at > Date.now() + 864e5) return null;
  return { repetitions: r, ease, interval, lastDay, dueDay, reviewedAt: new Date(at).toISOString() };
}

function mergePronReviewCards(local, remoteRows) {
  const cards = { ...local }, push = new Set(Object.keys(local || {}));
  let changed = false;
  for (const row of Array.isArray(remoteRows) ? remoteRows : []) {
    const remote = pronCardFromRemote(row);
    if (!remote) continue;
    const key = row.item_id;
    if (!cards[key] || pronReviewedMs(remote) > pronReviewedMs(cards[key])) { cards[key] = remote; changed = true; push.delete(key); }
    else if (pronReviewedMs(remote) === pronReviewedMs(cards[key])) push.delete(key);
  }
  return { cards, changed, push: [...push] };
}

function queuePronReviewCards(cards) {
  if (typeof queueUpsert !== 'function') return;
  let queuedAny = false;
  for (const [key, c] of Object.entries(cards)) {
    queuedAny = queueUpsert('srs_cards', { item_id: key, fsrs_state: { ...c, reviewedAt: c.reviewedAt || new Date(pronReviewedMs(c)).toISOString() },
      due: new Date(pronDayMs(c.dueDay)).toISOString() }) || queuedAny;
  }
  if (queuedAny) flushSync();
}

async function pullPronReview(rows) {
  const run = () => {
    const saved = store.get(PRON_REVIEW_KEY, null);
    const local = saved?.version === 1 && saved.cards && typeof saved.cards === 'object' ? saved.cards : {};
    const merged = mergePronReviewCards(local, rows);
    if (merged.changed && !store.set(PRON_REVIEW_KEY, { version: 1, cards: merged.cards })) return;
    queuePronReviewCards(Object.fromEntries(merged.push.map(k => [k, merged.cards[k]])));
    if (merged.changed && typeof refreshPronReviewHome === 'function') refreshPronReviewHome();
  };
  try { await (navigator.locks?.request ? navigator.locks.request('echolac-pron-review:' + learningOwner, run) : run()); } catch { /* best effort */ }
}
