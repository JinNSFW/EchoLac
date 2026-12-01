'use strict';
// tutor screen. Shared pieces live in components/.
VIEWS.tutor = {
    render(mode) {
      if (mode === 'connect-review') return connectTutorReview();
      const open = S.errors.filter(e => e.status === 'open' && !e.reviewed), mastered = S.errors.filter(e => e.status === 'mastered');
      const cats = [...new Set(S.errors.map(e => e.cat))];
      const first = open[0];
      return `
      <div class="topbar reveal">
        <a class="icon-btn" href="#home" aria-label="${V('Quay lại', 'Back')}">${icon('left')}</a>
        <div class="grow"><h1>${V('Gia sư', 'Tutor')}</h1><p class="small muted">${V('Luyện phát âm và xem các mục đã lưu từ bài luyện.', 'Practise pronunciation and review saved exercise items.')}</p></div>
        <div class="stats-mini"><span data-style="color:var(--lantern-b)">${img('fire')} ${streakNow()}</span></div>
      </div>
      ${tutorSay(first ? V(`Bạn có <b>${open.length}</b> mục cần luyện. Bắt đầu với “<b>${esc(first.word)}</b>” nhé — chỉ mất 1 phút thôi!`, `You have <b>${open.length}</b> items to practise. Let’s start with “<b>${esc(first.word)}</b>” — it takes one minute!`) : V('Chưa có từ cần luyện lại. Hãy thử bài chấm phát âm bên dưới.', 'No words to review yet. Try the pronunciation check below.'), 60)}
      <div class="stat3 mt-24">
        <div class="card reveal"><b data-style="color:var(--lantern-b)">${open.length}</b><span>${V('Cần luyện', 'To practise')}</span></div>
        <div class="card reveal" data-style="--d:60ms"><b>${mastered.filter(e => e.days.at(-1) <= day(3)).length}</b><span>${V('Ôn hôm nay', 'Review today')}</span></div>
        <div class="card reveal" data-style="--d:120ms"><b data-style="color:var(--success)">${mastered.length}</b><span>${V('Thành thạo', 'Mastered')}</span></div>
      </div>
      <div class="chips mt-24 reveal">
        <button class="chip ${S.tutorCat === 'all' ? 'active' : ''}" data-click="setTutorCat" data-arg="all">${V('Tất cả', 'All')}</button>
        ${cats.map(c => `<button class="chip ${S.tutorCat === c ? 'active' : ''}" data-click="setTutorCat" data-arg="${c}">${L(ERR_CAT[c])}</button>`).join('')}
      </div>
      <div class="mt-8" id="tq">${tutorList()}</div>
      ${pronCardHtml()}
      <section class="card reveal mt-24" id="gc-tutor-card" aria-labelledby="gc-tutor-h">
        <h2 id="gc-tutor-h" class="tutor-card-h">${V('Kiểm tra câu', 'Check a sentence')}</h2>
        <p class="small muted mt-8">${V('Gõ một câu tiếng Anh. Chỗ sai sẽ được gạch chân.', 'Type an English sentence. Mistakes get underlined.')}</p>
        <textarea class="gc-text mt-8" id="gc-tutor-text" lang="en" rows="2" maxlength="300" aria-labelledby="gc-tutor-h" placeholder="She go to school yesterday."></textarea>
        ${gcBoxHtml('tutor', '#gc-tutor-text')}
      </section>
      <section class="card reveal mt-24" aria-labelledby="uw-h">
        <h2 id="uw-h" class="tutor-card-h">${V('Thêm từ của bạn', 'Add your own word')}</h2>
        <form class="row mt-8" data-style="gap:8px" data-submit="tutorAddWord">
          <span class="input-wrap grow" data-style="height:48px"><input id="uw-q" type="text" maxlength="40" autocomplete="off" autocapitalize="none" spellcheck="false" lang="en" placeholder="${V('Một từ tiếng Anh', 'An English word')}" aria-label="${V('Từ muốn thêm', 'Word to add')}"></span>
          <button class="btn white sm" id="uw-go" type="submit">${icon('search', 'sm')} ${V('Tra từ', 'Look up')}</button>
        </form>
      </section>
      ${dictCardHtml()}
      ${open.length ? '' : `<a class="btn mt-24 reveal" href="#roleplay">${icon('chat')} ${V('Đi trò chuyện', 'Start a conversation')}</a>`}`;
    },
    mount(mode) { if (mode !== 'connect-review') return pronCardMount(); },
  };

function connectTutorReview() {
  return `<div class="topbar"><a class="icon-btn" href="#connect" aria-label="${V('Về Kết nối', 'Back to Connect')}">${icon('left')}</a><h1>${V('Ôn lại sau buổi gặp', 'Review your meeting')}</h1></div>
  <div class="c-list"><p>${V('Chọn tối đa ba câu tiếng Anh từ nhật ký của bạn. Bỏ tên và thông tin liên hệ trước khi gửi kiểm tra.', 'Choose up to three English sentences from your notes. Remove names and contact details before checking.')}</p>
  ${[1,2,3].map(n => `<section class="card"><label for="connect-review-${n}">${V('Câu', 'Sentence')} ${n}</label>
    <textarea class="gc-text" id="connect-review-${n}" lang="en" rows="2" maxlength="300"></textarea>${gcBoxHtml(`connect-${n}`, `#connect-review-${n}`)}</section>`).join('')}</div>`;
}
// 'Thêm từ của bạn' reuses the dictionary card: its result carries the '+ Thêm vào ôn tập' button (components/dict-lookup.js).
function tutorAddWord(ev) {
  ev.preventDefault();
  const q = $('#dict-q');
  if (!q) return;
  q.value = $('#uw-q').value;
  dictSearch(ev);
  $('#dict-out').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
}
