'use strict';
// Shared pronunciation practice for Tutor and Practice.
let pronSession;

const pronSelfCheck = message => `<p class="small">${message}</p><p class="small muted">${V('Bạn có thể nghe mẫu, đọc lại và tự so sánh.', 'Listen to the sample, say it aloud and compare.')}</p>`;
const pronUnsupported = () => pronSelfCheck(V('Chưa thể chấm tự động trên thiết bị này.', 'Automatic scoring is unavailable on this device.'));
const pronReason = reason => ({
  denied: V('Chưa được cấp quyền micro.', 'Microphone permission was denied.'),
  mic: V('Không dùng được micro.', 'The microphone is not available.'),
  empty: V('Chưa nghe rõ. Hãy thử nói lại.', 'Could not hear you clearly. Please try again.'),
  load: V('Chưa tải được mô hình chấm điểm.', 'Could not load the scoring model.'),
  auth: V('Cần đăng nhập và có mạng để chấm tự động.', 'Sign in and go online for automatic scoring.'),
  privacy: V('Gửi bản ghi cần tài khoản đã được duyệt và sự đồng ý của bạn.', 'Sending a recording requires an approved account and your consent.'),
  quota: V('Hôm nay đã hết lượt chấm tự động.', 'Automatic scoring is out of attempts for today.'),
  unavailable: V('Dịch vụ chấm phát âm chưa được bật.', 'The pronunciation scoring service is not set up yet.'),
  network: V('Không kết nối được máy chủ chấm điểm.', 'Could not reach the scoring server.'),
}[reason] || V('Không chấm được lần này. Hãy thử lại.', 'Could not score this time. Please try again.'));

function pronMsg(x) {
  const g = t => `/${esc(t)}/`;
  if (x.op === 'del') return V(`Có thể thiếu âm ${g(x.exp)}`, `Possible missing ${g(x.exp)}`);
  if (x.op === 'ins') return V(`Có thể thừa âm ${g(x.got)}`, `Possible extra ${g(x.got)}`);
  return V(`Âm ${g(x.exp)} nghe như ${g(x.got)}`, `${g(x.exp)} sounded like ${g(x.got)}`);
}

function pronResultHtml(r) {
  if (r.lowConfidence) {
    const message = r.reason === 'mismatch'
      ? V('Âm nhận được chưa khớp đủ với mẫu. Hãy đọc lại từ hoặc câu đang hiện.', 'The audio did not match enough of the prompt. Repeat the displayed word or sentence.')
      : pronReason('empty');
    return pronSelfCheck(message);
  }
  const fixes = r.errors.slice(0, 3);
  return `<p><b>${r.score}</b>/100${r.reference ? ` <span class="tag amber">${V('Điểm tham khảo', 'Reference score')}</span>` : ''}</p>
    ${fixes.length ? `<p class="small">${V('Nên luyện lại', 'To practise')} · ${fixes.map(x => `<b>${x.note ? esc(L(x.note)) : pronMsg(x)}</b>`).join(' · ')}</p>` : ''}
    <p class="small muted">${V('Độ khớp từ với câu mẫu. Chưa đối chiếu với điểm của giáo viên.', 'Word match against the sample. Teacher validation is pending.')}</p>`;
}

const pronActive = session => pronSession === session && session.box.isConnected && !document.hidden;

function pronMic(session, state) {
  const { mic, hint } = session;
  const recording = state === 'recording';
  mic.classList.toggle('rec', recording);
  mic.classList.toggle('pulse', recording);
  mic.disabled = ['loading', 'starting', 'transcribing'].includes(state);
  if (!hint) return;
  hint.textContent = ({
    recording: V('Đang ghi âm… nhấn để dừng', 'Recording… tap to stop'),
    transcribing: V('Đang chấm điểm…', 'Scoring…'),
    starting: V('Đang mở micro…', 'Opening microphone…'),
  })[state] || V('Nhấn để ghi âm', 'Tap to record');
}

function pronChange(session, state, info) {
  if (!pronActive(session)) return;
  pronMic(session, state);
  if (state === 'error') session.box.innerHTML = pronSelfCheck(pronReason(info.reason));
  if (state === 'done') {
    const result = pronCloudScore(JSON.parse(info.text), session.item, session.cats);
    session.box.innerHTML = pronResultHtml(result);
    if (pronCounts(result)) session.onScore?.(result, session.item);
  }
}

// Ask once before the first upload (PRD §9); the choice is S.user.voiceConsentAt, revocable in Profile.
function pronConsent(session) {
  if (S.user?.voiceConsentAt) return true;
  session.box.innerHTML = `<p class="small">${V(
    'Gửi bản ghi tới Groq để nhận dạng, không lưu lại. Bạn có thể tắt trong Hồ sơ.',
    'Your recording is sent to Groq for speech recognition and is not stored. You can turn this off in Profile.')}</p>
    <button class="btn soft sm" type="button">${V('Đồng ý và ghi âm', 'Agree and record')}</button>`;
  session.box.querySelector('button').addEventListener('click', async event => {
    if (!pronActive(session)) return;
    if (event?.currentTarget) event.currentTarget.disabled = true;
    await setVoiceConsent(true)?.catch(() => {});
    if (pronActive(session) && S.user?.voiceConsentAt) pronStart(session.item, session.opts);
  });
  return false;
}

// opts contains selectors for the controls and an optional callback for scoreable attempts.
async function pronStart(item, opts) {
  const box = $(opts.box), mic = $(opts.mic);
  if (!box || !mic || document.hidden || mic.disabled) return;
  if (pronSession?.mic === mic && pronSession.input?.state === 'recording') return pronSession.input.stop();
  pronStop();
  const session = { item, opts, box, mic, hint: $(opts.hint), onScore: opts.onScore };
  pronSession = session;
  if (!item?.ipa?.length || PRON_PROSODY.includes(item.category)) {
    box.innerHTML = pronSelfCheck(V('Mục này chưa hỗ trợ chấm tự động.', 'Automatic scoring is unavailable for this exercise.'));
    return;
  }
  if (!asrSupported()) {
    box.innerHTML = pronUnsupported();
    return;
  }
  if (!aiReady()) {
    box.innerHTML = pronSelfCheck(pronReason(cloudUserId() && navigator.onLine !== false ? 'privacy' : 'auth'));
    return;
  }

  pronMic(session, 'loading');
  try {
    ({ tk: session.tk, cats: session.cats } = await pronContent());
    if (!pronActive(session) || !pronConsent(session)) return;
    stopAudio();
    session.box.innerHTML = '';
    pronMic(session, 'starting');
    session.input = createSpeechInput({
      capture: asrCapture,
      transcribe: async samples => {
        if (!pronActive(session)) return '';
        return JSON.stringify(await pronCloudRun(samples, session.item.text));
      },
      onChange: (state, info) => pronChange(session, state, info),
      maxMs: PRON_MAX_MS,
    });
    await session.input.start();
  } catch {
    if (pronActive(session)) box.innerHTML = pronSelfCheck(pronReason('load'));
  } finally {
    if (pronActive(session) && session.input?.state !== 'recording') pronMic(session, 'idle');
  }
}

function pronStop() {
  if (typeof pronSampleStop === 'function') pronSampleStop();
  const session = pronSession;
  if (!session) return;
  pronSession = undefined;
  session.input?.cancel();
  pronCancelRun();
  pronMic(session, 'idle');
}
document.addEventListener('visibilitychange', () => { if (document.hidden) pronStop(); });
