'use strict';
// Anonymous-account actions (X-01): data is saved on this device first; the cloud sync never blocks the UI.

function syncAccount() {
  toast(V('Đã lưu trên máy', 'Saved on this device'));
  syncProfileChange()?.then(() => { if (isSynced()) toast(V('Đã đồng bộ', 'Synced')); });
}

function paintAccountStatus() {
  if (!S.user) return;
  const status = $('#acct-status'), voice = $('#acct-voice'), name = $('#acct-name'), next = $('#acct-next');
  if (status) status.innerHTML = acctStatus();
  if (voice) {
    voice.classList.toggle('on', !!S.user.voiceConsentAt);
    voice.setAttribute('aria-pressed', String(!!S.user.voiceConsentAt));
  }
  if (name) name.textContent = S.user.name;
  if (next) next.href = S.user.placeId ? '#home' : '#place';
}

function syncProfileChange() {
  if (typeof syncProfile === 'function') return syncProfile().then(paintAccountStatus);
}

function refreshAccount() {
  if (typeof hasLocalCloudProfile !== 'function' || !hasLocalCloudProfile()) return;
  return recoverCloudConfig().then(() => {
    if (cloudReady()) return reconcileCloudAccount();
  }).then(paintAccountStatus);
}

document.addEventListener('DOMContentLoaded', () => {
  if (S.user && typeof voiceConsentRecord === 'function' && voiceConsentRecord()) S.user.voiceConsentAt = currentVoiceConsent();
  refreshAccount();
});
window.addEventListener('online', refreshAccount);

function setVoiceConsent(on) {
  if (!S.user || !learningSessionCurrent()) return;
  const value = on ? new Date().toISOString() : null;
  if (typeof recordVoiceConsent === 'function') recordVoiceConsent(value);
  else S.user.voiceConsentAt = value;
  store.set('user', S.user);
  const synced = syncProfileChange();
  paintAccountStatus();
  return synced;
}

function forgetAccount() {
  learningId = learningOwner = null;
  S.user = null;
  $('#app').innerHTML = `<p class="center muted mt-32" role="status">${V('Đang đăng xuất…', 'Signing out…')}</p>`;
  location.replace('#signup');
  location.reload();
}

window.addEventListener('storage', event => {
  if (!S.user) return;
  if ((event.key === null || event.key === 'lt:user') && store.get('user', null)?.learningId !== S.user.learningId) {
    stopCloudWork();
    forgetAccount();
    return;
  }
  if (event.key === 'lt:voice-consent' && typeof currentVoiceConsent === 'function') {
    S.user.voiceConsentAt = currentVoiceConsent();
    paintAccountStatus();
  }
  if (S.user.consent?.terms && event.newValue === null && [null, 'lt:user', 'lt:cloud-owner'].includes(event.key)) {
    if (typeof stopCloudWork === 'function') stopCloudWork();
    forgetAccount();
  }
});

// An anonymous account cannot be recovered once its browser session is gone.
async function signOut() {
  if (S.user && !learningSessionCurrent()) {
    stopCloudWork();
    forgetAccount();
    return;
  }
  if (!S.user || !confirm(S.user.email
    ? V('Đăng nhập lại bằng email này để mở tiến độ của bạn. Tiến độ trên trình duyệt này được giữ riêng cho tài khoản. Tiếp tục?', 'Sign in again with this email to reopen your progress. This browser keeps your progress for this account. Continue?')
    : V('Đăng xuất sẽ xoá tiến độ trên máy này và mất liên kết với tài khoản ẩn danh. Không thể khôi phục. Tiếp tục?',
      'Signing out deletes your progress on this device and the link to your anonymous account. This cannot be undone. Continue?'))) return;
  const btn = $('#signout-btn'), label = btn?.textContent;
  if (btn) { btn.disabled = true; btn.textContent = V('Đang đăng xuất…', 'Signing out…'); }
  if (reminderPreference()) {
    let deadline;
    await Promise.race([stopPracticeReminder(), new Promise(resolve => { deadline = setTimeout(resolve, 2000); })]).catch(() => {});
    clearTimeout(deadline);
  }
  if (!learningSessionCurrent()) { if (btn) { btn.disabled = false; btn.textContent = label; } return; }
  if (!S.user.email) clearLearningProgress(true);
  else if (learningSessionCurrent()) store.set('sync-queue', queued().filter(item => item.table !== 'profiles'));
  const closing = typeof cloudSignOut === 'function' ? cloudSignOut() : null;
  learningId = learningOwner = null;
  S.user = null;
  $('#app').inert = true;
  $('#app').innerHTML = '';
  $('#sheet-root').innerHTML = '';
  try {
    Object.keys(localStorage).filter(k => k.startsWith('lt:') && k !== 'lt:lang'
      && !k.startsWith('lt:learning:')).forEach(k => localStorage.removeItem(k));
  } catch { /* storage blocked */ }
  if (closing) {
    let timeout;
    await Promise.race([closing, new Promise(resolve => { timeout = setTimeout(resolve, 1500); })]).catch(() => {});
    clearTimeout(timeout);
  }
  forgetAccount();
}

function resetDemo() {
  clearLearningProgress();
  location.reload();
}
