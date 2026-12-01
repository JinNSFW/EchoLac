'use strict';
// Word lookup card on the Tutor screen (Free Dictionary API via lib/dictionary.js).

const dictCardHtml = () => `
  <section class="card reveal mt-24" aria-labelledby="dict-h">
    <h2 id="dict-h" data-style="font-size:17px;font-weight:600">${V('Tra từ điển', 'Dictionary')}</h2>
    <form class="row mt-8" data-style="gap:8px" data-submit="dictSearch">
      <span class="input-wrap grow" data-style="height:48px"><input id="dict-q" type="text" maxlength="40" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="${V('Nhập một từ tiếng Anh', 'Type an English word')}" aria-label="${V('Từ cần tra', 'Word to look up')}"></span>
      <button class="btn sm" id="dict-go" type="submit">${V('Tra', 'Look up')}</button>
    </form>
    <div id="dict-out" class="mt-8" aria-live="polite"></div>
  </section>`;

function dictResultHtml(res) {
  const msg = {
    invalid: V('Chỉ nhập chữ cái tiếng Anh, tối đa 40 ký tự.', 'Use English letters only, up to 40 characters.'),
    notfound: V('Không tìm thấy từ này. Kiểm tra lại chính tả nhé.', 'No entry found. Check the spelling.'),
    error: V('Chưa tra được lúc này. Kiểm tra mạng rồi thử lại.', 'Could not look it up. Check your connection and try again.'),
  }[res.status];
  if (msg) return `<p class="small muted">${msg}</p>`;
  const e = res.entry, ph = e.phonetic || (e.phonetics || []).map(p => p.text).find(Boolean) || '';
  const meanings = (e.meanings || []).slice(0, 3).map(m => {
    const d = (m.definitions || [])[0] || {};
    return `<p class="small"><b>${esc(m.partOfSpeech || '')}</b> ${esc(d.definition || '')}${d.example ? `<br><i class="muted">“${esc(d.example)}”</i>` : ''}</p>`;
  }).join('');
  return `<div class="w">${esc(e.word || '')}</div>${ph ? `<div class="ipa">${esc(ph)}</div>` : ''}${meanings}
    <div class="row mt-8" data-style="gap:8px;flex-wrap:wrap"><button class="btn white sm" data-click="dictSpeak" data-arg="${esc(e.word || '')}">${icon('volume', 'sm')} ${V('Nghe', 'Listen')}</button>
    ${userWordAddButtonHtml()}</div><p class="small mt-8" id="dict-add-status" role="status"></p>`;
}
let dictEntry = null;

async function dictSearch(ev) {
  ev.preventDefault();
  const go = $('#dict-go'), out = $('#dict-out');
  go.disabled = true; out.innerHTML = `<p class="small muted">${V('Đang tra…', 'Looking up…')}</p>`;
  const res = await lookupWord($('#dict-q').value);
  dictEntry = res.entry || null;
  out.innerHTML = dictResultHtml(res); go.disabled = false;
}
function dictSpeak(w) { speak(w); }
