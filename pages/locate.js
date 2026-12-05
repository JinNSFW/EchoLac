'use strict';
// locate screen. Shared pieces live in components/.
VIEWS.locate = {
    render: () => `
      <div class="topbar reveal">
        <a class="icon-btn" href="${cameraDemo() ? './#explore' : '#explore'}" aria-label="${V('Quay lại', 'Back')}">${icon('left')}</a>
        <h1>${V('Xác định vị trí', 'Location check')}</h1>
      </div>
      ${cameraDemo() ? `<section class="card reveal">
        <span class="tag amber">${V('Chế độ demo', 'Demo mode')}</span>
        <p class="mt-8">${V('Dùng camera để nhận diện địa danh từ ảnh. GPS là tuỳ chọn và ảnh được xử lý trên máy.', 'Use the camera to recognise a landmark from an image. GPS is optional and images are processed on this device.')}</p>
        <button class="btn mt-16" type="button" data-click="openCameraDemo">${icon('camera')} ${V('Mở camera demo', 'Open demo camera')}</button>
        <button class="btn white mt-8" type="button" data-click="checkCameraLocation">${V('Kiểm tra GPS', 'Check GPS')}</button>
      </section>` : ''}
      <div id="loc-body" aria-live="polite"></div>`,
    mount() { if (!cameraDemo()) checkCameraLocation(); },
  };

async function checkCameraLocation() {
  const body = $('#loc-body');
  if (!body || body.hasAttribute('aria-busy')) return;
  body.setAttribute('aria-busy', 'true');
  body.innerHTML = `<section class="card mt-16"><div class="row" data-style="gap:12px"><span class="gps-dot" data-s="locating">${icon('pin')}</span><b>${V('Đang tìm vị trí…', 'Finding your location…')}</b></div></section>`;
  const gps = await readGpsMatch();
  if (!body.isConnected) return;
  G.gps = gps;
  body.innerHTML = locateHtml();
  body.removeAttribute('aria-busy');
  observe(body);
}
