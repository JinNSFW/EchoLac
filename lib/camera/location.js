'use strict';
// Browser GPS access.

function readGpsMatch() {
  if (!navigator.geolocation?.getCurrentPosition) return Promise.resolve(gpsMatch(null));
  return new Promise(res => navigator.geolocation.getCurrentPosition(
    p => res(gpsMatch({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy })),
    () => res(gpsMatch(null)),
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 })).catch(() => gpsMatch(null));
}

async function locate() { return (G.gps = await readGpsMatch()); }

// The live scanner's GPS is display-only: it does NOT write G.gps (photo confirmation calls locate() itself).
async function locateInScanner() {
  const status = $('#tm-location-status'), actions = $('#tm-location-actions');
  if (!status || !actions || status.getAttribute('aria-busy') === 'true') return;
  const button = actions.querySelector('button');
  // Move focus to the status before disabling the button, or it falls to <body> during the await.
  const hadFocus = !!button && actions.contains(document.activeElement);
  if (hadFocus) { status.tabIndex = -1; status.focus(); }
  status.setAttribute('aria-busy', 'true');
  status.textContent = V('Đang tìm vị trí…', 'Finding your location…');
  if (button) button.disabled = true;
  const result = await readGpsMatch();
  if (!status.isConnected) return;
  status.textContent = cameraGpsLabel(result);
  status.removeAttribute('aria-busy');
  const nearby = result.gpsStatus === 'available' && result.candidates.length;
  const retry = ['unavailable', 'inaccurate'].includes(result.gpsStatus)
    ? `<button type="button" data-click="locateInScanner">${V('Thử lại vị trí', 'Try location again')}</button>` : '';
  actions.innerHTML = nearby ? '' : `${retry}<button type="button" data-click="choosePlace" data-arg="manual">${V('Chọn nơi', 'Choose a place')}</button>`;
  if (hadFocus && status.isConnected) (actions.querySelector('button') || status).focus();
}
