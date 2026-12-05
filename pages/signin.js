'use strict';
// signin screen (X-01): with an account on this device, "continue on this device"; without one, sign in with an
// email one-time code (components/email-otp.js). There is no password or class code.
VIEWS.signin = {
    render: invite => (!S.user ? `
      ${authHead(V('Đăng nhập bằng email', 'Sign in with email'), V('Dùng email bạn đã gắn trong Hồ sơ', 'Use the email you added in Profile'))}
      <section class="card mt-32 reveal">
        ${validJudgeLink(invite) ? `<p>${V('Bạn có liên kết dùng một lần cho tài khoản giám khảo. Bấm vào để tiếp tục và đồng ý lưu tiến độ.', 'You have a one-time link for the judge account. Continue to agree to save your progress.')}</p>
          <button class="btn mt-8" data-click="openJudgeLink">${V('Vào bằng liên kết giám khảo', 'Continue with judge link')}</button>
          <p id="judge-link-note" class="small" role="alert"></p>` : ''}
        ${otpBox('signin')}
        <p class="tiny muted mt-16">${V('Đăng nhập là bạn tiếp tục đồng ý lưu và đồng bộ dữ liệu như khi tạo tài khoản.', 'By signing in you keep agreeing to the data saving and syncing you accepted when you created the account.')}</p>
        <details class="mt-16"><summary>${V('Tài khoản giám khảo', 'Judge account')}</summary>
          <form class="field mt-8" data-submit="judgeSignInForm">
            <label>${V('Email giám khảo', 'Judge email')}<input name="email" type="email" autocomplete="username" required></label>
            <label>${V('Mật khẩu', 'Password')}<input name="password" type="password" autocomplete="current-password" required></label>
            <p class="small" role="alert"></p>
            <button class="btn mt-8">${V('Vào web học viên', 'Open learner web')}</button>
          </form>
        </details>
      </section>
      <div class="switch-auth reveal">${V('Chưa có tài khoản?', 'New here?')} <a href="#signup">${V('Tạo tài khoản', 'Create account')}</a></div>` : `
      ${authHead(V('Tiếp tục trên máy này', 'Continue on this device'), V('Chào mừng trở lại! Tiếp tục luyện nói nhé', 'Welcome back! Keep practising'))}
      <section class="card mt-32 reveal">
        <div class="row"><span class="ic">${icon('user')}</span><b id="acct-name" class="grow" data-style="font-size:18px">${esc(S.user.name)}</b></div>
        <div id="acct-status" class="mt-16" role="status">${acctStatus()}</div>
        ${deviceNote()}
      </section>
      <a id="acct-next" class="btn mt-24 reveal" href="${S.user.placeId ? '#home' : '#place'}">${V('Tiếp tục', 'Continue')} ${icon('right')}</a>
      <div class="switch-auth reveal">${V('Không phải bạn?', 'Not you?')} <a href="#signup" role="button" data-click="signOutLink">${V('Đăng xuất', 'Sign out')}</a></div>`),
    mount: () => refreshAccount(),
  };
function signOutLink(ev) { ev.preventDefault(); signOut(); }

async function judgeSignInForm(ev, form) {
  ev.preventDefault();
  const button = form.querySelector('button'), note = form.querySelector('[role=alert]');
  button.disabled = true;
  note.textContent = '';
  try { await signInJudge(form.elements.email.value.trim(), form.elements.password.value); }
  catch (error) {
    if (error?.code === 'pull') {
      OTP.step = 'pull';
      otpPaint('pull');
    }
    note.textContent = V('Chưa đăng nhập được. Kiểm tra tài khoản giám khảo hoặc thử lại.', 'Could not sign in. Check the judge account or try again.');
  } finally { button.disabled = false; }
}

async function openJudgeLink(ev, button) {
  const token = location.hash.split('/')[1];
  const note = $('#judge-link-note');
  if (!validJudgeLink(token) || S.user) return;
  history.replaceState(null, '', location.pathname + location.search + '#signin');
  button.disabled = true;
  try { await signInJudgeLink(token); }
  catch (error) {
    if (error?.code === 'pull') { OTP.step = 'pull'; otpPaint('pull'); }
    if (note) note.textContent = V('Liên kết đã dùng, hết hạn hoặc chưa kết nối được. Mở lại liên kết hoặc dùng mật khẩu được cấp.', 'The link was used, expired, or could not connect. Reopen it or use your issued password.');
  }
}
