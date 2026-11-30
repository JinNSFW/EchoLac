const { test } = require('node:test');
const assert = require('node:assert/strict');
const { runtime } = require('./helpers/runtime.cjs');

const savedWord = (word, index = 1) => ({
  id: 'pron-U01-w0' + index, itemId: 'U01-w0' + index, word, cat: 'final_consonant',
  attempts: [65], status: 'open', at: index,
});
const reviewSession = '({ id: learningId, owner: learningOwner, day: studyDate() })';

test('daily review uses distinct, genuinely attempted words from the learner queue', () => {
  const app = runtime(undefined, { errors: [
    savedWord('Cat'), savedWord('cat', 2), { ...savedWord('ship', 3), status: 'mastered' },
    { ...savedWord('sea', 4), id: 'w-sea' }, { ...savedWord('bus', 5), attempts: [] },
    { ...savedWord('It has two lanes', 6), cat: 'grammar' },
    { ...savedWord('walk here', 7) },
  ] });
  assert.equal(app.run('pronReviewSummary().due.map(item => item.word).join()'), 'cat,ship');
  assert.match(app.run('pronReviewHomeHtml()'), /2 từ đến lượt ôn hôm nay/);
  assert.match(app.run("S.lang = 'en'; pronReviewNoticeHtml()"), /2 words to review today/);
  app.run("recordPronunciation(75, S.errors.find(e => e.id === 'w-sea'))");
  assert.equal(app.run('pronReviewSummary().dueCount'), 3);
});

test('SM-2 spaces recalled words on Vietnam study dates and resets difficult words', () => {
  const app = runtime();
  const actual = app.run(`JSON.stringify((() => {
    const first = schedulePronReview(undefined, 5, '2026-12-30');
    const second = schedulePronReview(first, 3, first.dueDay);
    const third = schedulePronReview(second, 5, second.dueDay);
    const restart = schedulePronReview(third, 2, third.dueDay);
    return [first.dueDay, second.dueDay, third.interval, restart.repetitions, restart.interval];
  })())`);
  assert.deepEqual(JSON.parse(actual), ['2026-12-31', '2027-01-06', 15, 0, 1]);
});

test('a five-word offline session respects the daily cap and survives reopening', async () => {
  const app = runtime(undefined, { errors: ['cat', 'sit', 'cap', 'get', 'cup', 'bat'].map((word, i) => savedWord(word, i)) });
  app.run('navigator.onLine = false');
  const result = await app.run(`(async () => {
    const session = ${reviewSession};
    const due = pronReviewSummary().due;
    for (const item of due) await savePronReview(session, item.key, 5);
    return savePronReview(session, 'word:bat', 5);
  })()`);
  assert.equal(result, 'stale');
  const reopened = runtime(undefined, {}, app.storage);
  assert.equal(reopened.run('pronReviewSummary().completed'), 5);
  assert.equal(reopened.run('pronReviewSummary().dueCount'), 0);
  assert.equal(reopened.run("pronReviewSummary(priorStudyDate(studyDate(), -1)).dueCount"), 5);
  assert.equal(reopened.run('pronReviewNoticeHtml()'), '');
});

test('two open tabs merge reviews and ignore a repeat for the same word', async () => {
  const first = runtime(undefined, { errors: ['cat', 'sit', 'cap'].map((word, i) => savedWord(word, i)) });
  const second = runtime(undefined, {}, first.storage);
  const pending = [];
  for (const tab of [first, second]) {
    tab.run('navigator.locks = { request: (...args) => window.requestTestLock(...args) }');
    tab.run('window.requestTestLock = () => {}');
    const bridge = tab.run('window');
    bridge.requestTestLock = (name, run) => new Promise(resolve => pending.push({ name, run, resolve }));
  }
  const a = first.run(`savePronReview(${reviewSession}, 'word:cat', 5)`);
  const b = second.run(`savePronReview(${reviewSession}, 'word:cat', 2)`);
  const c = second.run(`savePronReview(${reviewSession}, 'word:sit', 3)`);
  assert.equal(new Set(pending.map(entry => entry.name)).size, 1);
  for (const { run, resolve } of pending) resolve(run());
  assert.deepEqual(await Promise.all([a, b, c]), ['saved', 'stale', 'saved']);
  assert.equal(first.run('pronReviewSummary().completed'), 2);
  assert.equal(first.run("pronReviewSummary().cards['word:cat'].repetitions"), 1);
  assert.equal(second.run('pronReviewSummary().due[0].word'), 'cap');
});

test('reviews are account-scoped and clearing learning progress removes the schedule', async () => {
  const app = runtime(undefined, { errors: [savedWord('cat')] });
  assert.equal(await app.run(`savePronReview(${reviewSession}, 'word:cat', 5)`), 'saved');
  assert.ok([...app.storage.keys()].some(key => /^lt:learning:.*:pron-review$/.test(key)));
  app.run('clearLearningProgress()');
  assert.equal(app.run('pronReviewSummary().completed'), 0);
  assert.equal(app.run('pronReviewSummary().savedCount'), 0);
  assert.equal([...app.storage.keys()].some(key => key.endsWith(':pron-review')), false);
  app.run(`const oldSession = ${reviewSession}; startLearningAccount({ name: 'Second learner' });`);
  assert.equal(await app.run("savePronReview(oldSession, 'word:cat', 5)"), 'stale');
  assert.match(app.run('pronReviewHomeHtml()'), /Mở Gia sư/);
});

test('srs_cards merge: latest review wins, bad remote rows are rejected', () => {
  const app = runtime();
  const out = JSON.parse(app.run(`JSON.stringify((() => {
    const card = (at, day = '2026-01-01') => ({ repetitions: 1, ease: 2.5, interval: 1, lastDay: day, dueDay: '2026-01-02', reviewedAt: at });
    const row = (key, at, over = {}) => ({ item_id: key, fsrs_state: { ...card(at), ...over } });
    const t1 = '2026-01-01T01:00:00.000Z', t2 = '2026-01-01T02:00:00.000Z';
    const local = { 'word:tie': card(t1), 'word:old': card(t2), 'word:new': card(t1), 'word:only': card(t1) };
    const m = mergePronReviewCards(local, [row('word:tie', t1), row('word:old', t1), row('word:new', t2),
      row('word:remote', t1), row('word:bad', t1, { ease: 99 }), row('word:bad2', t1, { dueDay: 'x' }),
      row('word:future', '2999-01-01T00:00:00Z'), { item_id: 'x', fsrs_state: null }, null]);
    return { keys: Object.keys(m.cards).sort(), newAt: m.cards['word:new'].reviewedAt, oldAt: m.cards['word:old'].reviewedAt,
      push: m.push.sort(), changed: m.changed };
  })())`));
  assert.deepEqual(out.keys, ['word:new', 'word:old', 'word:only', 'word:remote', 'word:tie']);
  assert.equal(out.newAt, '2026-01-01T02:00:00.000Z');
  assert.equal(out.oldAt, '2026-01-01T02:00:00.000Z');
  assert.deepEqual(out.push, ['word:old', 'word:only']);
  assert.equal(out.changed, true);
});
