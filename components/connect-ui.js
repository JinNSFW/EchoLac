'use strict';
// Shared Local Guide Connect markup and actions. Rules are enforced on the server; nothing here decides eligibility.

const CONNECT_SLOGAN = 'Learn Locally. Connect Globally.';
const ELIGIBILITY_NAMES = {
  eligible: ['Đủ điều kiện', 'Eligible'],
  'awaiting-approval': ['Đang chờ phê duyệt', 'Awaiting approval'],
  'not-eligible': ['Chưa đủ điều kiện kết nối offline', 'Not yet eligible to meet offline'],
};
const VERIFY_NAMES = { unverified: ['Chưa xác minh', 'Not verified'], verified: ['Quản trị viên đã xác minh', 'Verified by an admin'], rejected: ['Bị từ chối xác minh', 'Verification rejected'] };
const ROLE_NAMES = { student: ['Học sinh', 'Student'], tourist: ['Du khách', 'Tourist'] };
const AGE_NAMES = { adult: ['Từ 18 tuổi', '18 or older'], minor: ['Dưới 18 tuổi', 'Under 18'] };
const REQUEST_STATUS = { pending: ['Đang chờ', 'Pending'], accepted: ['Đã chấp nhận', 'Accepted'], declined: ['Đã từ chối', 'Declined'], cancelled: ['Đã huỷ', 'Cancelled'], blocked: ['Đã chặn', 'Blocked'] };
const REPORT_REASONS = [['unsafe', 'Hành vi không an toàn', 'Unsafe behaviour'], ['inappropriate', 'Nội dung không phù hợp', 'Inappropriate content'], ['spam', 'Spam hoặc lừa đảo', 'Spam or scam'], ['contact', 'Đòi thông tin liên lạc riêng', 'Asked for private contact details']];
const CONNECT_GATE = {
  idle: ['Đang tải dữ liệu Kết nối từ máy chủ…', 'Loading Connect from the server…'],
  'signed-out': ['Kết nối cần tài khoản EchoLạc đã đồng bộ và có mạng. Hãy tạo tài khoản và đồng ý điều khoản trước.', 'Connect needs a synced EchoLạc account and a network. Create an account and accept the terms first.'],
  offline: ['Bạn đang ngoại tuyến. Kết nối cần mạng để máy chủ kiểm tra điều kiện.', 'You are offline. Connect needs a network so the server can check eligibility.'],
  error: ['Chưa tải được dữ liệu Kết nối từ máy chủ.', 'Could not load Connect from the server.'],
};
const ACT_FAIL = { 'signed-out': CONNECT_GATE['signed-out'], offline: CONNECT_GATE.offline, error: ['Máy chủ từ chối hoặc không phản hồi. Chưa có gì thay đổi.', 'The server refused or did not answer. Nothing changed.'], denied: ['Bạn không có quyền làm việc này.', 'You are not allowed to do this.'] };

const cLabel = (map, k) => (Object.hasOwn(map, k) && Array.isArray(map[k]) ? V(...map[k]) : esc(String(k ?? '')));
const interestName = k => esc(L(CONNECT_INTEREST_NAMES[k]) || k);
const judgeConnectNote = () => judgeConnectRole() ? `<p class="small muted">${V('Bản chấm thử · đặt lịch và báo cáo với dữ liệu mẫu trên máy này.', 'Judging demo · bookings and reports use sample data on this device.')}</p>` : '';
const slotName = k => esc(L(CONNECT_SLOT_NAMES[k]) || k);
const placeName = id => { const p = approvedPlace(id); return esc(p ? V(p.name_vi, p.name_en) : L(loc(id)?.name) || id); };
const reasonsHtml = reasons => `<ul class="c-why" role="alert">${(reasons?.length ? reasons : ['unverifiable']).map(r => `<li>${cLabel(REASON_TEXT, r)}</li>`).join('')}</ul>`;
const actFail = r => toast(cLabel(ACT_FAIL, r?.why || 'error'));
const notOpen = (what, why) => `<div class="card c-gate">${icon('lock', 'sm')}<div><p><b>${what}: ${V('Chưa mở', 'Not open yet')}</b></p><p class="small muted">${why}</p></div></div>`;
const connectGate = () => (S.connect.status === 'ready' ? '' : `<div class="card c-gate" role="status"><p>${cLabel(CONNECT_GATE, S.connect.status)}</p>
  ${S.connect.status === 'idle' ? '' : `<button class="btn white sm mt-16" data-click="loadConnect" data-args="[true]">${icon('refresh', 'sm')} ${V('Thử lại', 'Try again')}</button>`}</div>`);
// policy.js reads the server profile only.
const serverAccount = me => (me ? { id: me.id, role: me.role, ageGroup: me.age_group, verified: me.verification_status === 'verified', level: me.level } : null);
const eligTone = s => (s === 'eligible' ? 'green' : s === 'not-eligible' ? '' : 'amber');
const eligTag = me => { const s = accountEligibility(serverAccount(me)).status; return `<span class="tag ${eligTone(s)}">${cLabel(ELIGIBILITY_NAMES, s)}</span>`; };
const locPhoto = id => { const l = loc(id); return l?.referenceImages?.[0]?.url
  ? `<img src="${esc(l.referenceImages[0].url)}" alt="" loading="lazy">`
  : l ? `<span class="c-ph" data-style="background:linear-gradient(145deg,${esc(l.bg[0])},${esc(l.bg[1])})">${img(l.icon)}</span>` : '<span class="c-ph"></span>'; };
// Commons photos carry author + licence; link only where nesting an <a> is valid (not inside a card link).
const locCredit = (id, link) => { const r = loc(id)?.referenceImages?.[0]; if (!r?.commonsUrl) return '';
  const t = V('Ảnh: ', 'Photo: ') + esc(r.author) + ' · ' + esc(r.license);
  return `<span class="c-credit tiny muted">${link ? `<a href="${esc(r.commonsUrl)}" target="_blank" rel="noopener noreferrer">${t}</a>` : t}</span>`; };
const personName = id => {
  const person = S.connect.people[id];
  return person?.role === 'tourist' ? V('Du khách', 'Guest') : esc(person?.display_name || V('Người dùng', 'User'));
};
// safe_profiles never returns minors, so a group request is shown only as a supervised session.
const requestWho = (r, otherId) => (r.mode === 'supervised-group' && !S.connect.people[otherId] ? V('Buổi nhóm có giám sát', 'Supervised group session') : personName(otherId));
// The date tile is the one memorable element of Connect: every slot, request and appointment leads with it.
const dateTile = at => {
  const d = new Date(at), part = o => esc(new Intl.DateTimeFormat(V('vi-VN', 'en-GB'), { ...o, timeZone: 'Asia/Ho_Chi_Minh' }).format(d));
  return Number.isNaN(d.getTime()) ? `<span class="c-date" aria-hidden="true">${icon('cal')}</span>`
    : `<span class="c-date" aria-hidden="true"><small>${V(`Thg ${part({ month: 'numeric' })}`, part({ month: 'short' }))}</small><b>${part({ day: 'numeric' })}</b><small>${part({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}</small></span>`;
};
const statusTag = r => `<span class="tag ${r.status === 'accepted' ? 'green' : r.status === 'pending' ? 'amber' : ''}">${r.status === 'expired' ? V('Hết hạn', 'Expired') : cLabel(REQUEST_STATUS, r.status)}</span>`;
const requestRow = (r, otherId, actions) => `
  <article class="c-req" data-req="${esc(r.id)}">
    <div class="c-ticket">${dateTile(r.starts_at || r.created_at)}<div class="c-ticket-body">
      <div class="c-ticket-head"><b>${r.starts_at && r.display_name ? esc(r.display_name) : requestWho(r, otherId)}</b>${statusTag(r)}</div>
      <p class="small">${r.starts_at ? `${connectTime(r.starts_at)} ${V('(giờ Việt Nam)', '(Vietnam time)')}` : (r.created_at ? esc(dmy(r.created_at)) : '')}</p>
      <p class="small muted">${icon('pin', 'sm')} ${placeName(r.location_id)}, ${r.mode === 'one-to-one' ? V('gặp 1-1', 'one-to-one') : V('nhóm có giám sát', 'supervised group')}</p></div></div>
    ${r.message ? `<p class="small c-message">${esc(r.message)}</p>` : ''}
    <div class="c-why-slot"></div>
    ${actions ? `<div class="c-actions">${actions}</div>` : ''}
  </article>`;
// Pending first, under its own heading, so the item that needs an answer is never below the fold.
const groupedRequests = (list, otherKey, actions) => {
  const group = (rows, title) => (rows.length ? `<section class="c-list"><h2 class="c-group">${title} <span class="tag">${rows.length}</span></h2>${rows.map(r => requestRow(r, r[otherKey], actions(r))).join('')}</section>` : '');
  // Upcoming soonest first, past meetings after them.
  const past = r => Date.parse(r.starts_at) < Date.now();
  const byTime = (a, b) => Number(past(a)) - Number(past(b)) || String(a.starts_at).localeCompare(String(b.starts_at)) * (past(a) ? -1 : 1);
  return group(list.filter(r => r.status === 'pending').sort(byTime), V('Chờ trả lời', 'Waiting for a reply'))
    + group(list.filter(r => r.status !== 'pending').sort(byTime), V('Cuộc hẹn', 'Meetings'));
};
const MEETING_RULES = [['pin', 'Chỉ gặp tại địa điểm công khai đã duyệt', 'Meet only at an approved public place'],
  ['clock', 'Từ 07:00 đến 19:00, giờ Việt Nam', 'Between 07:00 and 19:00, Vietnam time'], ['cal', 'Mỗi buổi gặp kéo dài 1 giờ', 'Each meeting lasts 1 hour']];
const safetyNote = () => `<aside class="c-note small" aria-label="${V('Quy tắc gặp mặt', 'Meeting rules')}">
  <ul class="c-rules">${MEETING_RULES.map(([i, vi, en]) => `<li>${icon(i, 'sm')} ${V(vi, en)}</li>`).join('')}
  <li>${icon('shield', 'sm')} ${V('Không chia sẻ vị trí chính xác, số điện thoại hay email.', 'Never share your exact location, phone number or email.')}</li></ul></aside>`;

function connectTime(at) {
  return esc(dmy(at, true));
}

function pilotGate(gate) {
  if (gate === 'ready') return '';
  const text = {
    'pilot-closed': V('Đợt thí điểm đang đóng.', 'The pilot is closed.'),
    'email-required': V('Hãy xác nhận email bằng mã OTP trong Hồ sơ.', 'Verify your email with a one-time code in Profile.'),
    'declare-adult': V('Kết nối dành cho người từ 18 tuổi. Gửi khai báo để admin xét duyệt.', 'Connect is for adults aged 18 and over. Submit your age declaration for review.'),
    'age-ineligible': V('Đợt thí điểm dành cho người từ 18 tuổi.', 'The pilot is for adults aged 18 and over.'),
    'level-below-minimum': V('Học viên cần trình độ A2 trở lên do admin đặt khi duyệt hồ sơ.', 'Learners need an admin-assigned level of A2 or above.'),
    'awaiting-review': V('Chờ admin duyệt điều kiện tham gia.', 'Wait for an admin to approve your eligibility.'),
  };
  const action = gate === 'declare-adult' ? `<button class="btn mt-8" data-click="declareConnectAdult">${V('Tôi xác nhận đã đủ 18 tuổi', 'I confirm I am 18 or older')}</button>`
    : gate === 'email-required' ? `<a class="btn mt-8" href="#profile">${V('Mở Hồ sơ', 'Open Profile')}</a>` : '';
  return `<section class="card c-gate">${icon('lock', 'sm')}<div><h2>${V('Chưa mở', 'Not open yet')}</h2><p>${text[gate] || V('Chưa kiểm tra được điều kiện.', 'Eligibility could not be checked.')}</p>${action}</div></section>`;
}

async function declareConnectAdult(ev, btn) {
  btn.disabled = true;
  const r = await writeConnect('declare', { adult: true });
  if (!r.ok) { btn.disabled = false; toast(connectError(r.reasons[0])); }
}

function connectError(reason) {
  const labels = {
    'contact-in-message': V('Bỏ thông tin liên hệ và liên kết khỏi lời nhắn.', 'Remove contact details and links from the message.'),
    'daily-limit': V('Hết lượt hôm nay.', 'You have reached today’s request limit.'),
    'pending-limit': V('Đã đủ số yêu cầu đang chờ.', 'You have reached the pending request limit.'),
    'appointment-limit': V('Đã đủ số cuộc hẹn.', 'You have reached the appointment limit.'),
    'slot-limit': V('Đã đủ số khung giờ rảnh.', 'You have reached the availability limit.'),
    'email-required': V('Cần xác nhận email.', 'Email verification is required.'),
    'age-ineligible': V('Kết nối dành cho người từ 18 tuổi.', 'Connect is for adults aged 18 and over.'),
    'awaiting-review': V('Tài khoản đang chờ duyệt.', 'Your account is awaiting approval.'),
    'session-invalid': V('Khung giờ này không còn khả dụng.', 'This time is no longer available.'),
    'outside-hours': V('Cuộc hẹn kéo dài một giờ. Chọn giờ bắt đầu từ 07:00 đến 18:00 giờ Việt Nam.', 'Meetings last one hour. Choose a start time from 07:00 to 18:00 Vietnam time.'),
    'already-reviewed': V('Bạn đã gửi kết quả cho cuộc hẹn này.', 'You already submitted an outcome for this meeting.'),
  };
  return labels[reason] || cLabel(REASON_TEXT, Object.hasOwn(REASON_TEXT, reason) ? reason : 'unverifiable');
}

function bookingActions(r, student) {
  const future = Date.parse(r.starts_at) > Date.now();
  const button = (status, label, primary = false) => `<button class="btn ${primary ? '' : 'white'} sm" data-click="answerConnectBtn" data-arg="${status}">${label}</button>`;
  return `${future && r.status === 'pending' && student ? button('accepted', V('Chấp nhận', 'Accept'), true) + button('declined', V('Từ chối', 'Decline')) : ''}
    ${future && (r.status === 'accepted' || (r.status === 'pending' && !student)) ? button('cancelled', V('Hủy', 'Cancel')) : ''}
    ${r.can_review ? `<form class="c-review" data-submit="submitConnectReview"><label>${V('Đánh giá buổi gặp', 'Rate this meeting')}
      <select name="rating" required><option value="">${V('Chọn kết quả', 'Choose an outcome')}</option>${[5,4,3,2,1].map(n => `<option value="${n}">${n}/5</option>`).join('')}
        <option value="no-show">${V('Bên kia không đến · Gửi báo cáo', 'Other person did not show up · Send report')}</option></select></label>
      <button class="btn sm">${V('Gửi', 'Submit')}</button></form>` : ''}
    ${student && r.status === 'accepted' && Date.parse(r.starts_at) + 3600000 <= Date.now() ? `<a href="#tutor/connect-review" class="btn white sm">${V('Ôn lại 3 câu với Gia sư', 'Review three sentences with Tutor')}</a>` : ''}
    ${connectSafetyButton(r.id)}`;
}

async function submitConnectReview(ev, form) {
  ev.preventDefault();
  const btn = form.querySelector('button');
  btn.disabled = true;
  const id = form.closest('[data-req]').dataset.req, outcome = form.elements.rating.value;
  const r = await writeConnect('review', outcome === 'no-show' ? { id, outcome } : { id, rating: Number(outcome) });
  if (!r.ok) btn.disabled = false;
  toast(r.ok ? (outcome === 'no-show' ? V('Đã báo cáo vắng mặt.', 'No-show report sent.') : V('Đã gửi đánh giá.', 'Rating sent.')) : connectError(r.reasons[0]));
}

function connectSafetyButton(id, canReportNoShow = false) {
  return `<button class="btn white sm c-safety" data-click="openConnectSafety" data-args="${esc(JSON.stringify([id, canReportNoShow]))}">${icon('shield', 'sm')} ${V('Báo cáo hoặc chặn', 'Report or block')}</button>`;
}

function closedConnectSafety() {
  const entries = S.connect.pilot?.safety || [];
  if (!entries.length) return '';
  return `<section class="c-list mt-16"><h2 class="c-group">${V('Cuộc hẹn trước đây', 'Past meetings')}</h2>
    <p class="small muted">${V('Bạn vẫn có thể báo cáo hoặc chặn người đã hẹn với bạn.', 'You can still report or block someone you had a meeting with.')}</p>
    ${entries.map(r => `<article class="c-req"><div class="c-ticket">${dateTile(r.starts_at)}<div class="c-ticket-body">
    <b>${placeName(r.location_id)}</b><p class="small muted">${connectTime(r.starts_at)}</p></div></div>
    <div class="c-actions">${connectSafetyButton(r.id, r.can_report_no_show === true)}</div></article>`).join('')}</section>`;
}

function openConnectSafety(id, canReportNoShow) {
  const action = (kind, reason, label) => `<button class="btn white" data-click="submitConnectSafety" data-args="${esc(JSON.stringify([kind, id, reason]))}">${label}</button>`;
  openSheet(`<h2 class="sheet-title">${V('Báo cáo hoặc chặn', 'Report or block')}</h2>
    <p class="small muted mt-8">${V('Chọn lý do để người kiểm duyệt xem xét, hoặc chặn người này.', 'Choose a reason for a moderator to review, or block this person.')}</p><div class="c-sheet-list mt-16">
    ${REPORT_REASONS.map(([k, vi, en]) => action('report', k, V(vi, en))).join('')}
    ${canReportNoShow ? action('report', 'no-show', V('Bên kia không đến', 'Other person did not show up')) : ''}
    ${action('block', null, V('Chặn người này', 'Block this person'))}</div>`);
}

async function submitConnectSafety(action, id, reason, ev, btn) {
  btn.disabled = true;
  if (!await connectSafety(action, id, reason)) { btn.disabled = false; return toast(connectError('unverifiable')); }
  closeSheet();
  toast(action === 'block' ? V('Đã chặn.', 'Blocked.') : V('Đã gửi báo cáo.', 'Report sent.'));
}

// Re-render in place: keep scroll and keyboard focus.
function rerender() {
  const y = scrollY, k = document.activeElement?.dataset?.k;
  route(); scrollTo(0, y);
  if (k) $(`[data-k="${k}"]`)?.focus();
}
function showWhy(el, reasons) { const slot = el.closest('[data-req], .c-card')?.querySelector('.c-why-slot'); if (slot) slot.innerHTML = reasonsHtml(reasons); }

async function answerConnect(btn, decision) {
  btn.disabled = true;
  const r = await respondConnect(btn.closest('[data-req]').dataset.req, decision);
  if (!r.ok) { btn.disabled = false; return S.connect.pilot ? toast(connectError(r.reasons[0])) : r.why && r.why !== 'error' ? actFail(r) : showWhy(btn, r.reasons); }
  toast(cLabel(REQUEST_STATUS, decision));
}
async function blockConnect(id) {
  closeSheet();
  const r = await blockPerson(id);
  r.ok ? toast(V('Đã chặn. Người này không thể kết nối với bạn.', 'Blocked. This person can no longer connect with you.')) : actFail(r);
}
function openReport(id, requestId = '') {
  openSheet(`<h2 class="sheet-title">${V('Báo cáo người dùng', 'Report user')}</h2>
    <p class="small muted">${V('Báo cáo được gửi tới máy chủ để người kiểm duyệt xem xét.', 'Reports go to the server for a moderator to review.')}</p>
    <div class="c-sheet-list mt-16">${REPORT_REASONS.map(([k, vi, en]) => `<button class="btn white" data-u="${esc(id)}" data-r="${esc(requestId)}" data-click="sendReport" data-args="${esc(JSON.stringify([id, requestId, k]))}">${V(vi, en)}</button>`).join('')}
    <button class="btn" data-click="blockConnect" data-arg="${esc(id)}">${icon('shield', 'sm')} ${V('Chặn người này', 'Block this person')}</button></div>`);
}
async function sendReport(id, requestId, reason) {
  closeSheet();
  const r = await reportPerson(id, requestId, reason);
  r.ok ? toast(V('Đã gửi báo cáo. Cảm ơn bạn.', 'Report sent. Thank you.')) : actFail(r);
}
async function pickConnectRole(role) { const r = await chooseRole(role); if (!r.ok) actFail(r); }

/* ---- Profile cards: role and Safety & privacy, read from the server ---- */
function connectProfileCards() {
  const me = S.connect.me;
  if (!me) return `<div class="section-title"><span>${V('Kết nối', 'Connect')}</span></div>${connectGate()}`;
  const choose = canChooseRole(me), blocked = S.connect.blocks;
  return `
  <div class="section-title"><span>${V('Vai trò', 'Role')}</span></div>
  <section class="card">
    <p class="c-slogan">${CONNECT_SLOGAN}</p>
    ${choose ? `<div class="seg mt-8" role="group" aria-label="${V('Vai trò', 'Role')}">${['student', 'tourist'].map(k => `<button class="${me.role === k ? 'on' : ''}" aria-pressed="${me.role === k}" data-k="role-${k}" data-click="pickConnectRole" data-arg="${k}">${cLabel(ROLE_NAMES, k)}</button>`).join('')}</div>
      <p class="tiny muted mt-8">${V('Chọn một lần. Sau khi được xác minh, vai trò được khoá.', 'Choose once. Once you are verified, your role is locked.')}</p>`
      : `<p class="mt-8"><b>${cLabel(ROLE_NAMES, me.role)}</b></p><p class="tiny muted">${V('Vai trò do quản trị viên và máy chủ xác nhận.', 'Your role is confirmed by an admin and the server.')}</p>`}
  </section>
  <div class="section-title"><span>${V('An toàn & quyền riêng tư', 'Safety & privacy')}</span>${S.connect.pilot ? '' : eligTag(me)}</div>
  <section class="card">
    ${S.connect.pilot ? `<div class="set-row"><span class="grow">${V('Kết nối', 'Connect')}</span><b>${S.connect.pilot.gate === 'ready' ? V('Admin đã duyệt khai báo 18+', 'An admin approved your 18+ declaration') : V('Chưa mở', 'Not open yet')}</b></div>` : `
    <div class="set-row"><span class="grow">${V('Xác minh', 'Verification')}</span><b>${cLabel(VERIFY_NAMES, me.verification_status)}</b></div>
    <div class="set-row"><span class="grow">${V('Nhóm tuổi', 'Age group')}</span><b>${me.age_group ? cLabel(AGE_NAMES, me.age_group) : V('Quản trị viên chưa xác nhận', 'Not confirmed by an admin')}</b></div>`}
    <div class="set-row" data-style="display:block"><span>${V('Đã chặn', 'Blocked')}</span>
      <p class="small muted mt-8">${blocked.length ? (S.connect.pilot ? V(`Đã chặn ${blocked.length} tài khoản.`, `${blocked.length} blocked accounts.`) : blocked.map(personName).join(', ')) : V('Chưa chặn ai.', 'Nobody blocked.')}</p></div>
    ${safetyNote()}
  </section>`;
}
