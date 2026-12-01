'use strict';

const voiceCefrCopy = {
  task: [['Hoàn thành nhiệm vụ', 'Task fulfilment'], ['Thêm một chi tiết cụ thể giúp người nghe hình dung.', 'Add a specific detail that the listener can picture.']],
  coherence: [['Mạch ý', 'Coherence'], ['Nối hai ý bằng một câu chuyển, ví dụ “That is why…”.', 'Connect two ideas with a transition such as “That is why…”.']],
  range: [['Vốn từ và cấu trúc', 'Vocabulary and structures'], ['Đổi một từ chung thành từ cụ thể và thử thêm một mệnh đề.', 'Replace a general word with a specific one and try adding a clause.']],
  accuracy: [['Độ chính xác', 'Accuracy'], ['Chọn một câu, kiểm tra thì hoặc cách dùng từ rồi nói lại.', 'Choose one sentence, check its tense or word choice, then say it again.']],
  fluency: [['Độ liền mạch trong bản chép lời', 'Continuity in the transcript'], ['Thử nói trọn một ý trước khi chuyển sang ý kế tiếp.', 'Try finishing one idea before moving to the next.']],
};

const voiceCefrNotice = () => `<p class="small voice-cefr-notice" data-cefr-notice>${icon('shield', 'sm')} ${V('Ước lượng của AI, chưa được giáo viên kiểm định. Không phải chứng chỉ.', 'AI estimate, not yet validated by teachers. This is not a certificate.')}</p>`;
const voiceCefrRange = ([lower, upper]) => `<strong data-cefr-band>${lower === upper ? lower : `${lower}–${upper}`}</strong>`;
// The band ruler is the memorable element: all five bands, the estimated range filled, so it never reads as one hard level.
const voiceCefrRuler = range => {
  const [lo, hi] = range ? range.map(b => VOICE_CEFR_BANDS.indexOf(b)) : [-1, -1];
  return `<ol class="voice-cefr-ruler" aria-hidden="true">${VOICE_CEFR_BANDS.map((b, i) => `<li class="${i >= lo && i <= hi ? 'on' : ''}${i === lo ? ' lo' : ''}${i === hi ? ' hi' : ''}">${b}</li>`).join('')}</ol>`;
};

function latestVoiceCefrCard() {
  if (isTouristUI()) return '';
  const history = voiceCefrHistory(), range = voiceCefrMedian(history);
  const needed = 3 - history.length;
  return `<section class="card mt-16 voice-cefr" data-cefr-surface data-cefr-summary>
    <h2>${V('Ước lượng gần nhất', 'Latest speaking estimate')}</h2>
    ${range ? `<p class="voice-cefr-range">${V('Khoảng', 'About')} ${voiceCefrRange(range)}</p>${voiceCefrRuler(range)}
      <p class="small muted">${V('Trung vị của 3 bài nói gần nhất.', 'Median of your 3 latest speaking attempts.')}</p>`
      : `<p class="voice-cefr-range">${V(`Cần thêm ${needed} bài`, `${needed} more ${needed === 1 ? 'attempt' : 'attempts'} needed`)}</p>
      <div class="voice-cefr-progress" role="img" aria-label="${V(`Đã có ${history.length}/3 bài`, `${history.length} of 3 attempts done`)}">${[0, 1, 2].map(i => `<span class="${i < history.length ? 'on' : ''}"></span>`).join('')}</div>
      <p class="small muted">${V('Kể chuyện quê hương hoặc tập làm hướng dẫn viên để có ước lượng.', 'Tell a hometown story or practise as a trainee guide to get an estimate.')}</p>`}
    ${voiceCefrNotice()}</section>`;
}

function refreshVoiceCefrSummary() {
  const card = document.querySelector('[data-cefr-summary]');
  if (!card) return;
  if (!learningSessionCurrent()) card.remove();
  else card.outerHTML = latestVoiceCefrCard();
}

window.addEventListener('storage', event => {
  if (event.key === null || event.key === 'lt:user' || event.key === 'lt:cloud-owner'
    || event.key === 'lt:' + learningKey(learningOwner, 'voice-cefr')) refreshVoiceCefrSummary();
});

function voiceCefrResultHtml(data) {
  if (isTouristUI() || !Object.hasOwn(data, 'cefr')) return '';
  const count = Number.isInteger(data.wordCount) && data.wordCount > 0 ? data.wordCount : 0;
  const speed = Number.isInteger(data.wordsPerMinute) && data.wordsPerMinute > 0 ? data.wordsPerMinute : 0;
  const stats = [count ? V(`${count} từ`, `${count} words`) : '', speed ? V(`${speed} từ/phút`, `${speed} words/min`) : ''].filter(Boolean);
  const metrics = stats.length ? `<p class="small muted mt-8">${stats.join(' · ')}</p>` : '';
  const estimate = voiceCefrSnapshot(data.cefr);
  const quotes = VOICE_CEFR_CRITERIA.map(key => data.cefr?.criteria?.[key]?.evidence?.[0]);
  if (!estimate || !quotes.every(quote => typeof quote === 'string' && quote.length >= 2 && quote.length <= 70)) {
    const hint = count && count < 30 ? V('Hãy thử nói dài hơn (ít nhất 30 từ).', 'Try speaking for longer (at least 30 words).') : '';
    return `<section class="card mt-16 voice-cefr" data-cefr-surface><h3>${V('Chưa đủ dữ liệu để ước lượng', 'Not enough data for an estimate')}</h3>
      ${voiceCefrRuler(null)}
      <p class="small">${hint || V('Bài này chưa có đủ câu để AI ước lượng. Góp ý phía trên vẫn dùng được.', 'This attempt did not have enough sentences for an estimate. The feedback above still applies.')}</p>${metrics}</section>`;
  }
  const lowest = VOICE_CEFR_CRITERIA.reduce((a, b) => VOICE_CEFR_BANDS.indexOf(estimate.criteria[a].band)
    <= VOICE_CEFR_BANDS.indexOf(estimate.criteria[b].band) ? a : b);
  return `<section class="card mt-16 voice-cefr" data-cefr-surface data-cefr-overview>
    <h3>${V('Ước lượng trình độ nói', 'Speaking estimate')}</h3>
    <p class="voice-cefr-range">${V('Khoảng', 'About')} ${voiceCefrRange(estimate.range)}</p>${voiceCefrRuler(estimate.range)}
    ${voiceCefrNotice()}${metrics}
    <p class="small mt-16">${V('Nên luyện trước:', 'Practise first:')} <b>${V(...voiceCefrCopy[lowest][0])}</b></p>
    <div class="voice-cefr-actions mt-8">
      <button class="btn" type="button" data-click="practiseVoiceCefr" data-arg="${lowest}">${V('Luyện tiếp', 'Practise next')}</button>
      <button class="btn white" type="button" data-click="openVoiceCefrDetails">${V('Vì sao?', 'Why this estimate?')}</button>
    </div></section>
    <section class="voice-cefr-details" data-cefr-surface data-cefr-details hidden>
      <h3 tabindex="-1">${V('Vì sao có ước lượng này?', 'Why this estimate?')}</h3>
      <p class="small muted mt-8">${V('Mỗi tiêu chí kèm một câu bạn đã nói.', 'Each criterion quotes one thing you said.')}</p>${voiceCefrNotice()}
      <ul class="voice-cefr-criteria mt-16">${VOICE_CEFR_CRITERIA.map((key, i) => `<li${key === lowest ? ' class="focus"' : ''}>
        <p class="voice-cefr-crit"><span>${V(...voiceCefrCopy[key][0])}</span><strong data-cefr-band>${estimate.criteria[key].band}</strong></p>
        <q lang="en">${esc(quotes[i])}</q>${key === lowest ? `<p class="small voice-cefr-tip">${icon('bulb', 'sm')} ${V(...voiceCefrCopy[key][1])}</p>` : ''}</li>`).join('')}</ul>
      <button class="btn white mt-16" type="button" data-click="backFromVoiceCefrDetails">${V('Về kết quả', 'Back to results')}</button>
    </section>`;
}

function openVoiceCefrDetails(ev, button) {
  const root = button.closest('#voice-practice'), details = root.querySelector('[data-cefr-details]');
  details.hidden = false;
  root.classList.add('voice-cefr-detail-open');
  root.closest('.sheet').setAttribute('aria-labelledby', 'voice-cefr-detail-title');
  const title = details.querySelector('h3');
  title.id = 'voice-cefr-detail-title';
  title.focus();
}

function closeVoiceCefrDetails(root) {
  root.classList.remove('voice-cefr-detail-open');
  root.querySelector('[data-cefr-details]').hidden = true;
  root.closest('.sheet').setAttribute('aria-labelledby', 'voice-title');
  root.querySelector('[data-click="openVoiceCefrDetails"]').focus();
}

function backFromVoiceCefrDetails(ev, button) {
  closeVoiceCefrDetails(button.closest('#voice-practice'));
}

function practiseVoiceCefr(key, ev, button) {
  if (!Object.hasOwn(voiceCefrCopy, key)) return;
  const root = button.closest('#voice-practice'), goal = root.querySelector('[data-voice-cefr-goal]');
  const [label, advice] = voiceCefrCopy[key];
  goal.textContent = `${V(...label)}. ${V(...advice)}`;
  goal.hidden = false;
  root.querySelector('[data-voice-record]').focus();
}
