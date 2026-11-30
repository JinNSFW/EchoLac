'use strict';
// talk screen. Shared pieces live in components/.
VIEWS.talk = {
    render(id) {
      const s = scen(id === 'directions-review' ? 'directions' : id);
      return `
      <div class="talk">
        <div class="talk-top">
          <div class="topbar">
            <a class="icon-btn" href="#scenario/${s.id}" aria-label="${V('Thoát', 'Leave')}">${icon('left')}</a>
            <div class="grow"><h1>${L(s.name)}</h1><div class="who">${V('Đang nói chuyện với', 'Talking with')} ${s.persona.name} · ${L(s.persona)} · <span class="tag" id="talk-mode">${aiModeLabel(aiReady())}</span></div></div>
            <button class="icon-btn" data-click="talkSettings" aria-label="${V('Cài đặt giọng nói', 'Voice settings')}">${icon('sliders')}</button>
          </div>
          <div class="turns"><span id="turn-lbl"></span><div class="track light"><i id="turn-bar" data-style="width:0;background:var(--primary)"></i></div></div>
        </div>
        <div class="msgs" id="msgs" aria-live="polite"></div>
        <div class="dock">
          <div class="dock-row">
            <button class="side" data-click="helpMe"><span class="icon-btn">${icon('bulb')}</span>${V('Gợi ý', 'Help me')}</button>
            <button class="mic-btn" id="mic" data-click="aiMicTap" hidden disabled aria-label="${V('Nhấn để nói', 'Tap to speak')}">${icon('mic')}</button>
            <button class="btn sm" id="script-next" data-click="completeScriptedTurn" disabled>${V('Xong lượt', 'Done')}</button>
            <button class="side" data-click="toggleSubs"><span class="icon-btn" id="cc-btn" data-style="${S.settings.subs ? 'background:var(--navy);color:#fff' : ''}">${icon('cc')}</span>${V('Phụ đề', 'Subtitles')}</button>
          </div>
          <form class="row mt-8" id="ai-form" data-style="gap:8px" data-submit="aiSend" hidden>
            <input class="grow" id="ai-text" maxlength="400" autocomplete="off" aria-label="${V('Câu trả lời của bạn', 'Your reply')}" placeholder="${V('Gõ bằng tiếng Anh…', 'Type in English…')}">
            <button class="btn sm" id="ai-send" disabled>${V('Gửi', 'Send')}</button>
          </form>
          ${s.id === 'directions' ? `<form id="directions-grammar" class="mt-8" data-submit="checkDirectionsAgreement" hidden>
            <label for="directions-grammar-answer">${V('Kiểm tra ngữ pháp theo quy tắc · Gõ cả câu', 'Rule-based grammar check · Type the full sentence')}</label>
            <div class="row" data-style="gap:8px"><input class="grow" id="directions-grammar-answer" maxlength="40" autocomplete="off" placeholder="It ___ two lanes.">
              <button class="btn sm">${V('Kiểm tra', 'Check')}</button></div>
            <p id="directions-grammar-result" role="status"></p>
            <a class="link small" href="#tutor">${V('Mở Gia sư', 'Open Tutor')}</a>
          </form>` : ''}
          <div class="hint" id="mic-hint">${V('Đợi nhân vật nói xong…', 'Wait for your partner…')}</div>
          <div class="disclaimer">${id === 'directions-review'
            ? V('Bài chỉ đường dùng tình huống giả định.', 'This directions exercise uses a fictional setting.')
            : V('Nội dung của tình huống đang chờ giáo viên xác minh.', 'Scenario content is awaiting teacher review.')}</div>
        </div>
      </div>`;
    },
    mount: id => startTalk(id === 'directions-review' ? 'directions' : id, id === 'directions-review'),
  };
