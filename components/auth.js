'use strict';
// Shared onboarding fields, headings and the account status: anonymous, optionally with a linked email (X-01).

/* ================= Views ================= */
const field = (id, label, ico, type, ph, d, opts = {}) => `
  <div class="field reveal" data-style="--d:${d}ms"><label for="${id}">${label}</label>
    <div class="input-wrap">${icon(ico)}<input id="${id}" type="${type}" placeholder="${ph}" autocomplete="${opts.ac || 'off'}" ${opts.attrs || ''}>
      <span class="ok-badge" data-ok="${id}">${icon('check')}</span>
    </div>${opts.after || ''}</div>`;

const steps = n => `<div class="steps reveal" role="progressbar" aria-valuemin="1" aria-valuemax="2" aria-valuenow="${n}" aria-label="${V('Tiến trình', 'Progress')}"><span class="on"></span><span class="${n > 1 ? 'on' : ''}"></span><b>${V('Bước', 'Step')} ${n}/2</b></div>`;
const authHead = (title, sub, back = 'authBack') => `
  <div class="topbar reveal">
    <a class="icon-btn" href="#signup" data-click="${back}" aria-label="${V('Quay lại', 'Back')}">${icon('left')}</a>
    <div class="grow center"><h1 class="grad-title" data-style="font-size:26px">${title}</h1><p class="small muted mt-8" data-style="font-size:13px">${sub}</p></div>
    <button class="icon-btn" data-style="font-weight:700;font-size:13px" data-click="setLang" data-arg="${S.lang === 'vi' ? 'en' : 'vi'}" aria-label="${V('Switch to English', 'Chuyển sang tiếng Việt')}">${S.lang === 'vi' ? 'EN' : 'VI'}</button>
  </div>
  <div class="tile-3d logo-tile reveal zoom" data-style="--d:120ms">${LOGO()}</div>`;

/* ================= Anonymous account ================= */
// lib/cloud is optional: every call is guarded so the app stays local-only without it or its config.
const cloudReady = () => typeof canUseCloud === 'function' && canUseCloud();
const cloudId = () => (typeof cloudUserId === 'function' && cloudUserId()) || '';
const isSynced = () => typeof cloudProfileSynced === 'function' && cloudProfileSynced();
const acctStatus = () => `${isSynced()
  ? `<span class="tag green">${icon('check', 'sm')} ${V('Đã đồng bộ', 'Synced')}</span>`
  : `<span class="tag">${cloudId() ? V('Có thay đổi chưa đồng bộ', 'Changes not synced yet') : V('Chỉ lưu trên máy này', 'Saved on this device only')}</span>`}${cloudId() ? ` <span class="tiny muted">ID ${esc(cloudId().slice(0, 8))}</span>` : ''}`;
const deviceNote = () => `<div class="tutor-note mt-16 reveal">${icon('shield', 'sm')}<p>${S.user?.email
  ? V('XP, chuỗi học, bài đã hoàn thành và bài ngữ pháp chỉ lưu trong trình duyệt này. Trên máy khác, bạn có thể tải hồ sơ và các mục ôn đã đồng bộ.', 'XP, streaks, completed lessons and the grammar exercise stay in this browser. Another device can restore your synced profile and review items.')
  : V('Không cần email để bắt đầu. Gắn email trong Hồ sơ để có thể khôi phục hồ sơ và các mục ôn đã đồng bộ trên máy khác. XP, chuỗi học và tiến độ bài chỉ lưu trong trình duyệt này.',
    'No email needed to start. Linking an email can restore your synced profile and review items on another device. XP, streaks and lesson progress stay in this browser.')}</p></div>`;
// Linked email, or the "Add email" one-time-code form (components/email-otp.js) when cloud sync is on.
const emailRow = () => S.user.email
  ? `<div class="set-row"><span class="ic">${icon('mail')}</span><div class="grow"><div>Email</div><div class="tiny muted mt-8">${esc(S.user.email)}</div></div><span class="tag green">${icon('check', 'sm')} ${V('Đã gắn', 'Linked')}</span></div>`
  : cloudReady() && typeof otpBox === 'function' ? `<div class="set-row" data-style="display:block">${otpBox('link')}</div>` : '';
// Profile card: status, device warning, voice-upload consent (PRD §9, revocable here) and sign-out
const accountCard = () => {
  const voice = !!S.user.voiceConsentAt, voiceLbl = V('Cho phép gửi giọng nói tới máy chủ chấm điểm', 'Allow sending my voice to the scoring server');
  return `<section class="card reveal">
    <div class="set-row"><span class="ic">${icon('user')}</span><div class="grow"><div>${S.user.email ? V('Tài khoản email', 'Email account') : V('Tài khoản ẩn danh', 'Anonymous account')}</div><div id="acct-status" class="mt-8" role="status">${acctStatus()}</div></div></div>
    ${emailRow()}
    ${deviceNote()}
    <div class="set-row mt-16"><span class="ic">${icon('mic')}</span><div class="grow"><div>${voiceLbl}</div><div class="tiny muted mt-8">${V('Máy chủ đặt ngoài Việt Nam. Bản ghi chỉ dùng để chấm điểm, không được lưu. Tắt bất cứ lúc nào.', 'The server is outside Vietnam. Recordings are used only for scoring and are never stored. Turn off at any time.')}</div></div>
      <button id="acct-voice" class="toggle ${voice ? 'on' : ''}" data-click="toggleVoiceConsent" aria-label="${voiceLbl}" aria-pressed="${voice}"></button></div>
    <div class="set-row"><span class="ic" data-style="color:var(--danger)">${icon('logout')}</span><button id="signout-btn" class="grow" data-style="text-align:left;color:var(--danger);font-weight:600" data-click="signOut">${S.user.email ? V('Đăng xuất', 'Sign out') : V('Đăng xuất và xoá tiến độ trên máy', 'Sign out and clear local progress')}</button></div>
  </section>`;
};
// Handlers for data-click (CSP: no inline onclick). authHead's `back` names one of these.
function authBack(ev) { if (history.length > 1) { ev.preventDefault(); history.back(); } }
function authReload(ev) { ev.preventDefault(); location.reload(); }
function toggleVoiceConsent(ev, el) { return setVoiceConsent(el.getAttribute('aria-pressed') !== 'true'); }
