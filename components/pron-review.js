'use strict';
// Daily pronunciation review uses the existing Home card and bottom sheet (T-06).
let pronReviewSession;
const pronReviewTitle = () => V('Ôn phát âm 5 phút', '5-minute pronunciation review');

function pronReviewStatus({ dueCount, completed, savedCount }) {
  if (!savedCount) return V('Các từ đã lưu trong Gia sư sẽ xuất hiện ở đây.', 'Words saved in Tutor will appear here.');
  if (dueCount) return V(`${dueCount} từ đến lượt ôn hôm nay.`, `${dueCount} ${dueCount === 1 ? 'word' : 'words'} to review today.`);
  if (completed) return V('Bạn đã ôn xong hôm nay.', 'You’ve finished today’s review.');
  return V('Hôm nay chưa có từ đến lượt ôn.', 'No words are due today.');
}

function pronReviewHomeContent(state) {
  const label = V('Bắt đầu ôn', 'Start review');
  return `<h2 data-style="font-size:17px;font-weight:600">${pronReviewTitle()}</h2>
    <p class="small muted mt-8">${pronReviewStatus(state)}</p>
    ${state.dueCount ? `<button type="button" class="btn sm mt-16" aria-haspopup="dialog" data-click="openPronReview">${label}</button>`
      : state.savedCount ? '' : `<a class="btn soft sm mt-16" href="#tutor">${V('Mở Gia sư', 'Open Tutor')}</a>`}
    <div class="mt-8">${userWordsButtonHtml(userWordList().length)}</div>`;
}

const pronReviewHomeHtml = () => `<section class="card reveal mt-24" id="pron-review-home">${pronReviewHomeContent(pronReviewSummary())}</section>`;

function pronReviewNoticeHtml() {
  const state = pronReviewSummary();
  return state.dueCount ? `<button type="button" class="notice mt-8" data-style="width:100%;text-align:left"
      aria-haspopup="dialog" data-click="openPronReview"><span class="lbl">${pronReviewTitle()}</span>
      <b>${pronReviewStatus(state)}</b></button>` : '';
}

function openPronReview() {
  if (!learningSessionCurrent()) return false;
  if (document.body.classList.contains('play-open')) closePlayMenu();
  const session = { owner: learningOwner, id: learningId, day: studyDate(), busy: false };
  pronReviewSession = session;
  openSheet('<div id="pron-review-panel"></div>');
  const panel = $('#pron-review-panel');
  if (!panel?.parentElement) return false;
  panel.parentElement.setAttribute('aria-labelledby', 'pron-review-title');
  panel.parentElement.addEventListener('keydown', event => {
    if (event.key === 'Escape') closePronReview();
  });
  panel.parentElement.previousElementSibling.onclick = closePronReview;
  renderPronReview(session);
  return false;
}

function closePronReview() {
  pronReviewSession = undefined;
  pronSampleStop();
  closeSheet();
  $('#pron-review-home button')?.focus();
}

function renderPronReview(session) {
  const panel = $('#pron-review-panel');
  if (session !== pronReviewSession || !panel?.isConnected) return;
  session.day = studyDate();
  const state = pronReviewSummary(session.day), word = state.due[0];
  session.word = word;
  const heading = `<div class="row between"><h2 id="pron-review-title" tabindex="-1">${pronReviewTitle()}</h2>
    <button class="icon-btn" type="button" data-click="closePronReview" aria-label="${V('Đóng', 'Close')}">${icon('x', 'sm')}</button></div>`;
  const mine = userWordsButtonHtml(userWordList().length);
  if (!word) {
    panel.innerHTML = heading + `<p class="mt-16" role="status">${pronReviewStatus(state)}</p>${mine}`;
  } else {
    const labels = [V('Cần ôn lại', 'Again'), V('Hơi khó', 'Hard'), V('Nhớ cách đọc', 'Remembered')];
    panel.innerHTML = heading + `
      <p class="small muted mt-8" role="status">${V(
        `Từ ${state.completed + 1}/${state.completed + state.dueCount}`,
        `Word ${state.completed + 1} of ${state.completed + state.dueCount}`)}
      </p>
      <p class="big mt-16" lang="en">${esc(word.word)}</p>
      ${word.user ? userWordReviewHtml(word.user) : ''}
      <p class="small mt-8">${V('Đọc thành tiếng, nghe mẫu rồi tự đánh giá.', 'Say the word aloud, listen, then rate yourself.')}</p>
      ${word.tip ? `<p class="small muted mt-8">${esc(L(word.tip) || '')}</p>` : ''}
      <button type="button" class="btn soft sm mt-16" data-click="listenPronReview">${icon('volume', 'sm')} ${V('Nghe mẫu', 'Listen')}</button>
      <p class="small muted mt-8" id="pron-review-sample" role="status"></p>
      <div class="row mt-16" data-style="gap:8px;flex-wrap:wrap">${PRON_REVIEW_GRADES.map((grade, i) =>
        `<button type="button" class="btn ${grade === 5 ? '' : 'soft'} sm" data-review-grade="${grade}" data-click="ratePronReview" data-args="[${grade}]">${labels[i]}</button>`).join('')}
      </div>
      <p class="small mt-8" id="pron-review-save" role="status"></p>${mine}`;
  }
  panel.querySelector('#pron-review-title')?.focus();
}

function listenPronReview() {
  const session = pronReviewSession, status = $('#pron-review-sample'), word = session?.word;
  if (!status || !word || !learningSessionCurrent() || session.owner !== learningOwner || session.id !== learningId) return;
  return playPronSample({ id: word.itemId, text: word.word }, state => { status.textContent = pronSampleStatus(state); });
}

async function ratePronReview(grade) {
  const session = pronReviewSession, panel = $('#pron-review-panel');
  if (!session?.word || session.busy || !panel?.parentElement?.classList.contains('on')) return;
  session.busy = true;
  const buttons = panel.querySelectorAll('[data-review-grade]');
  buttons.forEach(button => { button.disabled = true; });
  const result = await savePronReview(session, session.word.key, grade);
  session.busy = false;
  refreshPronReviewHome();
  if (session !== pronReviewSession || !panel.isConnected || !panel.parentElement?.classList.contains('on')) return;
  if (!learningSessionCurrent() || session.owner !== learningOwner || session.id !== learningId) return closePronReview();
  if (result === 'failed') {
    panel.querySelector('#pron-review-save').textContent = V('Chưa lưu được lượt ôn. Hãy thử lại.', 'Could not save this review. Try again.');
    buttons.forEach(button => { button.disabled = false; });
    return;
  }
  pronSampleStop();
  renderPronReview(session);
}

function refreshPronReviewHome() {
  const home = $('#pron-review-home');
  if (home) home.innerHTML = pronReviewHomeContent(pronReviewSummary());
}

window.addEventListener('storage', event => {
  if (!['lt:user', 'lt:cloud-owner', 'lt:' + learningKey(learningOwner, PRON_REVIEW_KEY),
    'lt:' + learningKey(learningOwner, 'errors')].includes(event.key)) return;
  refreshPronReviewHome();
  const session = pronReviewSession, panel = $('#pron-review-panel');
  if (!session || !panel?.parentElement?.classList.contains('on')) return;
  if (!learningSessionCurrent()) return closePronReview();
  if (session.busy) return;
  if ($('#uw-back')?.isConnected) return; // "Your words" is open: another tab's change must not replace it mid-edit
  const current = pronReviewSummary().due[0]?.key;
  if (current !== session.word?.key) {
    pronSampleStop();
    renderPronReview(session);
  }
});
