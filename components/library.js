'use strict';
// Scenario search and library cards (R-01).

function libraryHtml() {
  return `
    <div class="row mt-24 reveal">
      <label class="search">${icon('search', 'sm')}<span class="sr">${V('Tìm', 'Search')}</span><input id="q" placeholder="${V('Tìm tình huống', 'Search scenarios')}" data-input="renderLib"></label>
      <button class="icon-btn" data-click="levelFilterSoon" aria-label="${V('Lọc', 'Filter')}">${icon('filter')}</button>
    </div>
    <div class="chips mt-16 reveal">${[['all', { vi: 'Tất cả', en: 'All' }], ...Object.entries(CATS)].map(([k, n]) => `<button class="chip ${S.libCat === k ? 'active' : ''}" data-click="setLibCat" data-arg="${k}">${L(n)}</button>`).join('')}</div>
    <div id="lib" class="mt-16">${libCards('')}</div>
    <div class="section-title mt-24"><span>${V('Học theo địa danh', 'Learn by landmark')}</span></div>
    <div id="ll-lib">${llLibCards()}</div>`;
}
// Landmark cards next to scenario cards (spec §3); they open the same #learn/<id> page as Camera.
function llLibCards() {
  const list = typeof listLandmarks === 'function' && listLandmarks();
  if (!list || !list.ok) { loadCatalog().then(r => { const b = $('#ll-lib'); if (b) b.innerHTML = r.ok ? llLibCards() : `<p class="tiny muted">${V('Chưa tải được danh mục địa danh.', 'The landmark catalog is unavailable.')}</p>`; }); return `<p class="tiny muted">${V('Đang tải…', 'Loading…')}</p>`; }
  return list.data.map(m => `<a class="loc-row" href="#learn/${esc(m.id)}"><span class="grow"><b>${esc(m.name.en)}</b><small>${esc(m.name.vi)} · ${m.lessonIds.length ? publishedLevels(m.id).data.join(' · ') : V('Chưa có bài', 'No lesson yet')}</small></span>${icon('chevR')}</a>`).join('');
}
function libCards(q) {
  const list = SCEN.filter(s => (S.libCat === 'all' || s.cat === S.libCat) && (!q || (s.en + ' ' + s.name.vi).toLowerCase().includes(q.toLowerCase())));
  if (!list.length) return `<div class="card center reveal"><p class="muted">${V('Không tìm thấy tình huống phù hợp.', 'No matching scenarios.')}</p></div>`;
  return list.map(s => {
    const lock = isLocked(s.id), done = S.done.includes(s.id);
    return `<a class="scen-card reveal" href="#scenario/${s.id}" data-click="guardLocked" data-arg="${s.id}">
      <div class="scen-img" data-style="background:linear-gradient(135deg,${s.bg[0]},${s.bg[1]})">${img(s.icon)}<span class="tag navy lvl">${s.level}</span><span class="dur">${s.min} ${V('phút', 'min')}</span>${done ? '<span class="bar" data-style="width:100%"></span>' : ''}</div>
      <div class="scen-body"><h3>${s.en}${lock ? ' 🔒' : ''}</h3>
        <div class="meta">${s.name.vi} • ${L(CATS[s.cat])} • ${s.persona.name}</div>
        <div class="meta2">${s.vocab.length} ${V('từ vựng', 'words')} · ${s.xp} XP${done ? ' · ' + V('Đã hoàn thành', 'Completed') : ''}</div></div>
    </a>`;
  }).join('');
}
