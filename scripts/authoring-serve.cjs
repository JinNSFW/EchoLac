const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { root } = require('./project.cjs');
const { AuthoringError, openStore, latestRevision } = require('./authoring/store.cjs');
const { importSource, deleteSource } = require('./authoring/sources.cjs');
const { createJob, importDraft } = require('./authoring/drafts.cjs');
const { reviewTransition, exportCatalog, buildCatalog, catalogSummary } = require('./authoring/review.cjs');
const { authoringCloud, SDK } = require('./authoring/cloud.cjs');
const { cloudConfig } = require('./env.cjs');
const { validateCatalog } = require('../lib/landmark-schema.js');

// Local lesson-authoring tool (spec §4): loopback only, same guards as scripts/admin-serve.cjs. Sources, drafts and review records live in
// authoring-data/ (gitignored, outside scripts/site.cjs's allowlist). The UI files authoring/* are served by a fixed allowlist and never built.
const UI_DIR = path.join(root, 'authoring');
const BASE_CATALOG = path.join(root, 'assets/data/landmark-learning.v1.json');
const FILES = { 'index.html': 'text/html; charset=utf-8', 'authoring.js': 'text/javascript; charset=utf-8', 'authoring.css': 'text/css; charset=utf-8' };
const MAX_BODY = 4 * 1024 * 1024; // one 2 MiB file, JSON-escaped, plus envelope
const CSP = ["default-src 'none'", "script-src 'self'", "style-src 'self'", "img-src 'self' data:", "connect-src 'self'",
  "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'", "object-src 'none'"].join('; ');
const HEADERS = { 'Content-Security-Policy': CSP, 'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Opener-Policy': 'same-origin', 'Cache-Control': 'no-store' };

function createAuthoringServer(options = {}) {
  const dataDir = options.dataDir || path.join(root, 'authoring-data');
  const exportFile = options.exportFile || BASE_CATALOG;
  const promptFile = options.promptFile || path.join(root, 'docs/lesson-authoring-prompt.md');
  const cloud = options.cloud ? authoringCloud(options.cloud, options.fetch) : null;
  const local = cloud ? null : openStore(dataDir);
  const headers = cloud ? { ...HEADERS, 'Content-Security-Policy': CSP
    .replace("script-src 'self'", "script-src 'self' " + SDK + (cloud.config.turnstileSiteKey ? ' https://challenges.cloudflare.com' : ''))
    .replace("connect-src 'self'", "connect-src 'self' " + cloud.config.supabaseUrl)
    .replace("form-action 'none'", "form-action 'self'")
    + (cloud.config.turnstileSiteKey ? '; frame-src https://challenges.cloudflare.com' : '') } : HEADERS;
  const cloudFiles = { 'cloud-auth.js': path.join(UI_DIR, 'cloud-auth.js'), 'auth-views.js': path.join(root, 'admin/views.js') };

  function readCatalog(current) {
    let catalog;
    try {
      const file = !cloud && fs.existsSync(exportFile) ? exportFile : BASE_CATALOG;
      catalog = current || JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
      throw new AuthoringError('CATALOG_UNAVAILABLE', 'Không đọc được danh mục địa danh.', 503);
    }
    if (catalog?.fixture === true || validateCatalog(catalog).length) {
      throw new AuthoringError('CATALOG_UNAVAILABLE', 'Danh mục địa danh không hợp lệ.', 503);
    }
    return catalog;
  }

  const places = current => readCatalog(current).landmarks.map(({ id, name, cityId }) => ({ id, name, cityId }));
  const routes = (db, current) => ({
    'GET /api/landmarks': () => places(current),
    'GET /api/sources': () => Object.values(db.sources).map(({ sha, ...s }) => s),
    'POST /api/sources': body => importSource(db, body),
    'DELETE /api/sources/:id': (_b, id) => deleteSource(db, id),
    'POST /api/prompt': body => {
      const place = places(current).find(p => p.id === body?.landmarkId);
      return createJob(db, promptFile, place ? { ...body, landmarkName: place.name } : body);
    },
    'POST /api/drafts': body => importDraft(db, body),
    'GET /api/drafts': () => Object.values(db.drafts).map(d => ({ draftId: d.draftId, jobId: d.jobId, lessonId: d.lessonId, revision: d.revision,
      issueCount: d.issues.length, status: db.lessons[d.lessonId]?.revisions[d.revision]?.draftId === d.draftId ? db.lessons[d.lessonId].revisions[d.revision].status : 'superseded', createdAt: d.createdAt })),
    'GET /api/drafts/:id': (_b, id) => {
      const d = db.drafts[id];
      if (!d) throw new AuthoringError('NOT_FOUND', 'Unknown draft', 404);
      const { status, reviewedBy, reviewedAt, history } = db.lessons[d.lessonId]?.revisions[d.revision] || {};
      return { ...d, status, reviewedBy, reviewedAt, history, sources: db.jobs[d.jobId]?.sources };
    },
    'GET /api/lessons': () => Object.entries(db.lessons).map(([lessonId, l]) => ({ lessonId, latestRevision: latestRevision(l),
      revisions: Object.values(l.revisions).map(({ revision, status, draftId, reviewedBy, reviewedAt }) => ({ revision, status, draftId, reviewedBy, reviewedAt })) })),
    'POST /api/review': body => reviewTransition(db, body),
    'POST /api/export': body => exportCatalog(db, exportFile, body, BASE_CATALOG),
  });

  function match(method, pathname) {
    const keys = routes({}, null);
    const direct = `${method} ${pathname}`;
    if (Object.hasOwn(keys, direct)) return [direct, undefined];
    const m = pathname.match(/^(\/api\/(?:sources|drafts))\/([^/]+)$/);
    const keyed = m && `${method} ${m[1]}/:id`;
    return keyed && Object.hasOwn(keys, keyed) ? [keyed, decodeURIComponent(m[2])] : [];
  }

  const server = http.createServer((request, response) => {
    const port = server.address().port, origins = [`http://127.0.0.1:${port}`, `http://localhost:${port}`];
    const json = (status, payload) => { response.writeHead(status, { ...headers, 'Content-Type': 'application/json; charset=utf-8' }); response.end(JSON.stringify(payload)); };
    const failWith = (code, message, status) => json(status, { ok: false, code, message });
    // DNS-rebinding guard: answer only requests addressed to this loopback port.
    if (!origins.some(o => o.slice(7) === request.headers.host)) { response.writeHead(421).end(); return; }
    let pathname;
    try { pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname); } catch { response.writeHead(400).end(); return; }
    const read = ['GET', 'HEAD'].includes(request.method);
    if (!pathname.startsWith('/api/')) {
      const name = pathname.slice(1) || 'index.html';
      const script = cloud && (Object.hasOwn(cloudFiles, name) || name === 'config.js');
      if (!read || (!Object.hasOwn(FILES, name) && !script)) { response.writeHead(read ? 404 : 405).end(); return; }
      const send = (error, body) => {
        if (error) { response.writeHead(404).end(); return; }
        response.writeHead(200, { ...headers, 'Content-Type': FILES[name] || FILES['authoring.js'] });
        const page = cloud && name === 'index.html' ? body.toString().replace('<script defer src="authoring.js">', cloud.scripts + '<script defer src="auth-views.js"></script><script defer src="authoring.js">') : body;
        response.end(request.method === 'HEAD' ? undefined : page);
      };
      if (script && name === 'config.js') send(null, cloud.configScript);
      else fs.readFile(script ? cloudFiles[name] : path.join(UI_DIR, name), send);
      return;
    }
    const [key, id] = match(request.method, pathname);
    if (!key) return failWith('NOT_FOUND', 'Unknown endpoint', 404);
    const write = request.method !== 'GET';
    // CSRF guard for state changes: same-origin page only, JSON only (a cross-site form cannot send either).
    if (write && !origins.includes(request.headers.origin)) return failWith('FORBIDDEN', 'Cross-origin request refused', 403);
    if (request.method === 'POST' && (request.headers['content-type'] || '').split(';')[0].trim() !== 'application/json') return failWith('UNSUPPORTED_FORMAT', 'Content-Type must be application/json', 415);
    const chunks = [];
    let size = 0;
    request.on('data', c => { size += c.length; if (size <= MAX_BODY) chunks.push(c); });
    request.on('end', async () => {
      if (size > MAX_BODY) return failWith('TOO_LARGE', 'Request body is too large', 413);
      let body;
      try { body = request.method === 'POST' ? JSON.parse(Buffer.concat(chunks).toString('utf8') || 'null') : undefined; } catch { return failWith('INVALID_REQUEST', 'Body is not valid JSON', 400); }
      try {
        const token = request.headers.authorization;
        const workspace = cloud ? await cloud.read(token) : null;
        const db = workspace?.state || local?.db;
        if (!db) return failWith('CLOUD_SETUP', 'Không đọc được workspace biên soạn.', 503);
        let data, catalog;
        if (cloud && key === 'POST /api/export') {
          if (body?.confirmed !== true) return failWith('REVIEW_REQUIRED', 'Xác nhận trước khi xuất.', 409);
          catalog = buildCatalog(db, readCatalog(workspace.catalog));
        } else {
          data = routes(db, workspace?.catalog)[key](body, id);
          if (cloud && key === 'POST /api/review' && ['publish', 'withdraw'].includes(body?.transition)) {
            catalog = buildCatalog(db, readCatalog(workspace.catalog));
          }
        }
        if (write && cloud) {
          const revision = await cloud.save(token, workspace.revision, db, catalog);
          if (catalog) {
            catalog.catalogVersion = revision;
            data = { ...data, ...catalogSummary(catalog), synced: true };
          }
        }
        if (write && local) local.save();
        json(200, { ok: true, data });
      } catch (error) {
        if (error instanceof AuthoringError) return json(error.status, { ok: false, code: error.code, message: error.message, ...(error.issues && { issues: error.issues }) });
        console.error('authoring error:', error.message);
        failWith('INTERNAL', 'Unexpected error', 500);
      }
    });
  });
  return server;
}

const listenAuthoring = (options, port, done) => createAuthoringServer(options).listen(port, '127.0.0.1', done);

if (require.main === module) {
  const port = Number(process.env.AUTHORING_PORT || 4175);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid AUTHORING_PORT');
  listenAuthoring(process.argv.includes('--cloud') ? { cloud: cloudConfig() } : {}, port,
    () => console.log(`EchoLạc lesson authoring: http://127.0.0.1:${port}/`));
}
module.exports = { createAuthoringServer, listenAuthoring, CSP };
