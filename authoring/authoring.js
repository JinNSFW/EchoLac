'use strict';
// Local lesson-authoring UI (docs/landmark-learning-spec.md §4), served only by scripts/authoring-serve.cjs on 127.0.0.1.
// The CSP forbids inline script/style, so every handler is attached here. File contents and server data are untrusted:
// they are rendered with textContent only. A failed import or request never clears the sources or draft already shown.
const $ = s => document.querySelector(s);
const A = { sources: [], skip: new Set(), job: null, sel: null };

function el(tag, props = {}, ...kids) {
  const n = Object.assign(document.createElement(tag), props);
  kids.flat().forEach(k => n.append(k));
  return n;
}
async function api(method, url, body) {
  const auth = await window.authoringAuth?.headers();
  const res = await fetch(url, { method, headers: { ...auth, ...(body && { 'Content-Type': 'application/json' }) },
    body: body ? JSON.stringify(body) : undefined });
  let out;
  try { out = await res.json(); } catch { out = { ok: false, code: 'INTERNAL', message: 'Bad server response (' + res.status + ')' }; }
  return out;
}
const errText = r => `${r.code || 'ERROR'}: ${r.message || 'Lỗi không rõ'}`;
const status = t => { $('#a-status').textContent = t; };

async function loadLandmarks() {
  const select = $('#a-landmark'), error = $('#a-landmark-err'), retry = $('#a-landmark-retry');
  select.disabled = $('#a-prompt-btn').disabled = true;
  retry.hidden = true;
  error.textContent = '';
  try {
    const response = await api('GET', '/api/landmarks');
    if (!response.ok) throw new Error(errText(response));
    if (!response.data.length) throw new Error('Danh mục chưa có địa danh.');
    const previous = select.value;
    select.replaceChildren(...response.data.map(({ id, name }) => el('option', { value: id, textContent: name.vi })));
    select.value = response.data.some(place => place.id === previous) ? previous : response.data[0].id;
    select.disabled = $('#a-prompt-btn').disabled = false;
  } catch (err) {
    error.textContent = 'Không tải được danh sách địa danh. ' + err.message;
    retry.hidden = false;
  }
}

// ---- Sources ----
async function loadSources() {
  const r = await api('GET', '/api/sources');
  if (!r.ok) return status('Không tải được danh sách nguồn: ' + errText(r));
  A.sources = r.data;
  paintSources();
}
function paintSources() {
  $('#a-sources').replaceChildren(...A.sources.map(s => el('li', {},
    el('span', { textContent: `${s.name} · r${s.sourceRevision} · ${s.kind} · ${s.segments.length} đoạn` }),
    el('button', { type: 'button', textContent: 'Xóa', className: 'a-small', onclick: () => removeSource(s) }))));
  $('#a-segments').replaceChildren(...A.sources.map(s => el('article', { className: 'a-src' },
    el('h3', { textContent: s.title || s.name }),
    ...s.segments.map(g => el('label', { className: 'a-seg' },
      el('input', { type: 'checkbox', checked: !A.skip.has(g.id), onchange: e => { e.target.checked ? A.skip.delete(g.id) : A.skip.add(g.id); } }),
      el('span', { className: 'a-loc', textContent: g.locator }),
      el('span', { className: 'a-text', textContent: g.text }))))));
  if (!A.sources.length) $('#a-segments').replaceChildren(el('p', { className: 'a-hint', textContent: 'Chưa có nguồn. Chọn tệp ở cột trái.' }));
}
async function removeSource(s) {
  if (!confirm(`Xóa nguồn "${s.name}" và các bản nháp dùng nó? Trích đoạn đã duyệt vẫn được giữ.`)) return;
  const r = await api('DELETE', '/api/sources/' + encodeURIComponent(s.id));
  if (!r.ok) return status('Không xóa được: ' + errText(r));
  status(`Đã xóa ${s.name}.`);
  await loadSources(); loadLessons();
}
// Strict UTF-8: a file that is not valid UTF-8 is refused here and never replaces an earlier source.
async function readFiles(files) {
  const err = $('#a-file-err'), msgs = [];
  err.textContent = '';
  if (files.length > 5) { err.textContent = 'Tối đa 5 tệp mỗi lượt.'; return; }
  for (const f of files) {
    if (!/\.(txt|md)$/i.test(f.name)) { msgs.push(`${f.name}: chỉ nhận .txt hoặc .md (PDF: dán văn bản đã trích kèm [[page N]]).`); continue; }
    if (f.size > 2 * 1024 * 1024) { msgs.push(`${f.name}: lớn hơn 2 MiB.`); continue; }
    let text;
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(await f.arrayBuffer()); } catch { msgs.push(`${f.name}: không phải văn bản UTF-8 hợp lệ.`); continue; }
    const r = await api('POST', '/api/sources', { name: f.name, kind: $('#a-pdf').checked ? 'local_pdf' : 'local_text', text });
    if (!r.ok) msgs.push(`${f.name}: ${errText(r)}`);
  }
  err.textContent = msgs.join('\n');
  $('#a-files').value = '';
  await loadSources();
  status(msgs.length ? 'Một số tệp chưa nhập được; các nguồn trước vẫn giữ nguyên.' : 'Đã nhập tài liệu.');
}

// ---- Prompt and draft ----
async function preparePrompt() {
  const sourceIds = A.sources.map(s => s.id);
  const segmentIds = A.sources.flatMap(s => s.segments.map(g => g.id)).filter(id => !A.skip.has(id));
  const body = { landmarkId: $('#a-landmark').value.trim(), level: $('#a-level').value, strand: $('#a-strand').value, topic: $('#a-topic').value.trim(),
    learnerGroup: $('#a-group').value.trim(), sourceIds, segmentIds };
  const r = await api('POST', '/api/prompt', body);
  if (!r.ok) return status('Chưa tạo được prompt: ' + errText(r));
  A.job = r.data;
  $('#a-prompt').value = r.data.text;
  status(`Prompt sẵn sàng cho ${r.data.lessonId} r${r.data.revision}.`);
}
async function copyPrompt() {
  try { await navigator.clipboard.writeText($('#a-prompt').value); status('Đã copy prompt.'); } catch { $('#a-prompt').select(); status('Trình duyệt chặn copy; prompt đã được chọn, bấm Ctrl+C.'); }
}
function paintIssues(title, issues, bad = issues.length > 0) {
  $('#a-issues').replaceChildren(el('p', { className: bad ? 'a-err' : 'a-ok', textContent: title }),
    el('ul', {}, ...issues.map(i => el('li', { textContent: `${i.code || ''} ${i.path || ''}: ${i.message || ''}` }))));
}
async function importJson() {
  if (!A.job) return paintIssues('Hãy chuẩn bị prompt trước để có mã job.', [], true);
  const r = await api('POST', '/api/drafts', { jobId: A.job.jobId, json: $('#a-json').value });
  if (!r.ok) return paintIssues('Chưa lưu được nháp · ' + errText(r), r.issues || [], true);
  paintIssues(r.data.issues.length ? `Đã lưu nháp r${r.data.revision} với ${r.data.issues.length} vấn đề cần sửa.` : `Bản nháp r${r.data.revision} hợp lệ. Vẫn là nháp cho đến khi có người duyệt.`, r.data.issues);
  loadLessons();
}

// ---- Review ----
async function loadLessons() {
  const r = await api('GET', '/api/lessons');
  if (!r.ok) return status('Không tải được danh sách bài: ' + errText(r));
  $('#a-lessons').replaceChildren(...r.data.flatMap(l => l.revisions.map(v => el('li', {},
    el('button', { type: 'button', className: 'a-pick' + (A.sel && A.sel.lessonId === l.lessonId && A.sel.revision === v.revision ? ' on' : ''),
      textContent: `${l.lessonId} · r${v.revision} · ${v.status}${v.reviewedBy ? ' · ' + v.reviewedBy : ''}`, onclick: () => pick(l.lessonId, v) })))));
}
async function pick(lessonId, v) {
  const selected = { lessonId, revision: v.revision, draftId: v.draftId, status: v.status, draft: null };
  A.sel = selected;
  $('#a-confirm').checked = false;
  $('#a-review-err').textContent = '';
  $('#a-sel').textContent = `${lessonId} r${v.revision} (${v.status})`;
  $('#a-preview').textContent = 'Đang tải nội dung bản nháp…';
  loadLessons();
  try {
    const response = await api('GET', '/api/drafts/' + encodeURIComponent(selected.draftId));
    if (A.sel !== selected) return;
    if (!response.ok) throw new Error(errText(response));
    selected.draft = response.data;
    paintPreview(selected.draft);
  } catch (error) {
    if (A.sel === selected) $('#a-preview').textContent = 'Không tải được bản nháp. ' + error.message;
  }
}
function paintPreview(draft) {
  const lesson = draft.lesson;
  const snapshots = draft.sources || [];
  const sources = new Map(snapshots.map(s => [s.sourceId, s.title]));
  const facts = Array.isArray(lesson.facts) ? lesson.facts.filter(Boolean) : [];
  const evidence = facts.map(fact => el('li', {},
    el('strong', { textContent: fact.text?.vi || fact.id || 'Dữ kiện' }),
    el('ul', {}, ...(Array.isArray(fact.evidence) ? fact.evidence.filter(Boolean) : []).map(e => el('li', {
      textContent: [sources.get(e.sourceId) || e.sourceId, e.location, e.excerpt].filter(Boolean).join(' · '),
    })))));
  $('#a-preview').replaceChildren(el('details', { open: true },
    el('summary', { textContent: 'Xem bản nháp và nguồn' }),
    el('h3', { textContent: lesson.title?.vi || draft.lessonId }),
    el('p', { textContent: lesson.reading?.vi || 'Chưa có bài đọc.' }),
    el('ul', {}, ...evidence),
    el('details', {}, el('summary', { textContent: 'Đoạn nguồn gốc đã dùng trong bản này' }),
      ...snapshots.map(source => el('section', {},
        el('h3', { textContent: source.title }),
        ...(source.segments || []).map(segment => el('p', { className: 'a-text', textContent: segment.locator + '\n' + segment.text }))))),
    el('details', {}, el('summary', { textContent: 'Toàn bộ nội dung và kết quả kiểm tra' }),
      el('pre', { className: 'a-text', textContent: JSON.stringify({ lesson, issues: draft.issues }, null, 2) }))));
}
function reviewTime(value) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})$/.exec(value.trim());
  if (!match) return '';
  const [, day, month, year, hour, minute] = match;
  const at = Date.parse(`${year}-${month}-${day}T${hour}:${minute}:00+07:00`);
  if (!Number.isFinite(at)) return '';
  const vietnamDate = new Date(at + 7 * 3600000).toISOString();
  return vietnamDate.slice(0, 10) === `${year}-${month}-${day}` ? new Date(at).toISOString() : '';
}

async function review(transition) {
  const err = $('#a-review-err');
  err.textContent = '';
  const selected = A.sel;
  if (!selected?.draft) { err.textContent = 'Chọn bài và mở nội dung bản nháp trước.'; return; }
  const body = { lessonId: selected.lessonId, expectedRevision: selected.revision, expectedDraftId: selected.draftId, transition };
  if (transition === 'approve' || transition === 'publish') {
    if (!$('#a-confirm').checked) { err.textContent = 'Cần đánh dấu ô xác nhận đã có người duyệt thật.'; return; }
    const when = reviewTime($('#a-date').value);
    if (transition === 'approve' && !when) { err.textContent = 'Nhập ngày giờ dạng dd/mm/yyyy hh:mm theo giờ Việt Nam.'; return; }
    body.reviewEvidence = { reviewedBy: $('#a-reviewer').value.trim(), reviewedAt: when, confirmed: true,
      sourceRevisions: (selected.draft.sources || []).map(s => ({ sourceId: s.sourceId, sourceRevision: s.sourceRevision })) };
  }
  const r = await api('POST', '/api/review', body);
  if (A.sel !== selected) { if (r.ok) loadLessons(); return; }
  if (!r.ok) { err.textContent = errText(r); return; }
  A.sel.status = r.data.status;
  $('#a-sel').textContent = `${r.data.lessonId} r${r.data.revision} (${r.data.status})`;
  status(`${r.data.lessonId} r${r.data.revision} → ${r.data.status}${r.data.synced ? ' · Đã đồng bộ Supabase.' : ''}`);
  loadLessons();
}
async function exportCatalog() {
  const err = $('#a-export-err');
  err.textContent = '';
  if (!$('#a-export-ok').checked) { err.textContent = 'Cần đánh dấu ô xác nhận trước khi xuất.'; return; }
  const r = await api('POST', '/api/export', { confirmed: true });
  if (!r.ok) { err.textContent = errText(r) + (r.issues ? '\n' + r.issues.map(i => i.message || i).join('\n') : ''); return; }
  status(`Đã xuất catalogVersion ${r.data.catalogVersion}: ${r.data.lessonIds.join(', ') || '(không có bài)'}.`);
}

document.addEventListener('DOMContentLoaded', () => {
  $('#a-landmark-retry').addEventListener('click', loadLandmarks);
  $('#a-files').addEventListener('change', e => readFiles([...e.target.files]));
  $('#a-prompt-btn').addEventListener('click', preparePrompt);
  $('#a-copy').addEventListener('click', copyPrompt);
  $('#a-import').addEventListener('click', importJson);
  $('#a-export').addEventListener('click', exportCatalog);
  document.querySelectorAll('[data-t]').forEach(b => b.addEventListener('click', () => review(b.dataset.t)));
  const load = () => { loadLandmarks(); loadSources(); loadLessons(); };
  if (window.authoringAuth) window.authoringAuth.start(load);
  else load();
});
