'use strict';
// Tourist place detail. Group sessions are visible only to admins (RLS, 0008), so tourists see no people here.
VIEWS.spot = {
  render(id) {
    const back = `<a class="icon-btn" href="#discover" aria-label="${V('Quay lại', 'Back')}">${icon('left')}</a>`;
    if (S.connect.status !== 'ready') return `<div class="topbar">${back}<h1>${V('Địa điểm', 'Place')}</h1></div>${connectGate()}`;
    if (!approvedPlace(id)) return `<div class="topbar">${back}<h1>${V('Không tìm thấy', 'Not found')}</h1></div>
      <div class="card center" role="alert"><p>${V('Địa điểm này không nằm trong danh sách được duyệt.', 'This place is not on the approved list.')}</p><a class="btn white sm mt-16" href="#discover">${V('Về Khám phá', 'Back to Discover')}</a></div>`;
    return `
    <div class="topbar">${back}<h1>${placeName(id)}</h1></div>
    <section class="c-hero"><span class="c-photo">${locPhoto(id)}</span>${locCredit(id, true)}
      <p>${esc(L(loc(id)?.description) || '')}</p>
      <p class="tiny muted">${V('Thông tin công khai, ai cũng xem được.', 'Public information anyone can view.')}</p></section>
    ${judgeConnectNote()}${S.connect.pilot ? spotPilot(id) : notOpen(V('Kết nối với du khách', 'Connecting with tourists'), V('Cần xác minh danh tính du khách (sắp có). Hiện chỉ có buổi nhóm do quản trị viên EchoLạc giám sát.', 'Tourist identity verification is needed (coming soon). For now only admin-supervised group sessions exist.'))}
    ${S.connect.pilot?.gate === 'ready' ? '' : safetyNote()}`;
  },
  mount: () => connectMount(),
};

// Tourist screens are always English (uiLang() is 'en' for tourists), so plain strings are fine here.
function spotPilot(id) {
  if (S.connect.pilot.gate !== 'ready') return pilotGate(S.connect.pilot.gate);
  return `<section class="c-find"><h2>Meet a local guide here</h2>
    <p class="small muted">An adult learner approved by EchoLạc shows you around and practises English with you.</p>${safetyNote()}
    <button class="btn mt-16" data-click="findConnectGuides" data-arg="${esc(id)}">${icon('search', 'sm')} Find a guide</button>
    <div class="c-list mt-16" id="connect-guides" aria-live="polite"></div></section>`;
}

const guideCard = (s, id) => `<article class="c-req c-guide">
  <div class="c-ticket">${dateTile(s.starts_at)}<div class="c-ticket-body">
    <div class="c-ticket-head"><b>${esc(s.display_name || 'Local guide')}</b><span class="tag" title="English level set by an admin">${esc(s.level)}</span></div>
    <p class="small">${connectTime(s.starts_at)} (Vietnam time)</p>
    ${(s.interests || []).length ? `<p class="c-tags">${s.interests.map(k => `<span class="tag">${interestName(k)}</span>`).join('')}</p>` : ''}</div></div>
  <div class="c-actions"><button class="btn sm" data-click="openConnectRequest" data-args="${esc(JSON.stringify([s.id, id, s.display_name, s.starts_at]))}">Request this time</button>
    <button class="btn white sm c-safety" data-click="openReportBtn" data-u="${esc(s.student_id)}">${icon('shield', 'sm')} Report or block</button></div></article>`;

async function findConnectGuides(id, ev, btn) {
  const results = $('#connect-guides');
  btn.disabled = true;
  results.innerHTML = '<p class="c-state" role="status">Looking for guides with free time…</p>';
  try {
    const { c } = await connectClient();
    if (!c) throw new Error('offline');
    const data = cxRows(await c.rpc('connect_read', { p_location: id }));
    if (!results.isConnected) return;
    if (data.gate !== 'ready') { results.innerHTML = pilotGate(data.gate); return; }
    results.innerHTML = data.slots.length ? `<h3 class="c-group">${data.slots.length === 1 ? '1 free time' : `${data.slots.length} free times`}</h3>${data.slots.map(s => guideCard(s, id)).join('')}`
      : '<div class="card c-state"><p><b>No free times here yet.</b></p><p class="small muted">Guides add their free time each week. Check back later or try another place.</p><a class="btn white sm mt-8" href="#discover">See other places</a></div>';
  } catch { results.innerHTML = '<div class="card c-state" role="alert"><p><b>Could not load guides.</b></p><p class="small muted">Check your connection, then tap Find a guide again.</p></div>'; }
  finally { btn.disabled = false; }
}

function openConnectRequest(slot, place, name, at) {
  openSheet(`<form class="c-form" data-submit="submitConnectRequest" data-slot="${esc(slot)}" data-retry="${crypto.randomUUID()}">
    <h2 class="sheet-title">Request this time</h2>
    <div class="c-ticket">${dateTile(at)}<div class="c-ticket-body"><b>${esc(name || 'Local guide')}</b>
      <p class="small">${connectTime(at)} (Vietnam time)</p><p class="small muted">${icon('pin', 'sm')} ${placeName(place)}, 1 hour</p></div></div>
    <label>Message in English (optional)<textarea name="message" maxlength="300" rows="4" data-input="countConnectMessage" aria-describedby="c-msg-help"></textarea></label>
    <p class="small muted" id="c-msg-help"><span data-count>0</span>/300. Leave out phone numbers, emails and social handles. If a guide sends you contact details, report them.</p>
    <p class="small c-error" role="alert" data-result></p><button class="btn">${icon('send', 'sm')} Send request</button>
    <p class="tiny muted">The guide accepts or declines. You will see the answer in Connections.</p></form>`);
}

function countConnectMessage(ev, field) {
  field.form.querySelector('[data-count]').textContent = field.value.length;
}

async function submitConnectRequest(ev, form) {
  ev.preventDefault();
  const btn = form.querySelector('button'), field = form.elements.message;
  btn.disabled = true;
  field.readOnly = true;
  const r = await writeConnect('request', { id: form.dataset.slot, retry_id: form.dataset.retry, message: field.value });
  if (r.ok) { closeSheet(); location.hash = '#connections'; return; }
  btn.disabled = false;
  field.readOnly = false;
  form.querySelector('[data-result]').textContent = connectError(r.reasons[0]);
}
