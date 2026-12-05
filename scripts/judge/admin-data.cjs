const { randomUUID } = require('node:crypto');

const now = () => new Date().toISOString();
const fail = message => { throw new Error(message); };

function seedAdmin() {
  const created_at = now();
  return {
    profiles: [
      { id: 'giaokhao', display_name: 'Giám khảo EchoLạc', role: 'student', age_group: 'adult', verification_status: 'verified', level: 'A2', created_at },
      { id: 'hocvien1', display_name: 'Học viên mẫu An', role: 'student', age_group: 'adult', verification_status: 'unverified', level: 'A1', created_at },
      { id: 'dukhach1', display_name: 'Du khách mẫu', role: 'tourist', age_group: 'adult', verification_status: 'verified', created_at },
    ],
    places: [{ id: 'han-market', name_vi: 'Chợ Hàn', name_en: 'Han Market' },
      { id: 'marble-mountains', name_vi: 'Ngũ Hành Sơn', name_en: 'Marble Mountains' }],
    pilot: { enabled: true, reviews: [{ id: 'giaokhao', approved: true }, { id: 'hocvien1', approved: false }, { id: 'dukhach1', approved: true }] },
    sessions: [],
    requests: [{ id: 'hen1', tourist_id: 'dukhach1', student_id: 'giaokhao', location_id: 'han-market', mode: 'one-to-one', status: 'pending', created_at }],
    reports: [{ id: 'bao-cao1', reporter_id: 'dukhach1', reported_id: 'giaokhao', request_id: 'hen1', reason: 'Báo cáo mẫu', status: 'open', created_at }],
    bookingDetails: { hen1: { starts_at: new Date(Date.now() + 864e5).toISOString(), reported_message: 'Hello, can we meet at the main entrance?' } },
    slots: [{ id: 'slot-mau', location_id: 'marble-mountains', student_id: 'giaokhao',
      starts_at: new Date(Math.ceil(Date.now() / 864e5) * 864e5 + 2 * 3600000).toISOString() }],
    interests: [], blocks: [], audit: [],
  };
}

const actions = {
  admin_set_learner(data, args) {
    const profile = data.profiles.find(row => row.id === args.p_user);
    if (!profile || !['verified', 'unverified', 'rejected'].includes(args.p_verification)
      || ![null, 'A1', 'A2', 'B1', 'B2', 'C1'].includes(args.p_level)
      || ![null, 'adult', 'minor'].includes(args.p_age_group)) fail('Thông tin hồ sơ không hợp lệ.');
    Object.assign(profile, { verification_status: args.p_verification, level: args.p_level, age_group: args.p_age_group });
    if (profile.verification_status !== 'verified' || profile.age_group !== 'adult'
      || (profile.role === 'student' && !['A2', 'B1', 'B2', 'C1'].includes(profile.level))) {
      const review = data.pilot.reviews.find(row => row.id === profile.id);
      if (review) review.approved = false;
    }
    return ['profiles', profile.id];
  },
  connect_admin(data, args) {
    if (typeof args.p_value !== 'boolean') fail('Trạng thái không hợp lệ.');
    if (args.p_action === 'enable') {
      data.pilot.enabled = args.p_value;
      return ['connect_settings'];
    }
    const profile = data.profiles.find(row => row.id === args.p_user);
    const review = data.pilot.reviews.find(row => row.id === args.p_user);
    if (args.p_action !== 'review' || !profile || !review) fail('Hồ sơ không có khai báo chờ duyệt.');
    if (args.p_value && (profile.age_group !== 'adult' || profile.verification_status !== 'verified'
      || (profile.role === 'student' && !['A2', 'B1', 'B2', 'C1'].includes(profile.level)))) {
      fail('Cần xác minh hồ sơ, nhóm tuổi 18+ và trình độ từ A2 đối với học viên.');
    }
    review.approved = args.p_value;
    return ['profiles', profile.id];
  },
  admin_create_session(data, args) {
    const { p_location, p_starts, p_ends, p_capacity } = args;
    const start = Date.parse(p_starts), end = Date.parse(p_ends);
    if (!data.places.some(row => row.id === p_location) || !(start >= Date.now() && end > start)
      || !Number.isInteger(p_capacity) || p_capacity < 1 || p_capacity > 50) fail('Kiểm tra lại địa điểm, thời gian và sức chứa.');
    const id = randomUUID();
    data.sessions.unshift({ id, location_id: p_location, starts_at: new Date(start).toISOString(),
      ends_at: new Date(end).toISOString(), capacity: p_capacity, status: 'scheduled' });
    return ['group_sessions', id];
  },
  admin_close_session(data, args) {
    const session = data.sessions.find(row => row.id === args.p_session && row.status === 'scheduled');
    if (!session) fail('Không tìm thấy buổi đang mở.');
    session.status = 'cancelled';
    for (const request of data.requests) {
      if (request.session_id === session.id && ['pending', 'accepted'].includes(request.status)) request.status = 'cancelled';
    }
    return ['group_sessions', session.id];
  },
  admin_resolve_report(data, args) {
    const report = data.reports.find(row => row.id === args.p_report && row.status !== 'closed');
    if (!report || !['reviewed', 'closed'].includes(args.p_status)) fail('Báo cáo hoặc trạng thái không hợp lệ.');
    report.status = args.p_status;
    return ['reports', report.id];
  },
};

function applyAction(data, name, args) {
  if (!Object.hasOwn(actions, name)) fail('Thao tác không có trong bản chấm thử.');
  const [target_table, target_id] = actions[name](data, args || {});
  data.audit.unshift({ created_at: now(), actor_id: 'admin-giamkhao', action: name, target_table, target_id, details: args });
  data.audit.splice(200);
}

module.exports = { seedAdmin, applyAction };
