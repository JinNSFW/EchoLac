const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { read } = require('../scripts/project.cjs');

const endpoint = 'https://fcm.googleapis.com/fcm/send/test-endpoint';
const sub = { endpoint, keys: { p256dh: 'A'.repeat(87), auth: 'A'.repeat(22) } };
const load = () => import('../supabase/functions/_shared/reminders.ts');

function harness({ ready = true, expired = false, scrubError = false } = {}) {
  const calls = [], sent = [];
  const deps = {
    url: 'https://db.example.test', serviceKey: 'internal-test-key', vapidPublic: 'public-test-key',
    connectPush: scrubError,
    fetch: async (url, init) => {
      const u = new URL(url);
      calls.push({ path: u.pathname, query: u.searchParams, method: init.method, body: init.body && JSON.parse(init.body) });
      if (u.pathname === '/auth/v1/user') return Response.json({ id: 'account-a' });
      if (u.pathname.endsWith('/learning_reminder_ready')) return Response.json(ready);
      if (u.pathname.endsWith('/save_learning_reminder')) return Response.json(true);
      if (u.pathname.endsWith('/scrub_connect_messages') && scrubError) return Response.json({ message: 'test backend details' }, { status: 500 });
      if (u.pathname.endsWith('/claim_connect_push')) return Response.json([]);
      if (u.pathname.endsWith('/claim_learning_reminders')) return Response.json([
        { endpoint, p256dh: sub.keys.p256dh, auth_secret: sub.keys.auth, locale: 'vi' },
      ]);
      return new Response(null, { status: 204 });
    },
    send: async (data, locale) => {
      sent.push({ data, locale });
      if (expired) throw { statusCode: 410 };
    },
  };
  const run = async (body, token = 'browser-test-token', suffix = '') => {
    const { reminders } = await load();
    const result = await reminders(new Request('https://fn.example.test/reminders' + suffix, {
      method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: JSON.stringify(body),
    }), deps);
    return { status: result.status, body: await result.json() };
  };
  return { calls, sent, run };
}

test('only browser push provider endpoints are accepted', async () => {
  const { validPushEndpoint } = await load();
  assert.equal(validPushEndpoint(endpoint), true);
  assert.equal(validPushEndpoint('https://web.push.apple.com/QExample'), true);
  assert.equal(validPushEndpoint('https://wns2-par02p.notify.windows.com/w/?token=x'), true);
  assert.equal(validPushEndpoint('https://fcm.googleapis.com/x?token=x'), false);
  assert.equal(validPushEndpoint('https://wns2-par02p.notify.windows.com/w/abc'), true);
  for (const host of ['http://fcm.googleapis.com/x', 'https://fcm.googleapis.com.example.test/x',
    'https://127.0.0.1/x', 'https://fcm.googleapis.com:8443/x', 'https://user@fcm.googleapis.com/x']) {
    assert.equal(validPushEndpoint(host), false, host);
  }
});

test('setup requires healthy scheduler and a confirmed account; writes use only the authenticated owner', async () => {
  const stopped = harness({ ready: false });
  assert.deepEqual(await stopped.run({ action: 'config' }), { status: 503, body: { error: 'setup' } });
  const t = harness();
  assert.equal((await t.run({ action: 'config' })).body.publicKey, 'public-test-key');
  const body = { ...sub, action: 'save', locale: 'vi', time: '19:05', zone: 'Asia/Ho_Chi_Minh', user_id: 'other' };
  assert.equal((await t.run(body)).status, 200);
  const last = t.calls.at(-1);
  assert.equal(last.body.p_user, 'account-a');
  assert.equal(last.body.p_time, '19:05');
  assert.equal(last.body.p_zone, 'Asia/Ho_Chi_Minh');
  assert.equal((await t.run({ ...body, time: '25:00' })).status, 400);
  assert.equal((await t.run({ action: 'remove', endpoint })).status, 200);
  assert.equal(t.calls.at(-1).query.get('user_id'), 'eq.account-a');
  assert.equal(t.sent.length, 0);
});

test('dispatch requires internal credentials, and removes expired subscriptions', async () => {
  const t = harness({ expired: true });
  assert.equal((await t.run({}, 'browser-test-token', '/dispatch')).status, 403);
  assert.equal(t.calls.length, 0);
  assert.deepEqual(await t.run({}, 'internal-test-key', '/dispatch'), { status: 200, body: { claimed: 1, sent: 0 } });
  assert.deepEqual(t.sent, [{ data: sub, locale: 'vi' }]);
  assert.equal(t.calls.at(-1).method, 'DELETE');
  assert.equal(t.calls.at(-1).query.get('endpoint'), 'eq.' + endpoint);
});

test('dispatch logs Connect retention failures and still sends due reminders', async t => {
  const error = t.mock.method(console, 'error', () => {});
  const job = harness({ scrubError: true });
  assert.deepEqual(await job.run({}, 'internal-test-key', '/dispatch'), { status: 200, body: { claimed: 1, sent: 1 } });
  assert.deepEqual(error.mock.calls.map(call => call.arguments), [['[EchoLac] scrub_connect_messages failed']]);
});

test('reminder settings request permission only on opt-in, update a schedule, and stop cleanly', async () => {
  const requests = [], values = new Map();
  let activeSub, promptCount = 0, subscribeCount = 0, serverReady = true;
  const controls = Object.fromEntries(['form', '#reminder-time', '#reminder-enable', '#reminder-disable', '#reminder-status']
    .map(name => [name, { dataset: {}, value: '19:00' }]));
  const root = { isConnected: true, querySelector: name => controls[name] };
  controls.form.closest = () => root;
  const Notification = {
    permission: 'default',
    async requestPermission() { promptCount++; return this.permission = 'granted'; },
  };
  const pushManager = {
    async getSubscription() { return activeSub; },
    async subscribe() {
      subscribeCount++;
      activeSub = { endpoint, toJSON: () => sub, async unsubscribe() { activeSub = null; return true; } };
      return activeSub;
    },
  };
  const publicKey = Buffer.concat([Buffer.from([4]), Buffer.alloc(64)]).toString('base64url');
  const ctx = vm.createContext({
    $: () => root, Notification, atob, AbortSignal, Intl, V: (_vi, en) => en,
    window: { isSecureContext: true, PushManager: true, Notification },
    learningId: 'local-a', learningSessionCurrent: () => true, S: { lang: 'en' },
    store: { get: (key, fallback) => values.get(key) ?? fallback, set: (key, value) => { values.set(key, value); return true; } },
    navigator: { serviceWorker: { getRegistration: async () => ({ active: true, pushManager }) } },
    ensureSession: async () => ({ id: 'cloud-a' }),
    cloudUserId: () => 'cloud-a',
    cloudClient: async () => ({ auth: { getSession: async () => ({ data: { session: { access_token: 'test-account', user: { id: 'cloud-a' } } } }) } }),
    CLOUD: { url: 'https://db.example.test', key: 'test-public' },
    fetch: async (_url, init) => {
      const body = JSON.parse(init.body);
      requests.push(body);
      if (body.action !== 'config') return Response.json({ ok: true });
      return serverReady ? Response.json({ publicKey }) : Response.json({ error: 'setup' }, { status: 503 });
    },
  });
  const run = source => vm.runInContext(source, ctx);
  vm.runInContext(read('lib/learning-reminders.js'), ctx);
  ctx.event = { currentTarget: null, preventDefault() {} }; // dom-actions: currentTarget is document, the form is the 2nd arg
  ctx.reminderForm = controls.form;
  await run('mountPracticeReminder()');
  assert.equal(promptCount, 0);
  await run('togglePracticeReminder(event, reminderForm)');
  assert.equal(promptCount, 1);
  assert.equal(values.get('learning-reminder').time, '19:00');
  controls['#reminder-time'].value = '21:15';
  await run('togglePracticeReminder(event, reminderForm)');
  assert.equal(subscribeCount, 1);
  assert.equal(requests.at(-1).time, '21:15');
  assert.ok(requests.at(-1).zone);
  serverReady = false;
  await run('disablePracticeReminder()');
  assert.equal(activeSub, null);
  assert.equal(values.get('learning-reminder'), null);
  assert.deepEqual(requests.slice(-2).map(request => request.action), ['remove', 'config']);
  assert.equal(controls['#reminder-enable'].disabled, true);
  assert.match(controls['#reminder-status'].textContent, /Not available/);
});

test('dispatch role check reads the JWT role claim (signature is verified by the gateway, verify_jwt = true)', async () => {
  const { jwtRole } = await load();
  const jwt = role => ['e30', Buffer.from(JSON.stringify({ role })).toString('base64url'), 'sig'].join('.');
  assert.equal(jwtRole(jwt('service_role')), 'service_role');
  assert.equal(jwtRole(jwt('anon')), 'anon');
  for (const bad of ['', 'abc', 'a.%%%.c', 'sb_secret_x']) assert.equal(jwtRole(bad), '');
});
