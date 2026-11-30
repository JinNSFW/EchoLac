'use strict';
// Read and Listen steps of a landmark lesson (spec §3). Owner: frontend agent.
// Listen reuses speak()/stopAudio() from lib/speech.js and the learner's speed setting; nothing plays until the learner presses Play.
let llPlaying = false;

const llHttps = u => typeof u === 'string' && /^https:\/\//.test(u);
function llSourcesHtml(lesson, factIds) {
  const facts = lesson.facts.filter(f => factIds.includes(f.id));
  if (!facts.length) return '';
  return `<h4 class="mt-16">${V('Dữ kiện và nguồn', 'Facts and sources')}</h4><ol class="ll-facts">${facts.map(f => `<li><p>${esc(L(f.text))}</p><ul class="ll-src">${f.sources.map(s =>
    `<li>${llHttps(s.url) ? `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a>` : esc(s.title)}${s.location ? ` · <span class="faint">${esc(s.location)}</span>` : ''}</li>`).join('')}</ul></li>`).join('')}</ol>`;
}
function llReadHtml(lesson) {
  const r = lesson.reading;
  return `<h3 id="ll-step-h" tabindex="-1">${V('Đọc', 'Read')} · ${esc(L(lesson.title))}</h3>
    <div class="ll-bi"><p lang="vi"><span class="tag">VI</span> ${esc(r.vi)}</p><p lang="en"><span class="tag">EN</span> ${esc(r.en)}</p></div>
    ${llSourcesHtml(lesson, r.factIds)}
    <button class="btn mt-16" data-click="llCompleteStep" data-args='["read","listen"]'>${V('Đã đọc xong · Sang Nghe', 'Done reading · Go to Listen')}</button>`;
}

function llListenHtml(lesson) {
  return `<h3 id="ll-step-h" tabindex="-1">${V('Nghe mẫu tiếng Anh', 'Listen to an English sample')}</h3>
    <p class="tiny muted">${V('Tốc độ theo cài đặt giọng đọc của bạn. Âm thanh không tự phát.', 'Speed follows your voice setting. Audio never autoplays.')}</p>
    <div class="row mt-8 ll-row"><button id="ll-play" class="btn sm" aria-pressed="false" data-click="llPlaySample">${icon('volume', 'sm')} <span>${V('Phát', 'Play')}</span></button></div>
    <p id="ll-tts-msg" class="ll-msg" aria-live="polite"></p>
    <h4 class="mt-16">${V('Bản ghi', 'Transcript')}</h4><p class="ll-transcript" lang="en">${esc(lesson.sample.textEn)}</p>
    ${llSourcesHtml(lesson, lesson.sample.factIds)}
    <button class="btn mt-16" data-click="llCompleteStep" data-args='["listen","speak"]'>${V('Đã nghe xong · Sang Luyện nói', 'Done listening · Go to Speak')}</button>`;
}
function llPlayState(on) {
  llPlaying = on;
  const b = $('#ll-play');
  if (!b) return;
  b.setAttribute('aria-pressed', on);
  b.querySelector('span').textContent = on ? V('Dừng', 'Stop') : V('Phát', 'Play');
}
async function llPlaySample() {
  if (llPlaying) { stopAudio(); return llPlayState(false); }
  const msg = $('#ll-tts-msg');
  if (!('speechSynthesis' in window) && typeof playLine !== 'function') { msg.textContent = V('Thiết bị này không phát được giọng đọc. Hãy đọc bản ghi rồi đi tiếp.', 'This device cannot play speech. Read the transcript and continue.'); return; }
  llPlayState(true);
  try { await speak(LL.lesson.sample.textEn); } catch { msg.textContent = V('Không phát được âm thanh. Hãy đọc bản ghi rồi đi tiếp.', 'Audio could not play. Read the transcript and continue.'); }
  llPlayState(false);
}
