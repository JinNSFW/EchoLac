'use strict';
// Grammar practice by topic and level in Luyện tập (feature 2, docs/feature-prompt-sources.md). Owner: UI agent B.
// Content: data/learning-content.js (CEFR-J topics, Tatoeba sentences). Progress: store 'grammar-progress' {[id]:{best,mastered,at}}.
const GP_LEVELS = ['A1', 'A2', 'B1', 'B2'];
const GP_PASS = 0.8;
const GP = { level: 'A1', topicId: null, view: 'loading', index: null, topic: null, code: null, answers: {}, order: {} };

const gpLoadingHtml = () => `<h2 id="gp-h" tabindex="-1">${V('Ngữ pháp theo chủ đề', 'Grammar by topic')}</h2><p class="small muted mt-8" role="status">${V('Đang tải chủ đề…', 'Loading topics…')}</p>`;
const grammarCardHtml = () => `<section class="card mt-24 gp" id="grammar-practice" aria-labelledby="gp-h"><div id="gp-body">${gpLoadingHtml()}</div></section>`;

function gpProgress() {
  const p = store.get('grammar-progress', {});
  return p && typeof p === 'object' && !Array.isArray(p) ? p : {};
}

function gpUnavailable() {
  const why = { UNAVAILABLE: V('Không tải được dữ liệu. Kiểm tra mạng rồi thử lại.', 'Could not load the content. Check your connection and try again.'),
    INVALID_DATA: V('Dữ liệu chủ đề bị lỗi nên chưa thể dùng.', 'The topic data is damaged, so it cannot be used yet.'),
    NOT_FOUND: V('Không tìm thấy chủ đề này.', 'This topic was not found.') }[GP.code] || V('Có lỗi khi mở chủ đề.', 'Something went wrong opening this topic.');
  return `<p class="mt-8"><span class="tag amber">${V('Chưa mở', 'Not available')}</span></p>
    <p class="small mt-8" role="alert">${why}</p>
    <button type="button" class="btn white sm mt-16" id="gp-retry" data-click="gpRetry">${icon('refresh', 'sm')} ${V('Thử lại', 'Try again')}</button>`;
}

function gpIndexHtml() {
  const done = gpProgress(), topics = (GP.index || []).filter(t => t.level === GP.level);
  return `<h2 id="gp-h" tabindex="-1">${V('Ngữ pháp theo chủ đề', 'Grammar by topic')}</h2>
    <p class="small muted mt-8">${V('Chọn trình độ, rồi chọn một chủ đề. Đúng từ 80% là đã nắm.', 'Pick a level, then a topic. 80% correct marks it learned.')}</p>
    <div class="seg four mt-16" role="group" aria-label="${V('Trình độ', 'Level')}">${GP_LEVELS.map(l =>
      `<button type="button" id="gp-level-${l}" class="${l === GP.level ? 'on' : ''}" aria-pressed="${l === GP.level}" data-click="gpLevel" data-arg="${l}">${l}</button>`).join('')}</div>
    ${GP.view === 'error' ? gpUnavailable() : topics.length ? `<ul class="dq-groups mt-16">${topics.map(t => `<li>
      <button type="button" class="dq-choice" id="gp-topic-${esc(t.id)}" data-click="gpOpen" data-arg="${esc(t.id)}">
        <b>${esc(L(t.title))}</b>${done[t.id]?.mastered ? `<span class="tag green">${V('Đã nắm', 'Learned')}</span>` : done[t.id] ? `<span class="small muted">${esc(done[t.id].best)}%</span>` : ''}
      </button></li>`).join('')}</ul>`
      : `<p class="small muted mt-16" role="status">${V('Chưa có chủ đề cho trình độ này.', 'No topics for this level yet.')}</p>`}`;
}

const gpCredit = (id, author) => `<a class="gp-credit" href="${esc(tatoebaUrl(id))}" target="_blank" rel="noopener noreferrer">Tatoeba #${esc(id)} · ${esc(author)}</a>`;
const gpSentence = x => x.type === 'gap' ? x.prompt.replace('___', x.answer) : x.answer;

function gpExerciseHtml(x, i) {
  const a = GP.answers[x.id], n = i + 1;
  let body;
  if (x.type === 'gap') {
    const [before, after] = x.prompt.split('___');
    body = `<p class="gp-prompt" lang="en">${esc(before)}<span class="gp-blank">${a ? esc(a.given) : '___'}</span>${esc(after)}</p>
      <div class="dq-chips mt-8">${x.choices.map(c => `<button type="button" class="chip" lang="en" data-click="gpGap" data-args="${esc(JSON.stringify([x.id, c]))}"${a ? ' disabled' : ''}>${esc(c)}</button>`).join('')}</div>`;
  } else {
    const picked = GP.order[x.id] || [], full = picked.length === x.tokens.length;
    body = `<p class="gp-built" id="gp-built-${esc(x.id)}" lang="en" aria-live="polite">${picked.length ? esc(picked.map(k => x.tokens[k]).join(' ')) : `<span class="muted">${V('Chạm các từ theo đúng thứ tự', 'Tap the words in order')}</span>`}</p>
      ${a ? '' : `<div class="dq-chips mt-8">${x.tokens.map((t, k) => picked.includes(k) ? '' : `<button type="button" class="chip" lang="en" data-click="gpToken" data-args="${esc(JSON.stringify([x.id, k]))}">${esc(t)}</button>`).join('')}</div>
      <div class="row mt-8 gp-actions"><button type="button" class="btn white sm" id="gp-undo-${esc(x.id)}" data-click="gpUndo" data-arg="${esc(x.id)}"${picked.length ? '' : ' disabled'}>${V('Hoàn tác', 'Undo')}</button>
        <button type="button" class="btn soft sm" id="gp-check-${esc(x.id)}" data-click="gpCheck" data-arg="${esc(x.id)}"${full ? '' : ' disabled'}>${V('Kiểm tra', 'Check')}</button></div>`}`;
  }
  const fb = a ? `<div class="dq-feedback mt-8 gp-fb ${a.ok ? 'ok' : 'bad'}" role="status"><b>${a.ok ? V('Đúng rồi!', 'Correct!') : V('Chưa đúng.', 'Not quite.')}</b>
      ${a.ok ? '' : `<p lang="en">${esc(gpSentence(x))}</p><p class="tiny muted">${V('Đã thêm vào Gia sư để ôn lại.', 'Added to Tutor for review.')}</p>`}</div>` : '';
  return `<fieldset class="gp-ex mt-16" id="gp-ex-${esc(x.id)}"><legend>${V('Câu', 'Item')} ${n} · ${x.type === 'gap' ? V('Chọn từ đúng', 'Choose the word') : V('Sắp xếp câu', 'Put the words in order')}</legend>
    ${body}${fb}<p class="mt-8">${gpCredit(x.tatoebaId, x.author)}</p></fieldset>`;
}

function gpResultHtml(t) {
  const xs = t.exercises, answered = xs.filter(x => GP.answers[x.id]);
  if (answered.length < xs.length) return '';
  const right = answered.filter(x => GP.answers[x.id].ok).length, pass = right / xs.length >= GP_PASS;
  return `<div class="dq-feedback mt-24" id="gp-result" role="status"><b>${V(`Đúng ${right}/${xs.length} câu`, `${right} of ${xs.length} correct`)}</b>
    <p>${pass ? `<span class="tag green">${V('Đã nắm', 'Learned')}</span>` : V('Cần đúng từ 80% để đánh dấu đã nắm. Thử lại nhé.', 'Get 80% or more to mark it learned. Try again.')}</p></div>
    <button type="button" class="btn mt-16" id="gp-again" data-click="gpOpen" data-arg="${esc(t.id)}">${V('Làm lại chủ đề', 'Redo this topic')}</button>`;
}

function gpTopicHtml() {
  const t = GP.topic, back = `<button type="button" class="link gp-back" id="gp-back" data-click="gpBack">${icon('left', 'sm')} ${V('Chủ đề', 'Topics')} ${esc(GP.level)}</button>`;
  if (GP.view === 'topic-loading') return `${back}<p class="small muted mt-8" role="status">${V('Đang mở chủ đề…', 'Opening topic…')}</p>`;
  if (GP.view === 'topic-error') return `${back}<h2 id="gp-h" tabindex="-1" class="mt-8">${V('Ngữ pháp theo chủ đề', 'Grammar by topic')}</h2>${gpUnavailable()}`;
  const mastered = gpProgress()[t.id]?.mastered;
  return `${back}
    <h2 id="gp-h" tabindex="-1" class="mt-8">${esc(L(t.title))}</h2>
    ${mastered ? `<p class="mt-8"><span class="tag green">${V('Đã nắm', 'Learned')}</span></p>` : ''}
    <div class="gp-rule mt-8" id="gp-rule">${String(L(t.rule)).split('\n').slice(0, 3).map(l => `<p>${esc(l)}</p>`).join('')}</div>
    <h3 class="mt-24">${V('Ví dụ', 'Examples')}</h3>
    <ol class="gp-examples" id="gp-examples">${t.examples.map((e, i) => `<li>
      <div class="row gp-ex-row"><p class="grow" lang="en"><b>${esc(e.en)}</b></p>
        <button type="button" class="icon-btn" id="gp-listen-${i}" data-click="gpListen" data-arg="${i}" aria-label="${V('Nghe câu', 'Listen to')} ${i + 1}">${icon('volume', 'sm')}</button></div>
      <p class="small" lang="vi">${esc(e.vi)}</p>
      <p>${gpCredit(e.tatoebaId, e.author)}</p></li>`).join('')}</ol>
    <h3 class="mt-24">${V('Bài tập', 'Exercises')}</h3>
    ${t.exercises.map(gpExerciseHtml).join('')}
    ${gpResultHtml(t)}`;
}

function gpRender(focus) {
  const body = $('#gp-body');
  if (!body) return;
  body.innerHTML = GP.view === 'loading' ? gpLoadingHtml()
    : GP.topicId ? gpTopicHtml() : gpIndexHtml();
  if (focus) (typeof focus === 'string' ? $(focus) : $('#gp-h'))?.focus();
}

async function mountGrammarPractice() {
  GP.view = 'loading'; GP.topicId = null;
  gpRender();
  const res = await loadGrammarIndex();
  GP.index = res.ok ? res.data : null; GP.code = res.ok ? null : res.code; GP.view = res.ok ? 'index' : 'error';
  if (res.ok && !res.data.some(t => t.level === GP.level)) GP.level = res.data[0].level;
  gpRender();
}

function gpRetry() { return GP.topicId ? gpOpen(GP.topicId) : mountGrammarPractice(); }
function gpLevel(level) { if (GP_LEVELS.includes(level)) { GP.level = level; gpRender('#gp-level-' + level); } }
function gpBack() { GP.topicId = null; GP.topic = null; GP.view = GP.index ? 'index' : 'error'; gpRender(true); }

async function gpOpen(id) {
  GP.topicId = id; GP.view = 'topic-loading'; GP.answers = {}; GP.order = {};
  gpRender();
  const res = await loadGrammarTopic(id);
  if (GP.topicId !== id) return;
  GP.topic = res.ok ? res.data : null; GP.code = res.ok ? null : res.code; GP.view = res.ok ? 'topic' : 'topic-error';
  gpRender(true);
}

function gpListen(i) { const e = GP.topic?.examples[+i]; if (e) speak(e.en); }

const gpFind = id => GP.topic?.exercises.find(x => x.id === id);

function gpGap(id, choice) {
  const x = gpFind(id);
  if (!x || GP.answers[id]) return;
  gpAnswer(x, choice, x.prompt.replace('___', choice));
}

function gpToken(id, k) {
  const x = gpFind(id), picked = GP.order[id] || [];
  if (!x || GP.answers[id] || picked.includes(k) || !x.tokens[k]) return;
  GP.order[id] = [...picked, k];
  gpRender(GP.order[id].length === x.tokens.length ? '#gp-check-' + id : null);
}

function gpUndo(id) {
  if (GP.answers[id] || !GP.order[id]?.length) return;
  GP.order[id] = GP.order[id].slice(0, -1);
  gpRender('#gp-undo-' + id);
}

function gpCheck(id) {
  const x = gpFind(id), picked = GP.order[id] || [];
  if (!x || GP.answers[id] || picked.length !== x.tokens.length) return;
  const built = picked.map(k => x.tokens[k]).join(' ');
  gpAnswer(x, built, built);
}

function gpAnswer(x, given, sentence) {
  const ok = given === x.answer;
  GP.answers[x.id] = { given, ok };
  if (!ok) gpRecordError(x, sentence);
  const t = GP.topic, all = t.exercises.every(e => GP.answers[e.id]);
  if (all) gpSaveScore(t);
  gpRender(all ? '#gp-result' : '#gp-ex-' + x.id);
}

// Same shape as recordGrammarErrors (lib/grammar-check.js): only the exercise sentence is kept, so it shows in Gia sư.
function gpRecordError(x, wrong) {
  if (!learningSessionCurrent()) return;
  const id = 'grammar-gp-' + x.id, fixed = gpSentence(x);
  if (S.errors.some(e => e.id === id)) return;
  S.errors.push({ id, cat: 'grammar', grammarCat: 'other', word: fixed.slice(0, 120), wrong: String(wrong).slice(0, 400),
    tip: { vi: `${L(GP.topic.title)}: “${fixed.slice(0, 120)}”.`, en: `${GP.topic.title.en}: “${fixed.slice(0, 120)}”.` },
    status: 'open', at: Date.now(), best: null, attempts: [], days: [] });
  saveProgressField('errors');
}

function gpSaveScore(t) {
  const pct = Math.round(100 * t.exercises.filter(x => GP.answers[x.id].ok).length / t.exercises.length);
  const all = gpProgress(), prev = all[t.id] || {};
  store.set('grammar-progress', { ...all, [t.id]: { best: Math.max(prev.best || 0, pct), mastered: !!prev.mastered || pct >= GP_PASS * 100, at: Date.now() } });
}
