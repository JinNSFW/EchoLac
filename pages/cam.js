'use strict';
// cam screen. Shared pieces live in components/.
VIEWS.cam = {
    render() {
      const demo = cameraDemo(), gps = photoGps();
      if (!gps) { location.hash = '#locate'; return ''; }
      return `
      <div class="cam ${gps.candidates.length ? 'near' : ''}" id="cam">
        <video id="cam-v" playsinline muted autoplay aria-label="${V('Khung xem camera', 'Camera preview')}"></video>
        <img class="shot" id="cam-shot" alt="${V('Ảnh bạn vừa chụp', 'The photo you just took')}" hidden>
        <div class="scan" aria-hidden="true"></div>
        <div class="cam-top">
          <a class="cam-btn" href="${demo ? '#locate' : '#explore'}" aria-label="${V('Đóng camera', 'Close camera')}">${icon('x')}</a>
          <div class="gps-chip" role="status" data-s="${gpsTone(gps)}">${icon('pin', 'sm')}<span>${demo ? V('Chế độ demo · Chỉ dùng ảnh', 'Demo mode · Image only') : esc(cameraGpsLabel(gps))}</span></div>
          <button class="cam-btn" id="torch" hidden aria-pressed="false" data-click="toggleTorchBtn" aria-label="${V('Đèn flash', 'Flash')}">${icon('bolt')}</button>
        </div>
        <div class="cam-guide" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
        <div class="cam-hint" id="cam-hint" role="status">${demo
          ? `${V('Ảnh được xử lý ngay trên thiết bị.', 'Images are processed on this device.')}<br><button class="btn sm mt-8" type="button" data-click="startCam">${V('Mở camera demo', 'Open demo camera')}</button>`
          : cameraLiveHint()}</div>
        <div class="cam-bottom">
          <label class="cam-side"><input type="file" accept="image/*" class="sr" data-change="usePhotoInput"><span class="cam-btn">${icon('image')}</span>${V('Chọn ảnh', 'Photo')}</label>
          <button class="shutter" id="shutter" data-click="shoot" disabled aria-label="${V('Chụp ảnh', 'Take photo')}"></button>
          <button class="cam-side" data-click="choosePlace" data-arg="manual"><span class="cam-btn">${icon('pin')}</span>${V('Chọn nơi', 'Choose')}</button>
        </div>
        <section class="rec" id="rec" hidden aria-live="polite"></section>
      </div>`;
    },
    mount: () => { if (!cameraDemo() && G.gps) startCam(); },
  };
function toggleTorchBtn(ev, el) { return toggleTorch(el); }
function usePhotoInput(ev, el) { return usePhoto(el.files[0]); }
