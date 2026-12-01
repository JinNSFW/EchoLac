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

test('srs_cards merge: learner-added word keeps its payload (feature 3), bad payload is rejected', () => {
  const app = runtime();
  const out = JSON.parse(app.run(`JSON.stringify((() => {
    const at = '2026-01-01T01:00:00.000Z', base = { repetitions: 0, ease: 2.5, interval: 1, lastDay: '2026-01-01', dueDay: '2026-01-01', reviewedAt: at };
    const user = { term: 'Lantern', meaning: 'noun: a lamp', ipa: '/x/', addedAt: 1, ngsl: 'NGSL 1–500', ex: { id: 5, en: 'A lantern.', vi: 'Đèn.', author: 'CK' } };
    const m = mergePronReviewCards({}, [
      { item_id: 'word:lantern', fsrs_state: { ...base, fresh: true, source: 'user', user } },
      { item_id: 'word:other', fsrs_state: { ...base, user } },
      { item_id: 'word:bad', fsrs_state: { ...base, user: { ...user, term: 'bad', ngsl: 'A1' } } }]);
    return { keys: Object.keys(m.cards).sort(), card: m.cards['word:lantern'] };
  })())`));
  assert.deepEqual(out.keys, ['word:lantern']);
  assert.equal(out.card.user.term, 'Lantern');
  assert.equal(out.card.user.ex.author, 'CK');
  assert.equal(out.card.fresh, true);
  assert.equal(out.card.source, undefined);
});

test('srs_cards merge: word payload and review schedule merge on separate clocks, both directions', () => {
  const app = runtime();
  const out = JSON.parse(app.run(`JSON.stringify((() => {
    const t1 = '2026-01-01T01:00:00.000Z', t2 = '2026-01-01T02:00:00.000Z';
    const sched = (at, reps) => ({ repetitions: reps, ease: 2.5, interval: 1, lastDay: '2026-01-01', dueDay: '2026-01-02', reviewedAt: at });
    const user = (meaning, updatedAt, extra = {}) => ({ term: 'lamp', meaning, ipa: '', addedAt: 1, updatedAt, ngsl: null,
      ex: { id: 5, en: 'A lamp.', vi: 'Đèn.', author: 'CK', viId: 9, viAuthor: 'Lan' }, ...extra });
    // A: local edited the meaning later (payload newer), remote reviewed later (schedule newer).
    const a = mergePronReviewCards({ 'word:lamp': { ...sched(t1, 1), user: user('edited', 200) } },
      [{ item_id: 'word:lamp', fsrs_state: { ...sched(t2, 2), user: user('old', 100) } }]);
    // B: remote deleted the word later, local reviewed later; the delete must survive and the newer review must stay.
    const b = mergePronReviewCards({ 'word:lamp': { ...sched(t2, 3), user: user('x', 100) } },
      [{ item_id: 'word:lamp', fsrs_state: { ...sched(t1, 1), user: user('x', 300, { deleted: true }) } }]);
    return { a: a.cards['word:lamp'], aPush: a.push, b: b.cards['word:lamp'], bPush: b.push };
  })())`));
  assert.equal(out.a.user.meaning, 'edited');           // payload edit not lost to a newer remote review
  assert.equal(out.a.repetitions, 2);                   // newer remote review not rolled back
  assert.deepEqual(out.aPush, ['word:lamp']);           // local payload is newer, so it is pushed back
  assert.equal(out.b.user.deleted, true);               // remote delete wins over an older payload
  assert.equal(out.b.repetitions, 3);                   // local newer review kept
  assert.deepEqual(out.bPush, ['word:lamp']);
  assert.equal(out.a.user.ex.viId, 9);                  // Vietnamese sentence attribution survives sync
  assert.equal(out.a.user.ex.viAuthor, 'Lan');
});
