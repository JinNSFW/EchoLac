'use strict';
// Practice feedback and conversation markup.

const srcTag = fact => `<span class="src ${fact ? 'fact' : ''}">${fact ? V('Từ tài liệu địa danh', 'From the landmark fact sheet') : V('Phản hồi theo quy tắc', 'Rule-based feedback')}</span>`;
const feedbackHtml = r => `<p class="good">${icon('check', 'sm')}<span>${esc(L(r.good))}</span></p>${r.fix
  ? `<div class="fixbox">${r.fix.better ? `<small>${V('Nên nói', 'Better')}</small><b>${esc(r.fix.better)}</b>` : ''}<p>${esc(L(r.fix.why))}</p></div>`
  : `<p class="small muted mt-8">${V('Không có gì cần sửa!', 'Nothing to fix!')}</p>`}${srcTag(false)}`;

function practiceHtml() {
  return `
    <div class="tutor-note reveal">${icon('bulb', 'sm')}<p>${V('Bài này dùng câu hỏi soạn sẵn và phản hồi theo quy tắc. Câu trả lời về địa danh dựa trên tài liệu của bài học.', 'This exercise uses scripted questions and rule-based feedback. Answers about the place come from the lesson fact sheet.')}</p></div>
    <div class="msgs" id="pmsgs" aria-live="polite"></div>
    <form class="say" onsubmit="event.preventDefault();sendAnswer()">
      <label class="sr" for="ans">${V('Câu trả lời của bạn', 'Your answer')}</label>
      <textarea id="ans" rows="1" disabled placeholder="${V('Trả lời bằng tiếng Anh…', 'Answer in English…')}" onkeydown="if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();sendAnswer()}"></textarea>
      <button class="send" id="send" disabled aria-label="${V('Gửi', 'Send')}">${icon('send', 'sm')}</button>
    </form>
    <div class="chips mt-8"><button class="chip" type="button" onclick="helpStart()">${icon('bulb', 'sm')} ${V('Gợi ý mở đầu', 'Help me start')}</button></div>
    <a class="btn soft mt-16" href="#practice/danang">${icon('book')} ${V('Luyện tập: Đà Nẵng', 'Practice: Da Nang')}</a>`;
}
