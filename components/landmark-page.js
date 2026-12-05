'use strict';
// Landmark page shell, level picker and one-column mobile layout (spec §3). Owner: frontend agent.
// #learn/<id> renders llFrame() synchronously, then llMount() loads the catalog (data/landmark-catalog.js) and fills it.
// Only published lessons from the catalog are shown; a fixture catalog (localhost only) carries a visible draft banner.
const LL_STEP_NAMES = { read: ['Đọc', 'Read'], listen: ['Nghe', 'Listen'], speak: ['Luyện nói', 'Speak'], quiz: ['Quiz', 'Quiz'] };
const LL = { id: null, lm: null, levels: [], level: null, missing: null, lesson: null, prog: null, step: null, msg: '', state: 'loading', code: '' };
let llFrom = '', llPendingStep = null; // step asked for by the camera result (components/camera-results.js openLearnStep)

// Internal source for Back: set when #learn/ is reached from another in-app hash; empty on a direct load.
window.addEventListener('hashchange', e => {
  const to = location.hash, from = new URL(e.oldURL).hash;
  if (to.startsWith('#learn/') && !from.startsWith('#learn/')) llFrom = from;
  // Leaving the page drops the in-memory view, so coming back resumes from saved progress (spec §3), not a stale turn.
  if (!to.startsWith('#learn/')) { llFrom = ''; LL.id = null; LL.lesson = null; }
});
function llBack(ev) { if (llFrom) { ev.preventDefault(); history.back(); } }

const llFrame = () => `<section id="ll" class="ll reveal" aria-busy="true" aria-labelledby="ll-h"><h2 id="ll-h" class="ll-title">${V('Học theo cấp', 'Level lessons')}</h2><p class="muted" role="status">${V('Đang tải bài học…', 'Loading lessons…')}</p></section>`;
const llEstimate = () => (typeof avgScore === 'function' && avgScore() !== null ? cefr(avgScore())[1] : null);
const llRec = () => LL.prog || { lastStep: null, completedSteps: [], quizAnswers: {}, completedQuiz: false };

// Cursor level if still published, else the app's CEFR estimate (E-04/X-02), else the lowest published level.
function llResolveLevel(id, levels) {
  const c = readLandmarkCursor(id);
  if (c && levels.includes(c.level)) return { level: c.level, missing: null };
  const est = llEstimate();
  if (est && !levels.includes(est)) return { level: null, missing: est };
  return { level: est || levels[0] || null, missing: null };
}

async function llMount(id) {
  const box = $('#ll');
  if (!box) return;
  if (typeof stopAudio === 'function') stopAudio();
  const want = llPendingStep; llPendingStep = null;
  const keep = LL.id === id && LL.lesson; // a re-render (e.g. language switch) keeps level, step and speak turn
  if (!keep) Object.assign(LL, { id, lm: null, levels: [], level: null, missing: null, lesson: null, prog: null, step: null, msg: '', state: 'loading' });
  const r = await loadCatalog();
  if ($('#ll') !== box) return; // the user navigated away while loading
  if (!r.ok) { Object.assign(LL, { state: 'error', code: r.code }); return llPaint(); }
  const lm = getLandmark(id);
  if (!lm.ok) { LL.state = 'notfound'; return llPaint(); }
  LL.lm = lm.data; LL.levels = publishedLevels(id).data || []; LL.state = 'ready';
  if (!keep) Object.assign(LL, llResolveLevel(id, LL.levels));
  llLoadLesson(keep);
  if (want && LL.lesson) llOpenStep(want);
}
function llRetry() { llMount(LL.id || location.hash.split('/')[1]); }

window.addEventListener('echolac-landmark-catalog', () => {
  const library = $('#ll-lib');
  if (library) library.innerHTML = llLibCards();
  if (!$('#ll') || !LL.id) return;
  if (!LL.lesson) { llMount(LL.id); return; }
  const levels = publishedLevels(LL.id);
  if (levels.ok) {
    LL.levels = levels.data;
    llPaint();
  }
});

function llLoadLesson(keep) {
  const r = LL.level ? lessonFor(LL.id, LL.level) : null;
  LL.lesson = r && r.ok ? r.data : null;
  LL.prog = LL.lesson ? readProgress(LL.lesson.id, LL.lesson.revision).data : null;
  if (!keep) LL.step = LL.prog && LL.prog.lastStep; // resume shows the last step without writing anything
  if (!keep && typeof llSpeakReset === 'function') llSpeakReset();
  if (!keep && typeof llQuizReset === 'function') llQuizReset();
  llPaint();
}
// Choosing a level only changes the view; the level is written when a step opens.
function llPickLevel(level) {
  if (!LL.levels.includes(level) || level === LL.level) return;
  if (typeof stopAudio === 'function') stopAudio();
  Object.assign(LL, { level, missing: null, msg: '' });
  llLoadLesson(false);
  $('#ll-lv-' + level)?.focus();
}

async function llSave(event) {
  const lesson = LL.lesson, r = await saveLessonProgress(lesson.id, lesson.revision, event);
  if (LL.lesson !== lesson) return r; // level or page changed while saving: keep the new lesson's view
  if (r.ok) { LL.prog = r.data; LL.msg = ''; } else llSetMsg(r.code);
  return r;
}
function llSetMsg(code) {
  LL.msg = code === 'OWNER_CHANGED' ? V('Tài khoản đã đổi ở tab khác. Tải lại trang để tiếp tục.', 'The account changed in another tab. Reload to continue.')
    : V('Chưa lưu được tiến độ. Bạn vẫn học tiếp được; thử lại sau.', 'Progress could not be saved. You can keep going; try again later.');
  const m = $('#ll-msg'); if (m) m.textContent = LL.msg;
}

async function llOpenStep(step) {
  if (!LL.lesson || !LL_STEP_NAMES[step]) return;
  if (typeof stopAudio === 'function') stopAudio();
  if (step === 'speak' && typeof llSpeakReset === 'function') llSpeakReset();
  if (step === 'quiz' && typeof llQuizReset === 'function') llQuizReset();
  LL.step = step;
  llPaint();
  $('#ll-step-h')?.focus();
  await llSave({ type: 'openStep', step });
  llPaintNav();
}
async function llCompleteStep(step, next) {
  await llSave({ type: 'completeStep', step });
  if (next) llOpenStep(next); else llPaintNav();
}

function llLevelsHtml() {
  if (!LL.levels.length) return '';
  const miss = LL.missing ? `<p class="ll-note" role="status">${V(`Chưa có bài cấp ${LL.missing}. Chọn một cấp có sẵn:`, `No ${LL.missing} lesson yet. Pick an available level:`)}</p>` : '';
  return `${miss}<div class="ll-levels" role="group" aria-label="${V('Cấp độ bài', 'Lesson level')}">${LL.levels.map(lv =>
    `<button id="ll-lv-${lv}" class="chip ${lv === LL.level ? 'active' : ''}" aria-pressed="${lv === LL.level}" data-click="llPickLevel" data-arg="${lv}">${lv}</button>`).join('')}</div>`;
}
function llHeadHtml() {
  const draft = catalogIsFixture() ? `<p class="ll-draft" role="note">${V('Bản nháp local · chưa duyệt', 'Local draft · not reviewed')}</p>` : '';
  return `${draft}<h2 id="ll-h" class="ll-title">${V('Học theo cấp', 'Level lessons')} · ${esc(L(LL.lm.name))}</h2>${llLevelsHtml()}`;
}
function llNavHtml() {
  const done = llRec().completedSteps;
  return `<div class="ll-steps" role="tablist" aria-label="${V('Bốn phần bài học', 'Four lesson parts')}">${Object.keys(LL_STEP_NAMES).map((k, i) =>
    `<button role="tab" id="ll-tab-${k}" aria-controls="ll-panel" aria-selected="${LL.step === k}" class="ll-step ${LL.step === k ? 'on' : ''}" data-click="llOpenStep" data-arg="${k}"><span class="n">${done.includes(k) ? '✓' : i + 1}</span>${V(...LL_STEP_NAMES[k])}</button>`).join('')}</div>`;
}
function llOverviewHtml() {
  const l = LL.lesson, rec = llRec(), cur = readLandmarkCursor(LL.id);
  const fresh = cur && cur.lessonId === l.id && cur.revision !== l.revision ? `<p class="ll-note">${V('Bài đã có bản mới. Kết quả cũ được giữ; bạn bắt đầu lượt mới.', 'This lesson has a new version. Earlier results are kept; you start a fresh round.')}</p>` : '';
  return `<h3 id="ll-step-h" tabindex="-1">${esc(L(l.title))}</h3>${fresh}<p>${esc(L(l.canDo))}</p>
    <p class="tiny muted">${V('Thứ tự gợi ý: Đọc → Nghe → Luyện nói → Quiz. Bạn có thể mở thẳng phần nào cũng được.', 'Suggested order: Read → Listen → Speak → Quiz. You can open any part directly.')}</p>
    <button class="btn mt-16" data-click="llOpenStep" data-arg="${rec.lastStep || 'read'}">${rec.lastStep ? V('Học tiếp', 'Continue') : V('Bắt đầu', 'Start')}</button>`;
}
function llVocabHtml() {
  return `<h4>${V('Từ vựng', 'Vocabulary')}</h4><ul class="ll-vocab">${LL.lesson.vocabulary.map(w => `<li><b lang="en">${esc(w.termEn)}</b> <span class="faint">${esc(w.ipa)}</span><br><span>${esc(w.meaningVi)}</span></li>`).join('')}</ul>`;
}
const llAsideBodyHtml = () => (LL.step === 'speak' && typeof llSpeakAsideHtml === 'function' ? llSpeakAsideHtml() : `<h4>${V('Mục tiêu', 'Goal')}</h4><p>${esc(L(LL.lesson.canDo))}</p>${llVocabHtml()}`);
function llAsideHtml() {
  return `<button class="btn white sm ll-aside-toggle" aria-expanded="false" aria-controls="ll-aside-body" data-click="llToggleAside">${V('Tư liệu & gợi ý', 'Material & hints')}</button><div id="ll-aside-body" class="ll-aside-body">${llAsideBodyHtml()}</div>`;
}
function llToggleAside(_ev, btn) {
  const open = btn.getAttribute('aria-expanded') !== 'true';
  btn.setAttribute('aria-expanded', open);
  $('#ll-aside').classList.toggle('show', open);
}
const LL_PANELS = { read: () => llReadHtml(LL.lesson), listen: () => llListenHtml(LL.lesson), speak: () => llSpeakHtml(LL.lesson), quiz: () => llQuizHtml(LL.lesson) };
function llPanelHtml() { return LL.step ? LL_PANELS[LL.step]() : llOverviewHtml(); }

function llStatusHtml() {
  if (LL.state === 'notfound') return `<h2 id="ll-h" class="ll-title">${V('Không tìm thấy địa danh', 'Landmark not found')}</h2><p>${V('Địa danh này không có hoặc đã bị gỡ.', 'This landmark does not exist or was removed.')}</p><a class="btn white mt-16" href="#explore">${V('Về thư viện', 'Back to library')}</a>`;
  if (LL.state === 'error') return `<h2 id="ll-h" class="ll-title">${V('Học theo cấp', 'Level lessons')}</h2><p role="alert">${V('Không tải được danh mục bài học.', 'Could not load the lesson catalog.')}</p><div class="row mt-16 ll-row"><button class="btn sm" data-click="llRetry">${V('Thử lại', 'Retry')}</button><a class="btn white sm" href="#explore">${V('Về thư viện', 'Back to library')}</a></div>`;
  if (!LL.levels.length) return `${llHeadHtml()}<p class="ll-none"><b>${V('Chưa có bài', 'No lesson yet')}</b> · ${V('Bài theo cấp chưa được phát hành. Bạn vẫn dùng được bài học tại chỗ bên dưới.', 'Level lessons are not published yet. The on-the-spot lesson below still works.')}</p>`;
  if (!LL.lesson) return `${llHeadHtml()}<p class="muted">${V('Chọn một cấp để bắt đầu.', 'Pick a level to start.')}</p>`;
  return null;
}
function llPaint() {
  const box = $('#ll');
  if (!box) return;
  box.removeAttribute('aria-busy');
  const status = llStatusHtml();
  box.innerHTML = status || `${llHeadHtml()}<div class="ll-body">
    <nav id="ll-nav" aria-label="${V('Điều hướng bài', 'Lesson navigation')}">${llNavHtml()}</nav>
    <section class="ll-main card" id="ll-panel" role="tabpanel" ${LL.step ? `aria-labelledby="ll-tab-${LL.step}"` : ''}>${llPanelHtml()}<p id="ll-msg" class="ll-msg" aria-live="polite">${esc(LL.msg)}</p></section>
    <aside class="ll-aside card" id="ll-aside" aria-label="${V('Tư liệu', 'Material')}">${llAsideHtml()}</aside></div>`;
  if (LL.step === 'speak' && typeof llSpeakMounted === 'function') llSpeakMounted();
}
function llPaintNav() { const n = $('#ll-nav .ll-steps'); if (n) n.outerHTML = llNavHtml(); }
function llPaintAside() { const a = $('#ll-aside-body'); if (a) a.innerHTML = llAsideBodyHtml(); }
