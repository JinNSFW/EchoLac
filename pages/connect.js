'use strict';
// Student Connect: verification from the server (set by an admin), free time (public.availability), incoming requests.
const ELIGIBILITY_HELP = {
  eligible: ['Bạn có thể nhận yêu cầu tại địa điểm công khai đã duyệt.', 'You can take requests at approved public places.'],
  'awaiting-approval': ['Bạn dưới 18 tuổi: đợt thí điểm chỉ mở gặp du khách cho người từ 18 tuổi.', 'You are under 18: the pilot opens meetings with tourists only to people 18 or older.'],
  'not-eligible': ['Chờ quản trị viên EchoLạc xác minh tài khoản, trình độ (tối thiểu A2) và nhóm tuổi.', 'Wait for an EchoLạc admin to verify your account, level (A2 or higher) and age group.'],
};
async function toggleSlot(ev, btn) { btn.disabled = true; const r = await toggleAvailability(btn.dataset.l, btn.dataset.s); if (!r.ok) { btn.disabled = false; actFail(r); } }

VIEWS.connect = {
  render() {
    const me = S.connect.me, head = `<header class="c-head"><a class="link c-back" href="#profile">${icon('left', 'sm')} ${V('Về Hồ sơ', 'Back to Profile')}</a><h1>${V('Kết nối với du khách', 'Connect with tourists')}</h1>
      <p class="muted">${V('Hướng dẫn du khách tại địa điểm công khai và luyện tiếng Anh thật.', 'Guide tourists at public places and practise real English.')}</p>${judgeConnectNote()}</header>`;
    if (!me) return head + connectGate() + safetyNote();
    if (S.connect.pilot) return head + studentPilot(me) + safetyNote();
    const status = accountEligibility(serverAccount(me)).status;
    const incoming = S.connect.requests.filter(r => r.student_id === me.id);
    return `${head}
    <section class="card c-status" aria-labelledby="c-st">
      <div class="row between"><h2 id="c-st">${V('Trạng thái an toàn', 'Safety status')}</h2>${eligTag(me)}</div>
      <p class="small mt-8">${cLabel(VERIFY_NAMES, me.verification_status)}</p>
      <p class="small muted mt-8">${cLabel(ELIGIBILITY_HELP, status)}</p>
    </section>

    <div class="section-title"><span>${V('Lịch rảnh theo địa điểm', 'Free time by place')}</span></div>
    <p class="tiny muted">${V('Lịch được lưu trên máy chủ. Gặp 1-1 chưa mở trong đợt thí điểm; chỉ có buổi nhóm do quản trị viên giám sát.', 'Saved on the server. One-to-one meetings are not open in the pilot; only admin-supervised group sessions.')}</p>
    <div class="c-list">${S.connect.locations.map(l => `<section class="card c-avail" aria-label="${placeName(l.id)}"><b>${placeName(l.id)}</b>
      <div class="c-slots" role="group">${CONNECT_SLOTS.map(s => { const on = hasSlot(l.id, s); return `<button class="c-slot ${on ? 'on' : ''}" aria-pressed="${on}" data-k="slot-${esc(l.id)}-${s}" data-l="${esc(l.id)}" data-s="${s}" data-click="toggleSlot">${slotName(s)}</button>`; }).join('')}</div></section>`).join('')}</div>

    <div class="section-title"><span>${V('Yêu cầu đến', 'Incoming requests')}</span><span class="tiny muted">${incoming.filter(r => r.status === 'pending').length}</span></div>
    ${incoming.length ? `<div class="c-list">${incoming.map(r => requestRow(r, r.tourist_id, r.status === 'pending'
      ? `<button class="btn sm" data-click="answerConnectBtn" data-arg="accepted">${icon('check', 'sm')} ${V('Chấp nhận', 'Accept')}</button>
         <button class="btn white sm" data-click="answerConnectBtn" data-arg="declined">${V('Từ chối', 'Decline')}</button>
         <button class="btn white sm" data-u="${esc(r.tourist_id)}" data-r="${esc(r.id)}" data-click="openReportBtn">${V('Báo cáo hoặc chặn', 'Report or block')}</button>`
      : r.status === 'accepted' ? `<button class="btn white sm" data-click="answerConnectBtn" data-arg="cancelled">${V('Huỷ kết nối', 'Cancel connection')}</button>` : '')).join('')}</div>
      <p class="tiny muted mt-8">${V('Máy chủ kiểm tra lại điều kiện của cả hai bên ngay lúc chấp nhận.', 'The server checks both accounts again at the moment you accept.')}</p>`
      : `<div class="card center"><p class="muted">${V('Chưa có yêu cầu nào.', 'No requests yet.')}</p></div>`}
    ${safetyNote()}`;
  },
  mount: () => connectMount(),
};
function answerConnectBtn(decision, ev, btn) { return answerConnect(btn, decision); }
function openReportBtn(ev, btn) { return openReport(btn.dataset.u, btn.dataset.r); }

function studentPilot(me) {
  const { gate, slots, bookings, interests = [], push } = S.connect.pilot;
  if (gate !== 'ready') return pilotGate(gate) + closedConnectSafety();
  const incoming = bookings.filter(r => r.student_id === me.id);
  return `<p class="c-approved small">${icon('check', 'sm')} ${V('Admin đã duyệt khai báo 18+', 'An admin approved your 18+ declaration')}</p>
    ${incoming.length ? groupedRequests(incoming, 'tourist_id', r => bookingActions(r, true))
      : `<div class="card c-state"><p><b>${V('Chưa có yêu cầu nào.', 'No requests yet.')}</b></p><p class="small muted">${V('Thêm lịch rảnh bên dưới để du khách gửi yêu cầu.', 'Add your free time below so tourists can send requests.')}</p></div>`}
    ${push ? `<section class="card mt-16"><h2>${V('Thông báo yêu cầu mới', 'New request notifications')}</h2>
      <p class="small muted">${push.available ? V('Yêu cầu luôn hiện ở đây, kể cả khi bạn tắt thông báo đẩy.', 'Requests always appear here, even with push off.')
        : V('Bật Nhắc học để đăng ký thông báo trên trình duyệt này, rồi quay lại bật thông báo Kết nối.', 'Enable practice reminders to register a browser, then return to enable Connect notifications.')}</p>
      ${push.available || push.enabled ? `<button class="btn white sm mt-8" data-click="toggleConnectPush" aria-pressed="${push.enabled}">${push.enabled ? V('Tắt thông báo Kết nối', 'Turn off Connect notifications') : V('Bật thông báo Kết nối', 'Turn on Connect notifications')}</button>`
        : `<a class="btn white sm mt-8" href="#profile">${V('Mở Hồ sơ', 'Open Profile')}</a>`}</section>` : ''}
    <details class="card c-availability"><summary>${V('Đặt lịch rảnh', 'Set availability')}</summary>
    <form class="c-form" data-submit="submitConnectSlot">
      <label>${V('Địa danh', 'Place')}<select name="place" required><option value="">${V('Chọn địa danh', 'Choose a place')}</option>${S.connect.locations.map(l => `<option value="${esc(l.id)}">${placeName(l.id)}</option>`).join('')}</select></label>
      <label>${V('Ngày giờ bắt đầu (giờ Việt Nam)', 'Start time (Vietnam time)')}<input type="text" name="starts" required inputmode="numeric" maxlength="16" placeholder="dd/mm/yyyy hh:mm" autocomplete="off" data-input="maskDateTime"></label>
      <p class="small muted">${V('Cuộc hẹn kéo dài 1 giờ, trong khung 07:00–19:00.', 'Meetings last one hour, between 07:00 and 19:00.')}</p>
      <button class="btn">${V('Thêm khung giờ', 'Add time')}</button>
    </form>${slots.map(s => `<div class="c-slot-line"><span>${placeName(s.location_id)} · ${connectTime(s.starts_at)}</span><button class="btn white sm" data-click="removeConnectSlot" data-arg="${esc(s.id)}">${V('Bỏ giờ này', 'Remove')}</button></div>`).join('')}</details>
    <details class="card mt-16"><summary>${V('Sở thích hiển thị với du khách', 'Interests shown to visitors')}</summary><form class="c-form" data-submit="submitConnectInterests">
      ${CONNECT_INTERESTS.map(k => `<label class="c-choice"><input type="checkbox" name="interest" value="${k}"${interests.includes(k) ? ' checked' : ''}> ${interestName(k)}</label>`).join('')}
      <button class="btn">${V('Lưu sở thích', 'Save interests')}</button></form></details>`;
}

async function submitConnectSlot(ev, form) {
  ev.preventDefault();
  const btn = form.querySelector('button'), starts = parseDmy(form.elements.starts.value);
  if (!starts) return toast(V('Nhập ngày giờ dạng dd/mm/yyyy hh:mm, ví dụ 15/12/2026 09:00.', 'Enter the time as dd/mm/yyyy hh:mm, e.g. 15/12/2026 09:00.'));
  btn.disabled = true;
  const r = await writeConnect('slot-add', { location_id: form.elements.place.value, starts_at: starts });
  if (!r.ok) { btn.disabled = false; toast(connectError(r.reasons[0])); }
  else document.querySelector('.c-availability')?.setAttribute('open', '');
}

async function removeConnectSlot(id, ev, btn) {
  btn.disabled = true;
  const r = await writeConnect('slot-remove', { id });
  if (!r.ok) { btn.disabled = false; toast(connectError(r.reasons[0])); }
  else document.querySelector('.c-availability')?.setAttribute('open', '');
}

async function toggleConnectPush(ev, btn) {
  btn.disabled = true;
  if (!await setConnectPush(!S.connect.pilot.push.enabled)) { btn.disabled = false; toast(connectError('unverifiable')); }
}

async function submitConnectInterests(ev, form) {
  ev.preventDefault();
  const btn = form.querySelector('button');
  btn.disabled = true;
  const items = [...form.querySelectorAll('input:checked')].map(el => el.value);
  const r = await writeConnect('interests', { items });
  if (!r.ok) btn.disabled = false;
  toast(r.ok ? V('Đã lưu sở thích.', 'Interests saved.') : connectError(r.reasons[0]));
}
