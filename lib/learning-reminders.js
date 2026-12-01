'use strict';
// Web Push is available after both browser support and the server scheduler are confirmed.
const reminderPreference = () => store.get('learning-reminder', null);
const reminderRegistration = async () => (await navigator.serviceWorker?.getRegistration()) || null;

async function reminderRequest(body) {
  const account = learningId;
  const user = await ensureSession();
  const client = user && await cloudClient();
  const session = client && (await client.auth.getSession()).data?.session;
  if (account !== learningId || !learningSessionCurrent() || !session?.access_token || session.user?.id !== cloudUserId()) throw new Error('auth');
  const res = await fetch(CLOUD.url + '/functions/v1/reminders', {
    method: 'POST', signal: AbortSignal.timeout(6000),
    headers: { Authorization: 'Bearer ' + session.access_token, apikey: CLOUD.key, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(typeof data?.error === 'string' ? data.error : 'setup');
  return data;
}

function reminderPublicBytes(key) {
  if (typeof key !== 'string' || !/^[A-Za-z0-9_-]{87}$/.test(key)) throw new Error('setup');
  const bytes = Uint8Array.from(atob(key.replaceAll('-', '+').replaceAll('_', '/') + '='), char => char.charCodeAt(0));
  if (bytes[0] !== 4) throw new Error('setup');
  return bytes;
}

function reminderSettingsHtml() {
  const preference = reminderPreference(), time = preference?.time;
  return `<div class="set-row" data-style="display:block" id="reminders-settings">
    <div class="row"><span class="ic">${icon('bell')}</span><b>${V('Nhắc học', 'Study reminders')}</b></div>
    <form class="row mt-8" data-style="gap:8px" id="reminder-form" data-submit="togglePracticeReminder">
      <label for="reminder-time">${V('Giờ trên thiết bị', 'Device time')}</label>
      <input type="time" id="reminder-time" required value="${/^\d{2}:\d{2}$/.test(time || '') ? time : '19:00'}" disabled>
      <button class="btn sm" id="reminder-enable" type="submit" disabled>${V('Bật nhắc học', 'Enable reminders')}</button>
      <button class="btn white sm" id="reminder-disable" type="button" data-click="disablePracticeReminder" hidden>${V('Tắt', 'Turn off')}</button>
    </form>
    <p class="small muted mt-8" id="reminder-status" role="status">${V('Đang kiểm tra thông báo đẩy…', 'Checking push notifications…')}</p>
  </div>`;
}

const reminderStatus = (root, message) => { if (root?.isConnected) root.querySelector('#reminder-status').textContent = message; };

async function mountPracticeReminder() {
  const root = $('#reminders-settings');
  if (!root) return;
  const form = root.querySelector('form'), time = root.querySelector('#reminder-time');
  const enable = root.querySelector('#reminder-enable'), disable = root.querySelector('#reminder-disable');
  if (!form || !time || !enable || !disable) return;
  delete form.dataset.key;
  enable.disabled = time.disabled = true;
  const pref = reminderPreference();
  disable.hidden = !pref;
  try {
    if (!window.isSecureContext || !window.PushManager || !window.Notification) {
      return reminderStatus(root, V('Chưa mở · Trình duyệt chưa hỗ trợ. Trên iPhone, hãy mở EchoLạc từ Màn hình chính.',
        'Not available · This browser does not support push. On iPhone, open EchoLạc from the Home Screen.'));
    }
    if (Notification.permission === 'denied') {
      return reminderStatus(root, V('Chưa mở · Thông báo bị chặn trong cài đặt trình duyệt.', 'Not available · Notifications are blocked in browser settings.'));
    }
    const reg = await reminderRegistration();
    if (!reg?.active) {
      return reminderStatus(root, V('Chưa mở · PWA chưa sẵn sàng. Hãy mở lại ứng dụng.', 'Not available · The PWA is still setting up. Reopen the app.'));
    }
    const data = await reminderRequest({ action: 'config' });
    reminderPublicBytes(data?.publicKey);
    const current = pref && await reg.pushManager.getSubscription();
    if (!root.isConnected) return;
    form.dataset.key = data.publicKey;
    enable.disabled = time.disabled = false;
    disable.hidden = !current;
    enable.textContent = current ? V('Lưu giờ', 'Save time') : V('Bật nhắc học', 'Enable reminders');
    reminderStatus(root, current ? V('Đang bật trên thiết bị này.', 'Enabled on this device.')
      : V('Bạn có thể bật nhắc học hằng ngày.', 'You can enable a daily reminder.'));
  } catch {
    reminderStatus(root, V('Chưa mở · Cần kết nối và máy chủ nhắc học đang hoạt động.', 'Not available · Requires a connection and an active reminder server.'));
  }
}

// dom-actions delegates from document, so currentTarget is document; the form arrives as the second argument
async function togglePracticeReminder(event, form) {
  event.preventDefault();
  const root = form.closest('#reminders-settings'), enable = root.querySelector('#reminder-enable');
  const disable = root.querySelector('#reminder-disable');
  if (!form.dataset.key || enable.disabled || !learningSessionCurrent()) return false;
  const account = learningId, time = root.querySelector('#reminder-time').value;
  enable.disabled = disable.disabled = true;
  let created;
  try {
    const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (permission !== 'granted') throw new Error('permission');
    const reg = await reminderRegistration();
    if (learningId !== account || !learningSessionCurrent()) return false;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: reminderPublicBytes(form.dataset.key) });
      created = sub;
    }
    if (learningId !== account || !learningSessionCurrent()) {
      await created?.unsubscribe().catch(() => {});
      return false;
    }
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Ho_Chi_Minh';
    await reminderRequest({ ...sub.toJSON(), action: 'save', time, zone, locale: S.lang === 'en' ? 'en' : 'vi' });
    if (learningId !== account || !learningSessionCurrent()) {
      await sub.unsubscribe().catch(() => {});
      return false;
    }
    if (!store.set('learning-reminder', { time })) throw new Error('storage');
    enable.textContent = V('Lưu giờ', 'Save time');
    disable.hidden = false;
    reminderStatus(root, V('Đã lưu lịch nhắc trên thiết bị này.', 'Reminder schedule saved for this device.'));
  } catch (err) {
    await created?.unsubscribe().catch(() => {});
    const messages = {
      permission: V('Chưa mở · Bạn chưa cấp quyền thông báo.', 'Not available · Notification permission was not granted.'),
      endpoint: V('Chưa mở · Dịch vụ thông báo của trình duyệt này chưa được hỗ trợ.', 'Not available · This browser push service is unsupported.'),
      setup: V('Chưa mở · Máy chủ nhắc học chưa sẵn sàng.', 'Not available · The reminder server is not ready.'),
      registration: V('Chưa lưu được. Thiết bị đã đăng ký cho tài khoản khác hoặc tài khoản đã đạt giới hạn thiết bị.',
        'Could not save. The device belongs to another account or the account has reached the device limit.'),
    };
    reminderStatus(root, messages[err.message] || V('Chưa lưu được lịch nhắc. Hãy thử lại.', 'Could not save the schedule. Try again.'));
  } finally { enable.disabled = disable.disabled = false; }
  return false;
}

async function stopPracticeReminder() {
  const reg = await reminderRegistration(), sub = await reg?.pushManager?.getSubscription();
  if (sub) {
    const results = await Promise.allSettled([
      sub.unsubscribe().then(ok => { if (!ok) throw new Error('unsubscribe'); }),
      reminderRequest({ action: 'remove', endpoint: sub.endpoint }),
    ]);
    if (results.every(result => result.status === 'rejected')) throw new Error('unsubscribe');
  }
  store.set('learning-reminder', null);
}

async function disablePracticeReminder() {
  const root = $('#reminders-settings'), disable = root?.querySelector('#reminder-disable');
  if (!disable || disable.disabled) return;
  const enable = root.querySelector('#reminder-enable');
  disable.disabled = enable.disabled = true;
  try { await stopPracticeReminder(); await mountPracticeReminder(); }
  catch { reminderStatus(root, V('Chưa tắt được nhắc học. Hãy thử lại.', 'Could not turn off reminders. Try again.')); }
  finally { disable.disabled = false; if (root.querySelector('form').dataset.key) enable.disabled = false; }
}
