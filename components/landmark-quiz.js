'use strict';
// Quiz step of a landmark lesson (spec §3). Owner: frontend agent.
// One question at a time; answers are saved per lessonId+revision by data/landmark-progress.js (separate from the Đà Nẵng bank).
// Restores to the first unanswered question, or to the results once every question has an answer. Retry keeps completion.
const QZ = { fb: null, busy: false };
function llQuizReset() { QZ.fb = null; }

const llAnswers = () => llRec().quizAnswers || {};
function llQuizHtml(lesson) {
  const head = `<h3 id="ll-step-h" tabindex="-1">Quiz · ${esc(L(lesson.title))}</h3>`, a = llAnswers();
  if (QZ.fb) return head + llQuizFeedbackHtml(lesson, lesson.quiz.find(q => q.id === QZ.fb));
  const i = lesson.quiz.findIndex(q => !a[q.id]);
  if (i < 0) return head + llQuizResultsHtml(lesson);
  const q = lesson.quiz[i];
  return `${head}<p class="tiny muted">${V('Câu', 'Question')} ${i + 1}/${lesson.quiz.length}</p>
    <fieldset class="ll-q"><legend id="ll-q-${esc(q.id)}" lang="en">${esc(q.promptEn)}</legend>
    ${q.choices.map(c => `<button class="ll-choice" lang="en" data-click="llAnswer" data-args="${esc(JSON.stringify([q.id, c.id]))}">${esc(c.textEn)}</button>`).join('')}</fieldset>`;
}
function llQuizFeedbackHtml(lesson, q) {
  const pick = llAnswers()[q.id], ok = pick === q.correctChoiceId, right = q.choices.find(c => c.id === q.correctChoiceId);
  const last = lesson.quiz.every(x => llAnswers()[x.id]);
  return `<p lang="en"><b>${esc(q.promptEn)}</b></p>
    <div id="ll-q-fb" class="ll-fb ${ok ? 'ok' : 'bad'}" role="status" tabindex="-1"><p><b>${ok ? V('Đúng rồi!', 'Correct!') : V('Chưa đúng.', 'Not quite.')}</b> ${ok ? '' : `${V('Đáp án', 'Answer')}: <span lang="en">${esc(right.textEn)}</span>`}</p>
    <p lang="vi">${esc(q.explanation.vi)}</p><p lang="en">${esc(q.explanation.en)}</p></div>
    <button class="btn mt-16" data-click="llQuizNext">${last ? V('Xem kết quả', 'See results') : V('Câu tiếp theo', 'Next question')}</button>`;
}
function llQuizResultsHtml(lesson) {
  const a = llAnswers(), score = lesson.quiz.filter(q => a[q.id] === q.correctChoiceId).length;
  return `<p role="status" class="ll-score"><b>${score}/${lesson.quiz.length}</b> ${V('câu đúng', 'correct')}</p>
    <ol class="ll-facts">${lesson.quiz.map(q => `<li lang="en">${a[q.id] === q.correctChoiceId ? '✓' : '✗'} ${esc(q.promptEn)}</li>`).join('')}</ol>
    <button class="btn white mt-16" data-click="llQuizRetry">${V('Làm lại', 'Try again')}</button>`;
}
function llQuizPaint(focus) {
  const p = $('#ll-panel');
  if (!p) return;
  p.innerHTML = llQuizHtml(LL.lesson) + `<p id="ll-msg" class="ll-msg" aria-live="polite">${esc(LL.msg)}</p>`;
  $(focus)?.focus();
}
async function llAnswer(qid, cid) {
  if (QZ.busy) return;
  QZ.busy = true;
  const r = await llSave({ type: 'answer', questionId: qid, choiceId: cid });
  QZ.busy = false;
  if (!r.ok) return;
  QZ.fb = qid;
  llQuizPaint('#ll-q-fb');
  llPaintNav();
}
function llQuizNext() { QZ.fb = null; llQuizPaint('#ll-step-h'); }
async function llQuizRetry() {
  const r = await llSave({ type: 'retryQuiz' });
  if (r.ok) { QZ.fb = null; llQuizPaint('#ll-step-h'); }
}
