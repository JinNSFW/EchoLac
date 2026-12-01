'use strict';
// Speak step: scripted visitor roleplay, phase 1 (spec §3/§5). Owner: frontend agent.
// No model or AI request: prompts and model answers come from the published lesson, feedback is sample-based (keywords + model answer).
// Visitor prompts are lesson content in English and stay English when the UI language changes. Turn state lives in memory only,
// so a reload restores to the start of Speak (spec §3).
// No speech capture in phase 1: browser SpeechRecognition sends audio to a vendor server (PRD §9); on-device ASR is a later slice.
const SP = { phase: 'intro', turn: 0, answers: [], draft: '', opener: '' };

function llSpeakReset() { Object.assign(SP, { phase: 'intro', turn: 0, answers: [], draft: '', opener: '' }); }
const llKeywords = t => (t.hintEn || '').replace(/^\s*use:\s*/i, '').split(',').map(s => s.trim()).filter(Boolean);
const llVisitorLine = (who, text) => `<p class="ll-say"><b>${who}</b> <span lang="en">${esc(text)}</span></p>`;
const LL_MODE_NOTE = () => `<p class="ll-mode" role="note">${V('Phản hồi: theo mẫu (so với câu mẫu và từ khóa, không dùng AI).', 'Feedback: sample-based (compared with the model answer and keywords, no AI).')}</p>`;

function llSpeakHtml(lesson) {
  const rp = lesson.roleplay, head = `<h3 id="ll-step-h" tabindex="-1">${V('Luyện nói', 'Speak')} · ${V('Trả lời du khách', 'Answer a visitor')}</h3>`;
  if (SP.phase === 'intro') return `${head}
    <p><b>${V('Vai của bạn', 'Your role')}:</b> ${V('hướng dẫn viên địa phương. Một du khách sẽ hỏi bạn 3 câu bằng tiếng Anh.', 'a local guide. A visitor will ask you 3 questions in English.')}</p>
    <p><b>${V('Mục tiêu', 'Goal')}:</b> ${esc(L(lesson.canDo))}</p>
    <p><b>${V('Từ khóa', 'Keywords')}:</b> <span lang="en">${lesson.vocabulary.slice(0, 6).map(w => esc(w.termEn)).join(' · ')}</span></p>
    ${LL_MODE_NOTE()}
    <div class="row mt-16 ll-row"><button class="btn sm" data-click="llSpeakPhase" data-arg="vocab">${V('Ôn từ trước', 'Review words first')}</button><button class="btn white sm" data-click="llSpeakPhase" data-arg="turns">${V('Bỏ qua ôn từ', 'Skip word review')}</button></div>`;
  if (SP.phase === 'vocab') return `${head}${llVocabHtml()}<button class="btn mt-16" data-click="llSpeakPhase" data-arg="turns">${V('Bắt đầu nói', 'Start speaking')}</button>`;
  if (SP.phase === 'done') return `${head}<p role="status">${V('Bạn đã trả lời cả 3 câu của du khách. Xem phản hồi theo mẫu ở khung tư liệu.', 'You answered all 3 visitor questions. See the sample-based feedback in the material panel.')}</p>
    ${LL_MODE_NOTE()}<div class="row mt-16 ll-row"><button class="btn sm" data-click="llOpenStep" data-arg="quiz">${V('Sang Quiz', 'Go to Quiz')}</button><button class="btn white sm" data-click="llOpenStep" data-arg="speak">${V('Luyện lại', 'Practise again')}</button></div>`;
  const t = rp.turns[SP.turn], ans = SP.answers[SP.turn];
  return `${head}<p class="tiny muted">${V('Lượt', 'Turn')} ${SP.turn + 1}/${rp.turns.length}</p>
    ${SP.turn === 0 ? llVisitorLine(V('Du khách:', 'Visitor:'), rp.openingEn) : ''}
    <div id="ll-prompt" class="ll-prompt">${llVisitorLine(V('Du khách:', 'Visitor:'), t.promptEn)}</div>
    <p class="tiny"><b>${V('Bạn cần', 'You need to')}:</b> <span lang="en">${esc(t.learnerGoalEn)}</span></p>
    ${ans ? llTurnFeedbackHtml(t, ans) : llAnswerHtml()}
    <dialog id="ll-sample-dlg" class="ll-dlg" aria-labelledby="ll-dlg-h"><h4 id="ll-dlg-h">${V('Câu mẫu', 'Sample answer')}</h4><p lang="en">${esc(t.modelAnswerEn)}</p>
      <div class="row ll-row"><button class="btn white sm" data-click="llSay" data-arg="${esc(t.modelAnswerEn)}">${V('Nghe', 'Listen')}</button><button id="ll-dlg-close" class="btn sm" data-click="llSampleClose">${V('Đóng', 'Close')}</button></div></dialog>`;
}
function llAnswerHtml() {
  return `<div class="ll-mic-zone"><p class="tiny" role="note">${V('Bài này chưa ghi âm. Hãy nói thành tiếng rồi bấm Xong, hoặc gõ câu trả lời.', 'This lesson does not record audio. Say your answer aloud and press Done, or type it.')}</p></div>
    <label class="ll-label" for="ll-answer">${V('Câu trả lời của bạn (tùy chọn gõ)', 'Your answer (typing optional)')}</label>
    <textarea id="ll-answer" lang="en" rows="3" data-input="llSpeakInput">${esc(SP.draft)}</textarea>
    ${gcBoxHtml('ll', '#ll-answer', llScenarioId())}
    <div class="row mt-8 ll-row"><button id="ll-sample-${SP.turn}" class="btn white sm" aria-haspopup="dialog" data-click="llSampleOpen">${V('Câu mẫu', 'Sample answer')}</button><button class="btn sm" data-click="llTurnDone">${V('Xong', 'Done')}</button></div>`;
}
function llTurnFeedbackHtml(t, ans) {
  const last = SP.turn === LL.lesson.roleplay.turns.length - 1;
  return `<div class="ll-fb" role="status"><p><b>${V('Bạn', 'You')}:</b> ${ans.text ? `<span lang="en">${esc(ans.text)}</span>` : V('(đã nói thành tiếng)', '(said aloud)')}</p>
    <p><b>${V('Câu mẫu', 'Sample answer')}:</b> <span lang="en">${esc(t.modelAnswerEn)}</span></p>${llKeywordHtml(t, ans)}</div>
    <button class="btn mt-8" data-click="llNextTurn">${last ? V('Kết thúc', 'Finish') : V('Câu tiếp theo', 'Next question')}</button>`;
}
function llKeywordHtml(t, ans) {
  const kw = llKeywords(t);
  if (!kw.length || !ans.text) return '';
  const low = ans.text.toLowerCase();
  return `<p class="tiny">${V('Từ khóa', 'Keywords')}: ${kw.map(k => `<span class="tag ${low.includes(k.toLowerCase()) ? 'green' : ''}" lang="en">${low.includes(k.toLowerCase()) ? '✓ ' : ''}${esc(k)}</span>`).join(' ')}</p>`;
}
function llSpeakAsideHtml() {
  const rp = LL.lesson.roleplay;
  if (SP.phase === 'done') return `<h4>${V('Phản hồi theo mẫu', 'Sample-based feedback')}</h4><ol class="ll-facts">${rp.turns.map((t, i) => `<li><p lang="en"><b>${esc(t.promptEn)}</b></p>
    <p>${V('Bạn', 'You')}: ${SP.answers[i]?.text ? `<span lang="en">${esc(SP.answers[i].text)}</span>` : V('(đã nói thành tiếng)', '(said aloud)')}</p><p>${V('Mẫu', 'Model')}: <span lang="en">${esc(t.modelAnswerEn)}</span></p>${llKeywordHtml(t, SP.answers[i] || {})}</li>`).join('')}</ol>`;
  const t = SP.phase === 'turns' ? rp.turns[SP.turn] : null;
  return `<h4>${V('Gợi ý', 'Hints')}</h4>${t && t.hintEn ? `<p lang="en">${esc(t.hintEn)}</p>` : `<p class="muted">${V('Dùng từ khóa trong bài.', 'Use the lesson keywords.')}</p>`}
    <p class="tiny"><b>${V('Phát âm', 'Pronunciation')}:</b> ${esc(L(LL.lesson.pronunciation.tip))}</p>${llVocabHtml()}`;
}

function llSpeakRepaint(focusId) {
  const p = $('#ll-panel');
  if (!p) return;
  p.innerHTML = llPanelHtml() + `<p id="ll-msg" class="ll-msg" aria-live="polite">${esc(LL.msg)}</p>`;
  llPaintAside();
  llSpeakMounted();
  $(focusId || '#ll-step-h')?.focus();
}
function llSpeakPhase(phase) { SP.phase = phase; llSpeakRepaint(phase === 'turns' ? '#ll-prompt' : null); }
function llSpeakInput(_ev, el) { SP.draft = el.value; }
function llSay(text) { speak(text).catch(() => {}); }
function llTurnDone() {
  SP.answers[SP.turn] = { text: ($('#ll-answer')?.value || '').trim() };
  SP.draft = '';
  llSpeakRepaint('.ll-fb');
}
async function llNextTurn() {
  if (SP.turn < LL.lesson.roleplay.turns.length - 1) { SP.turn++; return llSpeakRepaint('#ll-prompt'); }
  SP.phase = 'done';
  llSpeakRepaint();
  await llSave({ type: 'completeStep', step: 'speak' });
  llPaintNav();
}

// Sample answer dialog: closing (button or Esc) returns to the same turn with focus on the button that opened it.
function llSampleOpen(_ev, btn) { SP.opener = btn.id; $('#ll-sample-dlg').showModal(); $('#ll-dlg-close').focus(); }
function llSampleClose() { $('#ll-sample-dlg').close(); }
function llSpeakMounted() {
  const d = $('#ll-sample-dlg');
  if (d) d.addEventListener('close', () => { stopAudio(); document.getElementById(SP.opener)?.focus(); });
  const fb = document.querySelector('.ll-fb'); if (fb) fb.tabIndex = -1;
  const pr = $('#ll-prompt'); if (pr) pr.tabIndex = -1;
}

// Roleplay scenario that grammar errors are filed under (Tutor shows "from <scenario>"; converse only accepts known ids).
// Explicit landmark -> scenario map (spec §2); '' when none, so errors are not mislabelled as another scenario.
const LL_SCENARIOS = { 'marble-mountains': 'marble' };
function llScenarioId() {
  const id = LL.lesson?.roleplay?.scenarioId || LL_SCENARIOS[LL.id];
  return SCEN.some(s => s.id === id) ? id : '';
}
