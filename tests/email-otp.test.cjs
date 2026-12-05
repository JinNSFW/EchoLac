const test = require('node:test');
const assert = require('node:assert/strict');
const { app, ON, J } = require('./helpers/cloud.cjs');

test('judge login signs into a learner profile and opens the learning journey', async () => {
  const a = app(ON);
  a.run(`S.user = null; rawStore.remove('user'); rawStore.remove('cloud-owner');
    window.__supabaseForTest.auth.signInWithPassword = async () => {
      const user = { id: 'judge1', email: 'judge@echolac.test', app_metadata: { echolac_judge: true } };
      window.__session = { user };
      return { data: { user }, error: null };
    };`);
  await a.run("signInJudge('judge@echolac.test', 'fixture-password')");
  assert.equal(a.run('cloudOwner()'), 'judge1');
  assert.equal(a.run('judgeLearningUnlocked()'), true);
  assert.equal(a.run('isLocked(JOURNEY.at(-1))'), false);
  assert.equal(a.run('cloudVerifiedAdult'), false);
});

test('Admin and unprovisioned identities cannot use the judge learner entry point', async () => {
  for (const meta of [{ role: 'admin', echolac_judge: true }, {}]) {
    const a = app(ON);
    a.run(`S.user = null; rawStore.remove('user'); rawStore.remove('cloud-owner');
      window.__supabaseForTest.auth.signInWithPassword = async () => {
        const user = { id: 'different', app_metadata: ${JSON.stringify(meta)} };
        window.__session = { user };
        return { data: { user }, error: null };
      };`);
    assert.equal(await a.run("signInJudge('judge@echolac.test', 'fixture-password').then(() => 'ok', error => error.code)"), 'invalid_credentials');
    assert.equal(a.run('S.user'), null);
    assert.equal(a.run('window.__session'), null);
  }
});

test('a one-time judge link verifies its token rather than accepting an email alone', async () => {
  const a = app(ON);
  a.run(`S.user = null; rawStore.remove('user'); rawStore.remove('cloud-owner');
    let judgeLockHeld = false;
    navigator.locks = { request: async (_name, task) => {
      if (judgeLockHeld) throw new Error('Browser lock was requested before release');
      judgeLockHeld = true;
      try { return await task(); } finally { judgeLockHeld = false; }
    } };
    window.__supabaseForTest.auth.verifyOtp = async args => {
      window.__judgeVerify = args;
      const user = { id: 'judge1', email: 'judge@echolac.test', app_metadata: { echolac_judge: true } };
      window.__session = { user };
      return { data: { user }, error: null };
    };`);
  assert.throws(() => a.run("signInJudgeLink('judge@echolac.test')"));
  await a.run("signInJudgeLink('a'.repeat(56))");
  assert.deepEqual(J(a, 'window.__judgeVerify'), { token_hash: 'a'.repeat(56), type: 'email' });
  assert.equal(a.run('judgeLearningUnlocked()'), true);
});

// Adds the Supabase email OTP calls to the fake client; records calls without the code value.
function otpApp(verify = '{ data: { user: { id: "u1", email: "a@b.co" } }, error: null }') {
  const a = app(ON);
  a.run(`window.__otp = [];
    Object.assign(window.__supabaseForTest.auth, {
      updateUser: async a => { window.__otp.push(['updateUser', a]); return { error: null }; },
      signInWithOtp: async a => { window.__otp.push(['signInWithOtp', a]); return { error: null }; },
      verifyOtp: async a => { window.__otp.push(['verifyOtp', a.type, a.email]); return ${verify}; },
    });`);
  return a;
}

test('code input keeps digits only and accepts 6 to 10 of them', () => {
  const a = otpApp();
  assert.equal(a.run("otpDigits('12 34-56ab78')"), '12345678');
  assert.deepEqual(J(a, "['12345','123456','12345678','1234567890','12345678901'].map(validOtp)"), [false, true, true, true, false]);
  assert.equal(a.run("validEmail('a@b.co')"), true);
  assert.equal(a.run("validEmail('not-an-email')"), false);
});

test('linking keeps the anonymous account: updateUser, then an email_change code', async () => {
  const a = otpApp();
  await a.run("sendEmailCode('link', 'a@b.co')");
  assert.deepEqual(J(a, 'window.__otp[0]'), ['updateUser', { email: 'a@b.co' }]);
  await a.run("verifyEmailCode('link', 'a@b.co', '12345678')");
  assert.deepEqual(J(a, 'window.__otp[1]'), ['verifyOtp', 'email_change', 'a@b.co']);
  assert.equal(a.run('S.user.email'), 'a@b.co');
  assert.equal(a.run('cloudOwner()'), 'u1');
});

test('a wrong or expired code maps to a plain message and changes nothing', async () => {
  const a = otpApp('{ data: {}, error: { code: "otp_expired", status: 403 } }');
  await a.run("sendEmailCode('link', 'a@b.co')");
  const key = await a.run("verifyEmailCode('link', 'a@b.co', '00000000').then(() => 'ok', otpProblem)");
  assert.equal(key, 'code');
  assert.equal(a.run('S.user.email'), undefined);
  assert.equal(a.run("otpProblem({ status: 429 })"), 'rate');
  assert.equal(a.run("otpProblem({ code: 'over_email_send_rate_limit' })"), 'send');
  assert.equal(a.run("otpProblem({ name: 'AuthRetryableFetchError', status: 0 })"), 'send'); // online: not "you are offline"
});

test('sign-in on another device never creates an account', async () => {
  const a = otpApp();
  a.run("S.user = null; rawStore.remove('user')");
  await a.run("sendEmailCode('signin', 'a@b.co')");
  const [name, args] = J(a, 'window.__otp[0]');
  assert.equal(name, 'signInWithOtp');
  assert.equal(args.email, 'a@b.co');
  assert.equal(args.options.shouldCreateUser, false);
  await a.run("verifyEmailCode('signin', 'a@b.co', '12345678')");
  assert.deepEqual(J(a, 'window.__otp[1]'), ['verifyOtp', 'email', 'a@b.co']);
  assert.equal(a.run('cloudOwner()'), 'u1');
});

test('linking preserves earned progress, and verified re-entry opens only that account’s data', async () => {
  const a = otpApp();
  a.run(`S.xp = 30; recordStudy(1); save();
    savePronCardResult({ score: 52, errors: [{ cat: 'final_consonant' }] }, { id: 'U01-w01', text: 'cap' });
    store.set('practice:da-nang', { version: 'test', active: 'A1-01' });`);
  await a.run("sendEmailCode('link', 'a@b.co')");
  await a.run("verifyEmailCode('link', 'a@b.co', '12345678')");
  assert.deepEqual(J(a, "[S.xp, streakNow(), S.errors.map(e => e.word), store.get('practice:da-nang').active]"), [30, 1, ['cap'], 'A1-01']);

  a.run(`S.user = null; rawStore.remove('user'); rawStore.remove('cloud-owner');
    startLearningAccount({ name: 'New learner', consent: { terms: true } });
    S.xp = 5; save();`);
  assert.deepEqual(J(a, "[S.xp, streakNow(), S.errors, store.get('practice:da-nang', null)]"), [5, 0, [], null]);

  a.run("S.user = null; rawStore.remove('user')");
  await a.run("verifyEmailCode('signin', 'a@b.co', '12345678')");
  await a.run('finishEmailSignIn()');
  assert.deepEqual(J(a, "[S.xp, streakNow(), S.errors.map(e => e.word), store.get('practice:da-nang').active]"), [30, 1, ['cap'], 'A1-01']);
  a.run(`savePronCardResult({ score: 85, errors: [] }, { id: 'U01-w01', text: 'cap' });`);
  assert.deepEqual(J(a, "S.errors.map(e => [e.best, e.attemptCount, e.days.length])"), [[85, 2, 1]]);
});

test('resend waits for the cooldown', () => {
  const a = otpApp();
  a.run("Object.assign(OTP, { mode: 'link', step: 'code', email: 'a@b.co', until: Date.now() + 30000 }); otpSend(true)");
  assert.equal(a.run('OTP.msg'), 'wait');
  assert.equal(J(a, 'window.__otp').length, 0);
});
