'use strict';
// camera screen. Shared pieces live in components/.
VIEWS.camera = {
    render: () => `
      <div class="tm" id="tm" data-state="intro">
        <video id="tm-v" playsinline muted autoplay aria-hidden="true"></video>
        <div class="tm-frame" aria-hidden="true"></div>
        <div class="tm-top">
          <a class="tm-btn" href="#explore" data-click="backIfHistory" aria-label="${V('Quay lại / Back', 'Back / Quay lại')}">${icon('left')}</a>
          <div class="tm-info">
            <p class="tm-label" id="tm-label" role="status" aria-live="polite"></p>
            <div class="tm-location">
              ${icon('pin', 'sm')}
              <span id="tm-location-status" role="status" tabindex="-1"></span>
              <span id="tm-location-actions"><button type="button" data-click="locateInScanner" aria-describedby="tm-location-help">${V('Dùng vị trí GPS', 'Use GPS location')}</button></span>
              <span class="sr" id="tm-location-help">${V('Để hiện địa danh được hỗ trợ ở gần bạn. Tọa độ ở lại trên máy.', 'Shows a supported place near you. Coordinates stay on this device.')}</span>
            </div>
          </div>
        </div>
        <section class="tm-panel" id="tm-panel"></section>
      </div>`,
    mount: () => (SC.ok ? startScan() : scanState('intro')),
  };
function backIfHistory(ev) { if (history.length > 1) { ev.preventDefault(); history.back(); } }
