'use strict';
// Landmark learning catalog adapter (spec §5). Fetches the published catalog once, drops invalid lessons (never the whole catalog)
// and answers lookups synchronously after loadCatalog(). Results are {ok:true,data} or {ok:false,code,retryable}.
// Codes: NOT_FOUND, UNAVAILABLE, INVALID_DATA (OWNER_CHANGED and STORAGE_ERROR belong to data/landmark-progress.js).
const LL_CATALOG_URL = '/assets/data/landmark-learning.v1.json';
let llCatalog = null, llLoading = null;
let llLive = false, llChannel = null;

const llOk = data => ({ ok: true, data });
const llFail = (code, retryable = false) => ({ ok: false, code, retryable });
const llLocalHost = () => ['127.0.0.1', 'localhost'].includes(globalThis.location?.hostname);

function llPrune(raw) {
  const lessons = [], seen = new Set();
  for (const l of Array.isArray(raw.lessons) ? raw.lessons : []) {
    const issues = validateLesson(l);
    const dup = !issues.length && seen.has(l.landmarkId + l.level);
    if (issues.length || dup) { console.warn('landmark lesson dropped:', l && l.id, dup ? 'duplicate level' : issues.slice(0, 3)); continue; }
    seen.add(l.landmarkId + l.level);
    lessons.push(l);
  }
  const ids = new Set(lessons.map(l => l.id));
  const landmarks = (Array.isArray(raw.landmarks) ? raw.landmarks : []).map(m => ({ ...m, lessonIds: (Array.isArray(m.lessonIds) ? m.lessonIds : []).filter(id => ids.has(id)) }));
  return { ...raw, landmarks, lessons };
}

function llAcceptCatalog(raw, live) {
  if (!raw || typeof raw !== 'object') return llFail('INVALID_DATA');
  if (raw.fixture === true && !llLocalHost()) { console.warn('landmark fixture catalog refused outside localhost'); return llFail('INVALID_DATA'); }
  const catalog = llPrune(raw);
  const issues = validateCatalog(catalog);
  if (issues.length) { console.warn('landmark catalog invalid:', issues.slice(0, 5)); return llFail('INVALID_DATA'); }
  if (live && llLive && catalog.catalogVersion <= llCatalog.catalogVersion) return llOk(llCatalog);
  llCatalog = catalog;
  llLive = live;
  return llOk(catalog);
}

const llCloud = () => typeof CLOUD !== 'undefined' && CLOUD.enabled && navigator.onLine !== false;

async function llFetchLive() {
  if (!llCloud()) return null;
  try {
    const url = CLOUD.url + '/rest/v1/landmark_catalog_live?id=eq.1&select=catalog';
    const res = await fetch(url, { headers: { apikey: CLOUD.key }, cache: 'no-store', signal: AbortSignal.timeout(4500) });
    if (!res.ok) return null;
    const [row] = await res.json();
    return row?.catalog ?? null;
  } catch { return null; }
}

function llApplyLive(raw) {
  const previous = llCatalog;
  if (!raw || !llAcceptCatalog(raw, true).ok || llCatalog === previous) return;
  globalThis.window?.dispatchEvent?.(new Event('echolac-landmark-catalog'));
}

function llSubscribe() {
  if (!llCloud() || llChannel || typeof cloudClient !== 'function') return;
  llChannel = cloudClient().then(client => {
    if (!client?.channel) { llChannel = null; return; }
    client.channel('echolac-landmark-catalog')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'landmark_catalog_live' }, () => llFetchLive().then(llApplyLive))
      .subscribe(status => { if (status === 'SUBSCRIBED') llFetchLive().then(llApplyLive); });
  }).catch(() => { llChannel = null; });
}

async function llFetchCatalog() {
  const live = await llFetchLive();
  if (live) {
    const result = llAcceptCatalog(live, true);
    if (result.ok) return result;
  }
  if (llLive) return llOk(llCatalog);
  let res;
  try { res = await fetch(LL_CATALOG_URL, { cache: 'no-cache' }); } catch { return llFail('UNAVAILABLE', true); }
  if (!res.ok) return llFail('UNAVAILABLE', true);
  try { return llAcceptCatalog(await res.json(), false); } catch { return llFail('INVALID_DATA'); }
}

// Concurrent callers share one request; a failed load is not cached so retry works.
function loadCatalog() {
  llSubscribe();
  if (llCatalog) return Promise.resolve(llOk(llCatalog));
  llLoading ||= llFetchCatalog().finally(() => { llLoading = null; });
  return llLoading;
}

globalThis.document?.addEventListener('visibilitychange', () => {
  if (!document.hidden && llCatalog) llFetchLive().then(llApplyLive);
});
globalThis.window?.addEventListener?.('online', () => {
  if (!llCatalog) return;
  llSubscribe();
  llFetchLive().then(llApplyLive);
});

const catalogIsFixture = () => llCatalog?.fixture === true;
const llFind = (list, id) => (llCatalog ? list().find(x => x.id === id) : undefined);
const llLookup = (list, id) => (!llCatalog ? llFail('UNAVAILABLE', true) : (llFind(list, id) ? llOk(llFind(list, id)) : llFail('NOT_FOUND')));

const listLandmarks = () => (llCatalog ? llOk(llCatalog.landmarks) : llFail('UNAVAILABLE', true));
const getLandmark = id => llLookup(() => llCatalog.landmarks, id);
const getLesson = id => llLookup(() => llCatalog.lessons, id);
function lessonFor(landmarkId, level) {
  if (!llCatalog) return llFail('UNAVAILABLE', true);
  const l = llCatalog.lessons.find(x => x.landmarkId === landmarkId && x.level === level);
  return l ? llOk(l) : llFail('NOT_FOUND');
}
function publishedLevels(landmarkId) {
  if (!llCatalog) return llFail('UNAVAILABLE', true);
  const m = llCatalog.landmarks.find(x => x.id === landmarkId);
  if (!m) return llFail('NOT_FOUND');
  const levels = m.lessonIds.map(id => llCatalog.lessons.find(l => l.id === id).level);
  return llOk(LL_CEFR.filter(l => levels.includes(l)));
}
