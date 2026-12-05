'use strict';

// The local tool authenticates as the operator. The server forwards only their signed-in session to Supabase.
window.authoringAuth = (() => {
  const cfg = window.ECHOLAC_CONFIG;
  let client, signedIn, panel, workspace, ready, factorId;
  const errorText = error => String(error?.message || 'Chưa kết nối được Supabase.').slice(0, 200);

  async function gate(message) {
    const { data: { session } } = await client.auth.getSession();
    if (!session) { panel.innerHTML = loginView(message); return; }
    if (session.user.app_metadata?.role !== 'admin') {
      await client.auth.signOut({ scope: 'local' });
      panel.innerHTML = loginView('Tài khoản này chưa có quyền Admin.');
      return;
    }
    const { data: assurance, error } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
    if (error) throw error;
    if (assurance.currentLevel === 'aal2') {
      panel.hidden = true;
      workspace.hidden = false;
      signedIn.hidden = false;
      ready();
      return;
    }
    const factors = await client.auth.mfa.listFactors();
    if (factors.error) throw factors.error;
    const existing = factors.data.totp.find(factor => factor.status === 'verified');
    if (existing) {
      factorId = existing.id;
      panel.innerHTML = verifyView(message);
      return;
    }
    const created = await client.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'EchoLạc Admin' });
    if (created.error) throw created.error;
    if (!/^data:image\/svg\+xml/.test(created.data.totp.qr_code)) throw new Error('Mã QR xác thực không hợp lệ.');
    factorId = created.data.id;
    panel.innerHTML = enrollView(created.data.totp.qr_code, created.data.totp.secret, message);
  }

  async function captchaToken(form) {
    if (!cfg.turnstileSiteKey) return undefined;
    if (!window.turnstile?.render) {
      await new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.onload = resolve;
        script.onerror = reject;
        document.head.append(script);
      });
    }
    const holder = form.appendChild(document.createElement('div'));
    let widget;
    try {
      return await new Promise((resolve, reject) => {
        const fail = () => reject(new Error('Chưa qua bước xác minh Turnstile.'));
        widget = window.turnstile.render(holder, { sitekey: cfg.turnstileSiteKey, callback: resolve,
          'error-callback': fail, 'expired-callback': fail, 'timeout-callback': fail, 'unsupported-callback': fail });
      });
    } finally {
      if (widget !== undefined) window.turnstile.remove(widget);
      holder.remove();
    }
  }

  function showError(message) {
    panel.querySelector('[role=alert]')?.remove();
    const text = document.createElement('p');
    text.setAttribute('role', 'alert');
    text.textContent = message;
    panel.append(text);
  }

  async function submit(ev) {
    ev.preventDefault();
    const form = ev.target;
    const button = form.querySelector('button');
    button.disabled = true;
    try {
      const result = form.id === 'login'
        ? await client.auth.signInWithPassword({ email: form.elements.email.value.trim(), password: form.elements.password.value,
          options: { captchaToken: await captchaToken(form) } })
        : await client.auth.mfa.challengeAndVerify({ factorId, code: form.elements.code.value.trim() });
      if (result.error) throw result.error;
      await gate();
    } catch (error) { showError(errorText(error)); }
    finally { button.disabled = false; }
  }

  async function start(onReady) {
    ready = onReady;
    workspace = document.querySelector('.a-desk');
    workspace.hidden = true;
    panel = document.createElement('section');
    panel.id = 'a-cloud-auth';
    workspace.before(panel);
    signedIn = document.createElement('button');
    signedIn.textContent = 'Đăng xuất Supabase';
    signedIn.hidden = true;
    document.querySelector('.a-head').append(signedIn);
    const label = document.querySelector('.a-head h1 small');
    if (label) label.textContent = '· đồng bộ Supabase';
    if (!window.supabase?.createClient) return showError('Chưa tải được thư viện Supabase. Kiểm tra kết nối Internet.');
    client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, {
      auth: { storage: window.sessionStorage, storageKey: 'echolac-authoring-auth', detectSessionInUrl: false },
    });
    signedIn.addEventListener('click', async () => {
      await client.auth.signOut({ scope: 'local' });
      location.reload();
    });
    panel.addEventListener('submit', submit);
    try { await gate(); } catch (error) { showError(errorText(error)); }
  }

  async function headers() {
    const { data } = await client.auth.getSession();
    return data?.session ? { Authorization: 'Bearer ' + data.session.access_token } : {};
  }
  return { start, headers };
})();
