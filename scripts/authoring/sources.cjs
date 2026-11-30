const { fail, sha } = require('./store.cjs');

// Source import: TXT/MD UTF-8 text, or text already extracted from a PDF with "[[page N]]" markers (no PDF parser here).
const MAX_FILE_BYTES = 2 * 1024 * 1024;
const MAX_CHUNK_CHARS = 1500;
const PAGE = /^\s*\[\[page\s+(\d+)\]\]\s*$/i;

const slug = name => name.replace(/\.[^.]+$/, '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'file';

function lineSegments(text) {
  const segs = [];
  let start = 0, buf = [];
  const flush = end => {
    if (buf.length) segs.push({ locator: start === end ? `line ${start}` : `line ${start}-${end}`, text: buf.join('\n') });
    buf = [];
  };
  text.split(/\r\n|\r|\n/).forEach((line, i) => {
    const n = i + 1;
    if (!line.trim()) return flush(n - 1);
    if (!buf.length) start = n;
    buf.push(line);
    if (buf.join('\n').length > MAX_CHUNK_CHARS) flush(n);
  });
  flush(text.split(/\r\n|\r|\n/).length);
  return segs;
}

function pageSegments(text) {
  const segs = [];
  let page = null, buf = [];
  const flush = () => { if (page !== null && buf.join('').trim()) segs.push({ locator: `page ${page}`, text: buf.join('\n').trim() }); buf = []; };
  for (const line of text.split(/\r\n|\r|\n/)) {
    const m = PAGE.exec(line);
    if (m) { flush(); page = Number(m[1]); } else buf.push(line);
  }
  flush();
  return segs; // text before the first marker has no page and is ignored
}

function importSource(db, body) {
  const { name, kind, text } = body || {};
  if (typeof name !== 'string' || !name.trim() || name.length > 200) fail('INVALID_REQUEST', 'name is required');
  if (!['local_text', 'local_pdf'].includes(kind)) fail('UNSUPPORTED_FORMAT', 'kind must be local_text or local_pdf');
  const ext = (name.match(/\.([^.]+)$/) || [])[1]?.toLowerCase();
  if (!['txt', 'md', ...(kind === 'local_pdf' ? ['pdf'] : [])].includes(ext)) fail('UNSUPPORTED_FORMAT', 'Only .txt and .md files are accepted (PDF: import extracted text with [[page N]] markers).', 415);
  if (typeof text !== 'string') fail('UNSUPPORTED_FORMAT', 'text must be a UTF-8 string', 415);
  if (Buffer.byteLength(text) > MAX_FILE_BYTES) fail('TOO_LARGE', 'A file may not exceed 2 MiB.', 413);
  if (text.includes('�') || text.includes('\0')) fail('UNSUPPORTED_FORMAT', 'The file is not valid UTF-8 text.', 415);
  if (!text.trim()) fail('EXTRACT_FAILED', 'The file has no text.', 422);
  if (kind === 'local_pdf' && (text.startsWith('%PDF') || !/^\s*\[\[page\s+\d+\]\]\s*$/im.test(text))) {
    fail('EXTRACT_FAILED', 'No text layer with [[page N]] markers found. For a scanned PDF, run OCR outside this tool and import the text.', 422);
  }
  const raw = kind === 'local_pdf' ? pageSegments(text) : lineSegments(text);
  if (!raw.length) fail('EXTRACT_FAILED', 'No text segments could be extracted.', 422);
  const sourceId = 'src-' + slug(name), digest = sha(kind + '\n' + text);
  const prev = db.sources[sourceId];
  if (prev && prev.sha === digest) return view(prev);
  const record = { id: sourceId, name: name.trim(), kind, title: typeof body.title === 'string' && body.title.trim() ? body.title.trim().slice(0, 200) : name.replace(/\.[^.]+$/, ''),
    url: typeof body.url === 'string' && /^https:\/\//.test(body.url) ? body.url : undefined, sourceRevision: (prev?.sourceRevision || 0) + 1, sha: digest,
    chars: text.length, importedAt: new Date().toISOString(), segments: raw.map((s, i) => ({ id: `${sourceId}-s${i + 1}`, ...s })) };
  db.sources[sourceId] = record; // only reached after every check: a failed import leaves the previous revision untouched
  return view(record);
}

const view = r => ({ sourceId: r.id, sourceRevision: r.sourceRevision, segments: r.segments });

// Removes the source and everything derived from it, except lessons already approved/published: those keep only their
// evidence excerpts (inside the lesson) and a job stripped of source text.
function deleteSource(db, id) {
  if (!db.sources[id]) fail('NOT_FOUND', 'Unknown source', 404);
  delete db.sources[id];
  const kept = [];
  let jobs = 0, drafts = 0;
  for (const job of Object.values(db.jobs)) {
    if (!job.sources.some(s => s.sourceId === id)) continue;
    const reviewed = Object.entries(db.lessons).flatMap(([lid, l]) => Object.values(l.revisions).filter(r => r.jobId === job.jobId && ['approved', 'published'].includes(r.status)).map(() => lid));
    if (reviewed.length) { kept.push(...reviewed); job.sources.forEach(s => { s.segments = []; }); continue; }
    delete db.jobs[job.jobId]; jobs++;
    for (const d of Object.values(db.drafts)) if (d.jobId === job.jobId) { delete db.drafts[d.draftId]; drafts++; }
  }
  for (const [lid, l] of Object.entries(db.lessons)) {
    for (const [n, r] of Object.entries(l.revisions)) if (!db.drafts[r.draftId] && !['approved', 'published'].includes(r.status)) delete l.revisions[n];
    if (!Object.keys(l.revisions).length) delete db.lessons[lid];
  }
  return { removedSources: 1, removedJobs: jobs, removedDrafts: drafts, keptReviewed: [...new Set(kept)] };
}

module.exports = { importSource, deleteSource, MAX_FILE_BYTES };
