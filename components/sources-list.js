'use strict';
// Profile > Settings: sources and licences (AC-5), from assets/data/learning/sources.json via loadSources(). Owner: UI agent A.

function sourcesHtml() {
  return `<details class="set-row src" id="sources">
    <summary id="sources-toggle"><span class="ic">${icon('book')}</span><span class="grow">${V('Nguồn & giấy phép', 'Sources & licences')}</span><span class="src-chev">${icon('right', 'sm')}</span></summary>
    <ul class="src-list" id="sources-list" aria-live="polite"><li class="small muted">${V('Đang tải danh sách nguồn…', 'Loading sources…')}</li></ul>
  </details>`;
}

async function sourcesMount() {
  const ul = $('#sources-list');
  if (!ul) return;
  const res = await loadSources();
  if (ul !== $('#sources-list')) return;
  ul.innerHTML = res.ok ? res.data.map(sourceItem).join('')
    : `<li class="small muted">${V('Chưa tải được danh sách nguồn. Kiểm tra mạng rồi mở lại trang.', 'Could not load the source list. Check your connection and reopen this page.')}</li>`;
}

const srcLink = (url, text) => (/^https:\/\//i.test(url || '')
  ? `<a class="link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${text}</a>` : '');

function sourceItem(s) {
  const status = { dropped: V('Đã bỏ', 'Dropped'), skipped: V('Không dùng', 'Not used') }[s.status];
  const tatoeba = s.id === 'tatoeba' // Tatoeba attribution: link to tatoeba.org and name the licence
    ? `<p class="tiny">${V('Câu ví dụ từ', 'Example sentences from')} ${srcLink('https://tatoeba.org', 'Tatoeba')} · ${srcLink('https://creativecommons.org/licenses/by/2.0/fr/', 'CC BY 2.0 FR')}</p>` : '';
  return `<li class="src-item">
    <p class="src-name">${srcLink(s.url, esc(s.name)) || esc(s.name)}${status ? ` <span class="tag">${status}</span>` : ''}</p>
    ${s.author ? `<p class="tiny muted">${esc(s.author)}</p>` : ''}
    <p class="tiny">${V('Giấy phép', 'Licence')}: ${srcLink(s.licenseUrl, esc(s.license)) || esc(s.license)}</p>
    ${s.usedFor ? `<p class="tiny muted">${esc(L(s.usedFor))}</p>` : ''}
    ${tatoeba}
    ${s.note ? `<p class="tiny src-note">${esc(L(s.note))}</p>` : ''}
  </li>`;
}
