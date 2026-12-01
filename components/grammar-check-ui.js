'use strict';
// 'Kiểm tra câu': consent, underline, bottom sheet (feature 1, docs/feature-prompt-sources.md). Owner: UI agent A.
// One shared box for any English text field. The learner's text is only ever inserted through esc() (no raw innerHTML).
// Network goes through lib/grammar-check.js, which makes no request before consent (AC-2).

const GC = {}; // key -> { text, matches, scen } for the last check shown in that box

// key: short id for this box ('tutor', 'dir', 'll'); sel: the input/textarea holding the sentence.
function gcBoxHtml(key, sel, scen = 'directions') {
  return `<div class="gc" id="gc-${key}">
    <button type="button" class="btn white sm gc-btn" id="gc-${key}-btn" data-click="gcCheck" data-args="${esc(JSON.stringify([key, sel, scen]))}">${icon('check', 'sm')} ${V('Kiểm tra câu', 'Check sentence')}</button>
    <div class="gc-out" id="gc-${key}-out" aria-live="polite"></div>
  </div>`;
}

const gcState = (cls, html) => `<p class="gc-state ${cls}" role="status">${html}</p>`;
const gcNoProfile = () => gcState('gc-closed', `${V('Chưa mở · Hãy tạo hồ sơ học hoặc đăng nhập để kiểm tra câu.', 'Not open · Create a learner profile or sign in to check sentences.')}
  <a class="link small gc-signin" href="#signin">${V('Đăng nhập', 'Sign in')}</a>`);

async function gcCheck(key, sel, scen) {
  const out = $(`#gc-${key}-out`), btn = $(`#gc-${key}-btn`), field = $(sel);
  if (!out || !btn || !field) return;
  const text = field.value.trim();
  if (!text) { out.innerHTML = gcState('', V('Gõ một câu tiếng Anh trước đã.', 'Type an English sentence first.')); field.focus(); return; }
  // Consent is stored per learner profile; without one it cannot be saved, so ask for a profile instead of looping.
  if (!learningSessionCurrent()) { out.innerHTML = gcNoProfile(); return; }
  if (!grammarConsented()) return gcAskConsent(key, sel, scen);
  btn.disabled = true; out.setAttribute('aria-busy', 'true');
  out.innerHTML = gcState('gc-loading', V('Đang kiểm tra…', 'Checking…'));
  const res = await checkGrammar(text);
  btn.disabled = false; out.removeAttribute('aria-busy');
  if (out !== $(`#gc-${key}-out`)) return; // screen changed while checking
  if (!res.ok) {
    if (res.code === 'NO_CONSENT') return gcAskConsent(key, sel, scen);
    const closed = ['NOT_OPEN', 'QUOTA', 'SIGNED_OUT'].includes(res.code);
    out.innerHTML = gcState(closed ? 'gc-closed' : 'gc-error', esc(L(res.reason) || V('Chưa kiểm tra được lần này.', 'Could not check this time.')));
    return;
  }
  const matches = gcValid(text, res.matches);
  GC[key] = { text, matches, scen };
  if (!matches.length) { out.innerHTML = gcState('gc-clean', `${icon('check', 'sm')} ${V('Không thấy lỗi', 'No mistakes found')}`); return; }
  if (recordGrammarErrors(text, matches, scen)) gcRefreshTutor();
  out.innerHTML = `<p class="gc-sentence" lang="en">${gcMarkup(key, text, matches)}</p>
    <p class="tiny muted">${V(`${matches.length} chỗ cần sửa. Chạm vào chữ gạch chân để xem gợi ý.`, `${matches.length} to fix. Tap an underlined word for a suggestion.`)}</p>`;
}

// In range, sorted, no overlaps: the underline markup must cover each character at most once.
function gcValid(text, list) {
  let end = 0;
  return (Array.isArray(list) ? list : [])
    .filter(m => Number.isInteger(m?.offset) && Number.isInteger(m?.length) && m.offset >= 0 && m.length > 0 && m.offset + m.length <= text.length)
    .sort((a, b) => a.offset - b.offset)
    .filter(m => (m.offset >= end ? ((end = m.offset + m.length), true) : false));
}

function gcMarkup(key, text, matches) {
  let pos = 0, html = '';
  matches.forEach((m, i) => {
    const word = text.slice(m.offset, m.offset + m.length);
    html += esc(text.slice(pos, m.offset))
      + `<button type="button" class="gc-err" data-click="gcOpen" data-args="${esc(JSON.stringify([key, i]))}" aria-label="${esc(V(`Lỗi: ${word}. Xem gợi ý`, `Mistake: ${word}. See suggestion`))}">${esc(word)}</button>`;
    pos = m.offset + m.length;
  });
  return html + esc(text.slice(pos));
}

function gcAskConsent(key, sel, scen) {
  const args = ok => esc(JSON.stringify([key, sel, scen, ok]));
  const back = document.activeElement;
  openSheet(`<div id="gc-consent"><h2 tabindex="-1">${V('Gửi câu để kiểm tra?', 'Send your sentence for checking?')}</h2>
    <p class="mt-8">${esc(L(GRAMMAR_CONSENT))}</p>
    <p class="mt-8 small muted">${V('Khi bạn mở một gợi ý, câu đó được gửi tới Gia sư AI để viết lời giải thích.', 'When you open a suggestion, that sentence goes to the AI Tutor for an explanation.')}</p>
    <button class="btn mt-24" id="gc-consent-yes" data-click="gcConsent" data-args="${args(true)}">${V('Đồng ý', 'Agree')}</button>
    <button class="btn white mt-16" id="gc-consent-no" data-click="gcConsent" data-args="${args(false)}">${V('Không', 'No')}</button></div>`, () => back?.isConnected && back.focus());
  $('#gc-consent h2')?.focus();
}
function gcConsent(key, sel, scen, ok) {
  closeSheet();
  const out = $(`#gc-${key}-out`);
  if (ok) {
    if (setGrammarConsent(true)) return gcCheck(key, sel, scen);
    if (out) out.innerHTML = gcNoProfile(); // consent could not be saved: never reopen the sheet in a loop
    return;
  }
  if (out) out.innerHTML = gcState('gc-closed', V('Chưa mở · Bạn chưa đồng ý gửi câu để kiểm tra.', 'Not open · You have not agreed to send sentences for checking.'));
}

function gcOpen(key, i) {
  const st = GC[key], m = st?.matches[+i];
  if (!m) return;
  const word = st.text.slice(m.offset, m.offset + m.length), rep = m.replacements?.[0];
  const back = document.activeElement;
  openSheet(`<div id="gc-sheet"><h2 tabindex="-1">${V('Gợi ý sửa', 'Suggested fix')}</h2>
    <p class="gc-fix mt-16" lang="en"><s class="gc-was">${esc(word)}</s>${typeof rep === 'string' && rep
      ? ` <span class="muted">${V('sửa thành', 'becomes')}</span> <b class="gc-now">${esc(rep)}</b>` : ''}</p>
    <p class="mt-16" id="gc-why" aria-live="polite" aria-busy="true">${V('Đang viết lời giải thích…', 'Writing the explanation…')}</p>
    <button class="btn white mt-24" data-click="closeSheet">${V('Đóng', 'Close')}</button>
    <button type="button" class="link small mt-16 gc-revoke" data-click="gcRevoke">${V('Rút lại đồng ý gửi câu', 'Withdraw consent to send sentences')}</button></div>`, () => back?.isConnected && back.focus());
  $('#gc-sheet h2')?.focus();
  explainGrammarMatch(st.text, m, st.scen).then(r => {
    const why = $('#gc-why');
    if (!why || GC[key] !== st) return;
    why.removeAttribute('aria-busy');
    why.textContent = r.text || V('Chưa có lời giải thích cho lỗi này.', 'No explanation for this mistake yet.');
    if (!r.ai) why.setAttribute('lang', 'en'); // fallback is LanguageTool's English message
  });
}

// Withdrawing consent stops all further checks until the learner agrees again (PRD §9).
function gcRevoke() { setGrammarConsent(false); closeSheet(); toast(V('Đã rút lại đồng ý. Lần sau app sẽ hỏi lại.', 'Consent withdrawn. The app will ask again next time.')); }

// New grammar items show up in the Tutor queue right away when the check ran on the Tutor screen.
function gcRefreshTutor() {
  const queue = $('#tq');
  if (queue && typeof tutorList === 'function') { queue.innerHTML = tutorList(); observe(queue); }
}
