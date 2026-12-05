const { randomUUID } = require('node:crypto');

const roles = { student: 'giaokhao', tourist: 'dukhach1' };
const result = (ok, reason) => ({ ok, reason });
const participant = (booking, uid) => booking.student_id === uid || booking.tourist_id === uid;
const blocked = (data, a, b) => data.blocks.some(row => (row.blocker_id === a && row.blocked_id === b)
  || (row.blocker_id === b && row.blocked_id === a));
const future = at => Date.parse(at) > Date.now();
const startsAt = (data, row) => data.bookingDetails[row.id]?.starts_at;
const open = row => ['pending', 'accepted'].includes(row.status);
const interests = ['history', 'food', 'architecture', 'crafts', 'nature', 'festivals'];
const reportReasons = ['unsafe', 'inappropriate', 'spam', 'contact', 'no-show'];

function gate(data, uid) {
  if (!data.pilot.enabled) return 'pilot-closed';
  const profile = data.profiles.find(row => row.id === uid);
  if (profile?.age_group !== 'adult') return 'age-ineligible';
  if (profile.role === 'student' && !['A2', 'B1', 'B2', 'C1'].includes(profile.level)) return 'level-below-minimum';
  return profile.verification_status === 'verified' && data.pilot.reviews.some(row => row.id === uid && row.approved)
    ? 'ready' : 'awaiting-review';
}

function connectRead(data, uid, place) {
  const status = gate(data, uid);
  const bookings = data.requests.filter(row => participant(row, uid)).map(row => ({
    ...row, starts_at: startsAt(data, row), message: data.bookingDetails[row.id]?.message,
    can_review: row.status === 'accepted' && Date.parse(startsAt(data, row)) + 3600000 <= Date.now() && !row.ratings?.[uid],
  }));
  const slots = (data.slots || []).filter(slot => future(slot.starts_at) && (place
    ? slot.location_id === place && slot.student_id !== uid && gate(data, slot.student_id) === 'ready'
      && !blocked(data, uid, slot.student_id) && !data.requests.some(row => row.slot_id === slot.id && open(row))
    : slot.student_id === uid));
  return { gate: status, slots: status === 'ready' ? slots.map(slot => {
    const { display_name, level } = data.profiles.find(row => row.id === slot.student_id);
    return { ...slot, display_name, level, interests: data.interests || [] };
  }) : [], bookings, safety: bookings, interests: data.interests || [] };
}

function safety(data, uid, action, bookingId, reason, guideId) {
  const booking = data.requests.find(row => row.id === bookingId && participant(row, uid));
  const guide = !bookingId && uid === roles.tourist && guideId === roles.student ? guideId : null;
  if (!booking && !guide) return result(false);
  const other = booking ? (booking.student_id === uid ? booking.tourist_id : booking.student_id) : guide;
  const created_at = new Date().toISOString();
  if (action === 'report' && reportReasons.includes(reason)) {
    const detail = data.bookingDetails[booking?.id];
    if (detail?.message) detail.reported_message = detail.message;
    data.reports.unshift({ id: randomUUID(), reporter_id: uid, reported_id: other, request_id: booking?.id || null, reason, status: 'open', created_at });
  } else if (action === 'block') {
    if (!data.blocks.some(row => row.blocker_id === uid && row.blocked_id === other)) {
      data.blocks.unshift({ blocker_id: uid, blocked_id: other, created_at });
    }
    for (const row of data.requests) {
      if (participant(row, uid) && participant(row, other) && open(row)) row.status = 'blocked';
    }
  } else return result(false);
  return result(true);
}

function write(data, uid, action, input) {
  const status = gate(data, uid);
  if (status !== 'ready') return result(false, status);
  const student = uid === roles.student;
  data.slots ||= [];
  if (action === 'slot-add' && student) {
    const at = Date.parse(input.starts_at);
    const hour = new Date(at + 7 * 3600000).getUTCHours();
    const min = new Date(at + 7 * 3600000).getUTCMinutes();
    if (!future(input.starts_at) || !data.places.some(place => place.id === input.location_id)) return result(false, 'session-invalid');
    if (hour < 7 || hour > 18 || (hour === 18 && min !== 0)) return result(false, 'outside-hours');
    if (data.slots.filter(slot => future(slot.starts_at)).length >= 14) return result(false, 'slot-limit');
    if (data.slots.some(slot => slot.student_id === uid && Math.abs(Date.parse(slot.starts_at) - at) < 3600000)) return result(false, 'session-invalid');
    data.slots.push({ id: randomUUID(), student_id: uid, location_id: input.location_id, starts_at: new Date(at).toISOString() });
  } else if (action === 'slot-remove' && student) {
    if (data.requests.some(row => row.slot_id === input.id && open(row))) return result(false, 'session-invalid');
    data.slots = data.slots.filter(slot => !(slot.id === input.id && slot.student_id === uid));
  } else if (action === 'interests' && student && Array.isArray(input.items)) {
    data.interests = [...new Set(input.items.filter(item => interests.includes(item)))];
  } else if (action === 'request' && !student) {
    if (typeof input.retry_id !== 'string' || !input.retry_id) return result(false);
    if (data.requests.some(row => row.tourist_id === uid && row.retry_id === input.retry_id)) return result(true);
    const slot = data.slots.find(row => row.id === input.id && future(row.starts_at));
    if (!slot || gate(data, slot.student_id) !== 'ready' || blocked(data, uid, slot.student_id)
      || data.requests.some(row => row.slot_id === slot.id && open(row))) return result(false, 'session-invalid');
    const message = String(input.message || '').trim().slice(0, 300);
    if (/@|\b(?:https?:|www\.|zalo\b)|(?:\d[\s.()+-]*){7}/i.test(message)) return result(false, 'contact-in-message');
    const id = randomUUID();
    data.requests.unshift({ id, slot_id: slot.id, retry_id: input.retry_id, tourist_id: uid, student_id: slot.student_id,
      location_id: slot.location_id, mode: 'one-to-one', status: 'pending', created_at: new Date().toISOString() });
    data.bookingDetails[id] = { starts_at: slot.starts_at, message };
  } else if (action === 'respond') {
    const row = data.requests.find(row => row.id === input.id && participant(row, uid));
    if (!row || !future(startsAt(data, row)) || !open(row)) return result(false, 'session-invalid');
    const decision = input.decision;
    const canAccept = student && row.status === 'pending' && ['accepted', 'declined'].includes(decision);
    const canCancel = decision === 'cancelled' && (!student || row.status === 'accepted');
    if ((!canAccept && !canCancel) || (decision === 'accepted' && (blocked(data, row.student_id, row.tourist_id) || gate(data, row.tourist_id) !== 'ready'))) return result(false);
    row.status = decision;
  } else if (action === 'review') {
    const row = data.requests.find(row => row.id === input.id && participant(row, uid) && row.status === 'accepted');
    if (!row || !(Date.parse(startsAt(data, row)) + 3600000 <= Date.now()) || row.ratings?.[uid]) return result(false, 'already-reviewed');
    if (input.outcome !== 'no-show' && ![1, 2, 3, 4, 5].includes(input.rating)) return result(false);
    row.ratings = { ...row.ratings, [uid]: input.rating || input.outcome };
    if (input.outcome === 'no-show') return safety(data, uid, 'report', row.id, 'no-show');
  } else return result(false);
  return result(true);
}

async function demoConnect(req, res, store) {
  const origin = 'http://127.0.0.1:4173';
  const send = (status, payload) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(payload));
  };
  if (req.method !== 'POST' || req.headers.origin !== origin || req.headers['content-type'] !== 'application/json') return send(403, {});
  try {
    let text = '';
    for await (const chunk of req) {
      text += chunk;
      if (text.length > 8192) return send(413, {});
    }
    const { role, name, args = {} } = JSON.parse(text);
    if (!Object.hasOwn(roles, role)) return send(400, {});
    const uid = roles[role], data = store.getData();
    if (name === 'state') {
      const pilot = connectRead(data, uid);
      return send(200, { data: { status: 'ready', me: data.profiles.find(row => row.id === uid), pilot, locations: data.places,
        availability: [], requests: pilot.bookings, blocks: data.blocks.filter(row => row.blocker_id === uid).map(row => row.blocked_id),
        people: Object.fromEntries(data.profiles.filter(row => row.id !== 'hocvien1').map(row => [row.id, row])) } });
    }
    const handlers = {
      connect_read: () => connectRead(data, uid, args.p_location),
      connect_write: () => store.transact(next => write(next, uid, args.p_action, args.p_data || {})),
      connect_safety: () => store.transact(next => safety(next, uid, args.p_action, args.p_request, args.p_reason)),
      judge_guide_safety: () => store.transact(next => safety(next, uid, args.action, args.requestId, args.reason, args.guideId)),
    };
    if (!Object.hasOwn(handlers, name)) return send(400, { error: { message: 'Thao tác này cần dịch vụ trực tuyến.' } });
    return send(200, { data: handlers[name]() });
  } catch {
    return send(400, { error: { message: 'Yêu cầu Connect demo không hợp lệ.' } });
  }
}

module.exports = { demoConnect };
