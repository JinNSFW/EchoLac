'use strict';
// locate screen. Shared pieces live in components/.
VIEWS.locate = {
    render: () => `
      <div class="topbar reveal">
        <a class="icon-btn" href="#explore" aria-label="${V('Quay lại', 'Back')}">${icon('left')}</a>
        <h1>${V('Xác định vị trí', 'Location check')}</h1>
      </div>
      <div id="loc-body" aria-live="polite"><section class="card reveal"><div class="row" data-style="gap:12px"><span class="gps-dot" data-s="locating">${icon('pin')}</span><b>${V('Đang tìm vị trí…', 'Finding your location…')}</b></div></section></div>`,
    mount: () => locate().then(() => { const b = $('#loc-body'); if (b) { b.innerHTML = locateHtml(); observe(b); } }),
  };
