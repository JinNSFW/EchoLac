'use strict';
// GPS status and supported-place list.

const names = ids => ids.map(id => esc(loc(id).name.en)).join(', ');
const gpsTone = g => (g.gpsStatus !== 'available' || g.status === 'none' ? 'warn' : 'ok');
const gpsShort = g => (g.gpsStatus === 'unavailable' ? V('Không có GPS · chỉ xác minh bằng ảnh', 'No GPS · image-only check')
  : g.gpsStatus === 'inaccurate' ? V(`GPS chưa chính xác (±${km(g.approx.acc)})`, `GPS imprecise (±${km(g.approx.acc)})`)
  : g.status === 'none' ? V(...GPS_MT.none)
  : g.status === 'matched' ? `${V('Gần', 'Near')} ${names([g.candidates[0].id])} · ${km(g.candidates[0].d)}`
  : V(`${g.candidates.length} địa danh ở gần`, `${g.candidates.length} places nearby`));
const GPS_ST = { available: ['Khả dụng', 'Available'], unavailable: ['Không khả dụng', 'Unavailable'], inaccurate: ['Chưa chính xác', 'Inaccurate'] };
const GPS_MT = { matched: ['Khớp 1 nơi', 'Matched'], multiple: ['Nhiều ứng viên', 'Multiple candidates'], none: ['Không khớp GPS', 'No GPS match'] };
function cameraGpsLabel(g) {
  if (g.gpsStatus === 'unavailable') return V('Vị trí GPS chưa khả dụng', 'GPS location unavailable');
  if (g.gpsStatus !== 'available' || !g.candidates.length) return gpsShort(g);
  const nearest = g.candidates[0];
  return `${V('GPS · Gần', 'GPS · Near')} ${L(loc(nearest.id).name)} · ${km(nearest.d)}`;
}
function locateHtml() {
  const g = G.gps;
  return `
    <section class="card reveal${cameraDemo() ? ' mt-16' : ''}">
      <div class="row" data-style="gap:12px"><span class="gps-dot" data-s="${gpsTone(g)}">${icon('pin')}</span><div class="grow"><b>${gpsShort(g)}</b></div></div>
      <dl class="kv mt-16">
        <div><dt>${V('Trạng thái GPS', 'GPS status')}</dt><dd>${V(...GPS_ST[g.gpsStatus])}</dd></div>
        <div><dt>${V('Vị trí gần đúng', 'Approximate location')}</dt><dd>${g.approx ? `${g.approx.lat}, ${g.approx.lng} (±${km(g.approx.acc)})` : '—'}</dd></div>
        <div><dt>${V('Kết quả khớp GPS', 'GPS matching')}</dt><dd>${g.gpsStatus === 'available' ? V(...GPS_MT[g.status]) : V('Chưa đối chiếu', 'Not checked')}</dd></div>
        <div><dt>${V('Số ứng viên', 'Candidates')}</dt><dd>${g.candidates.length}</dd></div>
      </dl>
    </section>
    ${g.candidates.length ? `<div class="section-title reveal"><span>${V('Địa danh trong bán kính', 'Places within range')}</span></div>
      ${g.candidates.map(c => `<div class="loc-row reveal">${tile(loc(c.id))}<span class="grow"><b>${esc(loc(c.id).name.en)}</b><small>${km(c.d)} · ${V('bán kính', 'radius')} ${km(c.radius)} · ${c.refs} ${V('ảnh tham chiếu', 'reference image(s)')}</small></span></div>`).join('')}` : ''}
    <p class="tiny muted mt-16 reveal">${V('GPS chỉ thu hẹp khu vực tìm kiếm. Nó không xác nhận camera đang hướng vào đâu: bước khớp ảnh sẽ làm việc đó.', 'GPS only narrows the search area. It doesn’t confirm what the camera points at; image matching does that next.')}</p>
    ${cameraDemo() ? '' : `<div class="sticky-cta"><a class="btn" href="#cam">${icon('camera')} ${V('Tiếp: mở camera', 'Next: open camera')}</a></div>`}`;
}
