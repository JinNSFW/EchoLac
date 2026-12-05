'use strict';
// Camera verification results, confirmation and lesson navigation.

const IMG_ST = { matched: ['Khớp', 'Matched'], uncertain: ['Chưa chắc chắn', 'Uncertain'], no_match: ['Không khớp', 'No match'] };
const XV_ST = { confirmed: ['Đã xác nhận', 'Confirmed'], needs_confirmation: ['Cần bạn xác nhận', 'Needs your confirmation'], rejected: ['Bị từ chối', 'Rejected'] };
const AGREE = { agree: ['Đồng thuận', 'Agree'], conflict: ['Mâu thuẫn', 'Conflict'], image_only: ['Chỉ có ảnh (không GPS)', 'Image only (no GPS)'], image_failed: ['Ảnh thất bại, chỉ có GPS', 'Image failed, GPS only'], none: GPS_MT.none };
const toneOf = v => (v.status === 'confirmed' ? 'ok' : v.status === 'rejected' || v.agreement === 'conflict' ? 'bad' : 'warn');
// Screen 3: what the image matcher saw, next to the reference it was compared with
function imageHtml(im) {
  const best = loc(im.bestId), sample = best && !best.referenceImages[0];
  return `<section class="vsec"><h3>${V('Khớp ảnh', 'Image matching')}</h3>
    <div class="cmp">
      <figure><img src="${esc(CL.photo)}" alt="${V('Ảnh của bạn', 'Your photo')}"><figcaption>${V('Ảnh của bạn', 'Your photo')}</figcaption></figure>
      <figure>${best ? `<img src="${esc(refUrl(best))}" alt="${V('Ảnh tham chiếu', 'Reference image')} ${esc(best.name.en)}">` : `<div class="cmp-empty">${icon('image')}</div>`}<figcaption>${best ? `${V('Tham chiếu', 'Reference')}${best.referenceImages[0]?.sample || sample ? V(' · mẫu minh hoạ', ' · sample illustration') : ''}` : V('Không có ảnh khớp', 'No matching reference')}</figcaption></figure>
    </div>
    <dl class="kv">
      <div><dt>${V('Trạng thái', 'Status')}</dt><dd><span class="st ${im.status === 'matched' ? 'ok' : im.status === 'uncertain' ? 'warn' : 'bad'}">${V(...IMG_ST[im.status])}</span></dd></div>
      <div><dt>${V('Ứng viên tốt nhất', 'Best visual candidate')}</dt><dd>${best ? esc(best.name.en) : '—'}</dd></div>
      <div><dt>${V('Điểm từ mô hình', 'Model score')}</dt><dd>${im.service ? im.score.toFixed(2) : '—'}</dd></div>
    </dl>
    ${im.service ? '' : `<p class="tiny muted mt-8">${V('Không tải được model nhận diện ảnh (kiểm tra kết nối mạng), nên không có điểm số và ảnh không xác nhận nơi nào.', 'The image model couldn’t load (check your connection), so there is no score and the photo confirms nothing.')}</p>`}
  </section>`;
}
// Screen 4: both results side by side, then the verdict
function crossHtml(v) {
  const g = v.gps, im = v.image;
  const gpsCell = cameraDemo() ? V('Bỏ qua trong chế độ demo', 'Skipped in demo mode')
    : g.gpsStatus === 'unavailable' ? V('Không khả dụng', 'Unavailable') : g.status === 'none' ? V(...GPS_MT.none) : `${names(g.candidates.map(c => c.id))}${g.gpsStatus === 'inaccurate' ? V(' (chưa chính xác)', ' (inaccurate)') : ''}`;
  const imgCell = im.status === 'matched' ? names([im.bestId]) : im.status === 'uncertain' ? `${V('Chưa chắc', 'Unsure')}: ${names([im.bestId])}?` : im.service ? V('Không nhận diện được', 'Not recognised') : V('Chưa kết nối dịch vụ', 'No service connected');
  return `<section class="vsec"><h3>${V('Đối chiếu chéo', 'Cross-validation')}</h3>
    <table class="xv"><tbody>
      <tr><th scope="row">${V('Khớp GPS', 'GPS matching')}</th><td>${gpsCell}</td></tr>
      <tr><th scope="row">${V('Khớp ảnh', 'Image matching')}</th><td>${imgCell}</td></tr>
      <tr><th scope="row">${V('Đồng thuận', 'Agreement')}</th><td>${V(...AGREE[v.agreement])}</td></tr>
      <tr><th scope="row">${V('Kết quả cuối', 'Final result')}</th><td><b>${v.finalId ? names([v.finalId]) : '—'}</b></td></tr>
    </tbody></table>
    <div class="verdict ${toneOf(v)}">${icon(toneOf(v) === 'ok' ? 'check' : toneOf(v) === 'bad' ? 'x' : 'bulb')}<div><b>${V(...XV_ST[v.status])}</b><p>${esc(L(v.reason))}</p></div></div>
  </section>`;
}
const retakeBtn = () => `<button class="btn white sm grow" data-click="${cameraDemo() ? 'openCameraDemo' : 'route'}">${icon('refresh', 'sm')} ${V('Chụp lại', 'Retake')}</button>`;
function actionsHtml(v) {
  const dist = id => v.gps.candidates.find(c => c.id === id)?.d;
  if (v.status === 'confirmed') return `<button class="btn mt-16" data-click="placeResult" data-args="${esc(JSON.stringify([v.finalId, 'auto']))}">${V('Bắt đầu học', 'Start learning')}: ${names([v.finalId])} ${icon('right')}</button>
    <div class="row mt-16" data-style="gap:10px">${retakeBtn()}<button class="btn white sm grow" data-click="choosePlace" data-arg="manual">${V('Không phải nơi này', 'Not this place')}</button></div>`;
  if (v.status === 'rejected') return `<a class="btn mt-16" href="#roleplay">${icon('chat')} ${V('Luyện tiếng Anh chung', 'Practise general English')}</a>
    <div class="row mt-16" data-style="gap:10px">${retakeBtn()}<a class="btn white sm grow" href="#explore">${V('Địa danh được hỗ trợ', 'Supported places')}</a></div>`;
  return `<p class="rec-q">${V('Chọn nơi đúng (bạn tự xác nhận, không phải xác minh tự động)', 'Pick the right place (your confirmation, not automatic verification)')}</p>
    ${[...new Set(v.options)].map(id => locRow(loc(id), dist(id), 'manual')).join('')}
    <div class="row mt-16" data-style="gap:10px">${retakeBtn()}<button class="btn white sm grow" data-click="choosePlace" data-arg="manual">${V('Nơi khác', 'Somewhere else')}</button></div>`;
}
const tile = l => `<span class="tile-3d sm" data-style="background:linear-gradient(145deg,${esc(l.bg[0])},${esc(l.bg[1])})">${landmarkArt(l.id) || img(l.icon)}</span>`;
const locRow = (l, d, how, right = '') => `<button class="loc-row" data-click="${how === 'library' ? 'openLesson' : 'placeResult'}" data-args="${esc(JSON.stringify([l.id, how]))}">${tile(l)}<span class="grow"><b>${esc(l.name.en)}</b><small>${esc(l.name.vi)}${d != null ? ' · ' + km(d) : ''}</small></span>${right}${icon('chevR')}</button>`;
function choosePlace(how) {
  openSheet(`<h2>${V('Chọn địa điểm', 'Choose a place')}</h2><p class="small muted mt-8">${how === 'manual' ? V('Bạn tự xác nhận nơi này. Bài học sẽ ghi rõ là xác nhận thủ công.', 'You confirm this place yourself. The lesson will say it was confirmed by hand.') : V('Học kiểu thư viện, không xác minh vị trí.', 'Library study, no location check.')}</p><div class="mt-16">${LOCS.map(l => locRow(l, null, how)).join('')}</div>`);
}
// how: 'auto' = photo and GPS agree, 'scan' = live model suggestion, 'manual' = learner selected, 'library' = no check
function setVerify(id, how) {
  S.learnTab = 'discover';
  CL.verify = { id, how };
  CL.photoFor = ['auto', 'manual'].includes(how) && CL.photo ? id : '';
}
function openLesson(id, how) { setVerify(id, how); location.hash = '#learn/' + id; }

// Camera result (owner 30/11): the place information first, then the ways to learn. Facts and sources come from the
// published lesson when there is one, else from assets/data/locations.js; without a published lesson the steps stay closed.
const PR_WAYS = [['read', 'Đọc & nghe', 'Read & listen', 'book'], ['speak', 'Nói', 'Speak', 'mic'], ['quiz', 'Quiz', 'Quiz', 'check']];
function placeResult(id, how) {
  setVerify(id, how);
  openSheet(`<div id="pr" aria-busy="true"><p role="status">${V('Đang tải thông tin…', 'Loading information…')}</p></div>`);
  loadCatalog().then(r => { const box = $('#pr'); if (box) { box.removeAttribute('aria-busy'); box.innerHTML = placeResultHtml(id, r.ok); } });
}
function prLesson(id) {
  const lv = publishedLevels(id);
  return lv.ok && lv.data.length ? lessonFor(id, lv.data[0]).data : null;
}
const prSource = s => (llHttps(s.url) ? `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title || s.label)}</a>` : esc(s.title || s.label));
function placeResultHtml(id, catOk) {
  const l = loc(id), lm = catOk ? getLandmark(id) : null, lesson = catOk ? prLesson(id) : null;
  const name = lm?.ok ? lm.data.name : l.name;
  const facts = lesson ? lesson.facts.map(f => f.text) : [l.description, ...(l.interestingFacts || [])];
  const srcs = lesson ? lesson.facts.flatMap(f => f.sources) : l.sources || [];
  const uniq = [...new Map(srcs.map(s => [s.title || s.label, s])).values()];
  const tag = lesson ? (catalogIsFixture() ? `<p class="ll-draft" role="note">${V('Bản nháp local · chưa duyệt', 'Local draft · not reviewed')}</p>` : '')
    : `<span class="tag">${V('Thông tin chờ kiểm duyệt', 'Facts pending review')}</span>`;
  const why = !catOk ? V('Không tải được danh mục bài học', 'Could not load the lesson catalog')
    : lm?.ok ? V('Bài đang chờ duyệt nội dung', 'Lesson awaiting content review') : V('Chưa có bài cho địa danh này', 'No lesson for this place yet');
  const way = ([step, vi, en, ic]) => (lesson
    ? `<button class="loc-row pr-way" data-click="openLearnStep" data-args="${esc(JSON.stringify([id, step]))}">${icon(ic)}<span class="grow"><b>${V(vi, en)}</b></span>${icon('chevR')}</button>`
    : `<button class="loc-row pr-way pr-off" aria-disabled="true" aria-describedby="pr-why">${icon(ic)}<span class="grow"><b>${V(vi, en)}</b><small>${V('Chưa mở', 'Not open yet')}</small></span></button>`);
  return `${tag}<h2 id="pr-h" lang="vi">${esc(name.vi)}</h2><p class="muted" lang="en">${esc(name.en)}</p>
    <ul class="pr-facts">${facts.slice(0, 3).map(t => `<li>${esc(L(t))}</li>`).join('')}</ul>
    <p class="tiny muted pr-src">${V('Nguồn', 'Sources')}: ${uniq.map(prSource).join(' · ') || '—'}</p>
    <h3 class="mt-16">${V('Cách học', 'Ways to learn')}</h3>
    ${PR_WAYS.map(way).join('')}${lesson ? '' : `<p id="pr-why" class="small muted">${V('Chưa mở', 'Not open yet')} · ${why}</p>`}
    ${voiceGuideButton(id)}
    <button class="btn white mt-16" data-click="openLesson" data-args="${esc(JSON.stringify([id, CL.verify.how]))}">${V('Bài học tại chỗ', 'On-the-spot lesson')}</button>
    ${CL.verify.how === 'scan' ? `<button class="btn white mt-16" data-click="rescanFromSheet">${icon('scan')} ${V('Quét lại', 'Scan again')}</button>
    <button class="btn white mt-16" data-click="choosePlace" data-arg="manual">${V('Không phải nơi này', 'Not this place')}</button>` : ''}`;
}
// The step travels in a module variable: lib/router.js passes only one hash argument.
function openLearnStep(id, step) {
  if (location.hash === '#learn/' + id) { closeSheet(); return llOpenStep(step); } // same hash fires no hashchange
  llPendingStep = step; location.hash = '#learn/' + id;
}
function verifyTag(id) {
  const v = CL.verify?.id === id ? CL.verify : { how: 'library' };
  return v.how === 'auto' ? `<span class="tag green">${icon('check', 'sm')} ${V('GPS và ảnh cùng khớp', 'GPS and image agree')}</span>`
    : v.how === 'scan' ? `<span class="tag amber">${V('Gợi ý từ Camera · chưa kiểm tra GPS', 'Camera suggestion · GPS not checked')}</span>`
    : v.how === 'manual' ? `<span class="tag amber">${V('Bạn tự xác nhận', 'Confirmed by you')}</span>`
    : `<span class="tag">${V('Học từ thư viện · không xác minh vị trí', 'Library study · location not checked')}</span>`;
}
function clearCamSheet() {
  openSheet(`<h2>${V('Xoá lịch sử học?', 'Delete learning history?')}</h2><p class="muted mt-8">${V('Tiến độ học của mọi địa danh và ảnh đang mở sẽ bị xoá. Không thể hoàn tác.', 'Lesson progress for every place and any open photo will be deleted. This can’t be undone.')}</p>
    <button class="btn mt-24" data-click="clearCam">${icon('trash')} ${V('Xoá', 'Delete')}</button><button class="btn white mt-16" data-click="closeSheet">${V('Huỷ', 'Cancel')}</button>`);
}
function clearCam() { S.cam = {}; setPhoto(''); CL.verify = null; saveProgressField('cam', true); route(); toast(V('Đã xoá lịch sử học', 'Learning history deleted')); }
