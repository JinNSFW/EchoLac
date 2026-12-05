'use strict';
// Camera lifecycle, photo capture and recognition.

function camIntro() {
  G.gps = null; // every run starts with a fresh GPS stage
  if (CL.intro) return camContinue();
  openSheet(`
    <h2>${V('Trước khi mở camera', 'Before we open the camera')}</h2>
    <p class="small muted mt-8">${V('Trình duyệt sẽ hỏi quyền. Bạn có thể từ chối và vẫn chọn địa điểm thủ công.', 'Your browser will ask for permission. You can say no and still choose a place by hand.')}</p>
    <div class="perm mt-16"><span class="ic">${icon('pin')}</span><div><b>${V('Vị trí', 'Location')}</b><p>${V('Để biết bạn đang ở gần địa danh nào được hỗ trợ. Chỉ kiểm tra lúc này, không lưu và không chia sẻ.', 'To see which supported landmark you are near. Checked only now, never saved or shared.')}</p></div></div>
    <div class="perm"><span class="ic">${icon('camera')}</span><div><b>Camera</b><p>${V('Để chụp một tấm ảnh địa danh. Ảnh ở lại trên máy này, không tải lên.', 'To take one photo of the landmark. It stays on this device and is never uploaded.')}</p></div></div>
    <button class="btn mt-24" data-click="camContinue">${V('Tiếp tục', 'Continue')}</button>
    <button class="btn white mt-16" data-click="choosePlace" data-arg="manual">${V('Chọn địa điểm thủ công', 'Choose a place manually')}</button>`);
}
const CAM_VIDEO = { video: { facingMode: { ideal: 'environment' } }, audio: false };
// Back camera first; a device or browser that cannot meet facingMode gets any camera instead of nothing.
function camOpen() {
  return navigator.mediaDevices.getUserMedia(CAM_VIDEO).catch(e => {
    if (!['OverconstrainedError', 'NotFoundError', 'TypeError'].includes(e?.name)) throw e;
    return navigator.mediaDevices.getUserMedia({ video: true, audio: false });
  });
}
// Runs inside the Continue tap: the camera prompt must come from the gesture, before the GPS wait, or mobile
// browsers may skip it. The stream is closed at once; #cam reopens it with the permission already granted.
function camContinue() {
  CL.intro = true; closeSheet();
  const go = () => { location.hash = '#locate'; };
  if (!navigator.mediaDevices?.getUserMedia) return go();
  camOpen().then(s => s.getTracks().forEach(t => t.stop()), () => {}).finally(go);
}
function openCameraDemo() {
  if (!cameraDemo()) return;
  if (location.hash !== '#cam') history.pushState(null, '', '#cam');
  route();
  startCam(); // request permission inside the demo button's tap, without waiting for GPS
}
const cameraLiveHint = () => V('Hướng camera vào một địa danh được hỗ trợ để bắt đầu học.', 'Point your camera at a supported landmark to start learning.');
async function startCam() {
  const cam = $('#cam'), v = $('#cam-v'), hint = $('#cam-hint');
  if (!cam || CL.tok) return;
  const tok = CL.tok = {};
  cam.classList.remove('nocam');
  hint.textContent = V('Đang mở camera…', 'Opening the camera…');
  if (!window.isSecureContext) return camFail('insecure');
  if (!navigator.mediaDevices?.getUserMedia) return camFail('');
  try {
    const s = await camOpen();
    if (CL.tok !== tok) return s.getTracks().forEach(t => t.stop()); // learner left while the permission prompt was open
    CL.stream = s;
    v.srcObject = s;
    await v.play();
    if (CL.tok !== tok) return;
    hint.textContent = cameraLiveHint();
    $('#shutter').disabled = false;
    if (s.getVideoTracks()[0]?.getCapabilities?.()?.torch) $('#torch').hidden = false;
  } catch (e) { if (CL.tok === tok) camFail(e.name); }
}
function camFail(name) {
  stopCam();
  const cam = $('#cam'), hint = $('#cam-hint');
  if (!cam || !hint) return;
  cam.classList.add('nocam');
  hint.innerHTML = `${['NotAllowedError', 'SecurityError'].includes(name)
    ? V('Camera đang bị chặn. Bật quyền camera trong cài đặt trình duyệt, chọn một ảnh có sẵn, hoặc chọn nơi thủ công.', 'Camera access is blocked. Allow it in your browser settings, pick a photo, or choose the place by hand.')
    : name === 'NotReadableError' ? V('Camera đang được ứng dụng khác dùng. Đóng ứng dụng đó rồi thử lại.', 'Another app is using the camera. Close it and try again.')
    : name === 'insecure' ? V('Camera chỉ mở được trên trang HTTPS. Hãy mở EchoLạc bằng địa chỉ https://.', 'The camera only opens on an HTTPS page. Open EchoLạc with an https:// address.')
    : V('Không mở được camera trên thiết bị này. Hãy chọn một ảnh có sẵn hoặc chọn nơi thủ công.', 'The camera can’t open on this device. Pick a photo or choose the place by hand.')}
    <br><button class="btn sm mt-8" type="button" data-click="startCam">${V('Thử lại', 'Try again')}</button>`;
}
function stopCam() { CL.tok = null; CL.stream?.getTracks().forEach(t => t.stop()); CL.stream = null; }
window.addEventListener('pagehide', stopCam);
window.addEventListener('pageshow', e => { if (e.persisted && cameraDemo() && location.hash === '#cam') route(); });
async function toggleTorch(b) {
  const tr = CL.stream?.getVideoTracks()[0], on = b.getAttribute('aria-pressed') !== 'true';
  try { await tr.applyConstraints({ advanced: [{ torch: on }] }); b.setAttribute('aria-pressed', on); } catch { toast(V('Không bật được đèn flash', 'Couldn’t switch the flash')); }
}
const setPhoto = url => { if (CL.photo.startsWith('blob:')) URL.revokeObjectURL(CL.photo); CL.photo = url; CL.photoFor = ''; };
function shoot() {
  const v = $('#cam-v');
  if (!CL.stream || !v.videoWidth) return;
  const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight;
  c.getContext('2d').drawImage(v, 0, 0);
  stopCam(); // one still, then the camera turns off: no footage keeps streaming
  c.toBlob(file => { if (v.isConnected && !CL.tok && $('#rec').hidden) usePhoto(file); }, 'image/jpeg', 0.85);
}
function usePhoto(file) {
  if (!file?.type?.startsWith('image/')) return file && toast(V('Hãy chọn một tệp ảnh', 'Please pick an image file'));
  stopCam(); setPhoto(URL.createObjectURL(file));
  recognise();
}
async function recognise() {
  const cam = $('#cam'), rec = $('#rec'), shot = $('#cam-shot'), g = photoGps(), demo = cameraDemo();
  cam.classList.add('scanning'); shot.src = CL.photo; shot.hidden = false; rec.hidden = false;
  rec.innerHTML = `<h2>${V('Đang xác minh…', 'Verifying…')}</h2><ol class="rec-steps">${[V('Kết quả khớp GPS', 'GPS matching result'), V('Khớp ảnh với ảnh tham chiếu', 'Image vs reference images'), V('Đối chiếu chéo', 'Cross-validation')].map(t => `<li><b>${t}</b><small></small></li>`).join('')}</ol><div id="rec-out"></div>`;
  const li = [...rec.querySelectorAll('li')], step = (i, st, note = '') => { li[i].dataset.s = st; li[i].querySelector('small').innerHTML = note; };
  const wait = ms => new Promise(r => setTimeout(r, ms)), gone = () => !rec.isConnected;
  step(0, gpsTone(g) === 'ok' ? 'done' : 'warn', demo ? V('Bỏ qua GPS trong chế độ demo', 'GPS skipped in demo mode') : `${V(...GPS_ST[g.gpsStatus])} · ${V(...GPS_MT[g.status])}`);
  step(1, 'run', V('Đang chạy model nhận diện ảnh…', 'Running the image model…'));
  const [scores] = await Promise.all([similarityService(CL.photo), wait(1100)]); if (gone()) return;
  const im = imageMatch(scores);
  step(1, im.status === 'matched' ? 'done' : im.status === 'uncertain' ? 'warn' : 'fail', `${V(...IMG_ST[im.status])}`);
  step(2, 'run'); await wait(600); if (gone()) return;
  const v = crossValidate(g, im);
  step(2, { confirmed: 'done', needs_confirmation: 'warn', rejected: 'fail' }[v.status], V(...XV_ST[v.status]));
  cam.classList.add('done'); rec.querySelector('h2').textContent = demo ? V('Kết quả demo · chỉ từ ảnh', 'Demo result · image only') : V('Kết quả xác minh', 'Verification result');
  $('#rec-out').innerHTML = imageHtml(im) + crossHtml(v) + actionsHtml(v)
    + (demo ? '' : `<details class="raw"><summary>${V('Kết quả có cấu trúc (JSON)', 'Structured result (JSON)')}</summary><pre>${esc(JSON.stringify({ ...v, reason: v.reason.en }, null, 2))}</pre></details>`);
}
