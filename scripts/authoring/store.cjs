const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

// Local authoring store: one JSON file in the (gitignored) data directory, replaced atomically. Handlers are synchronous,
// so read-modify-write needs no lock. Nothing here is ever served by the public site.
class AuthoringError extends Error {
  constructor(code, message, status = 400, issues) { super(message); Object.assign(this, { code, status, issues }); }
}
const fail = (code, message, status, issues) => { throw new AuthoringError(code, message, status, issues); };
const sha = text => crypto.createHash('sha256').update(text).digest('hex');
const stable = v => (Array.isArray(v) ? `[${v.map(stable).join(',')}]`
  : v && typeof v === 'object' ? `{${Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + stable(v[k])).join(',')}}` : JSON.stringify(v) ?? 'null');

function atomicWrite(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  try { fs.writeFileSync(tmp, text); fs.renameSync(tmp, file); }
  catch (error) { try { fs.rmSync(tmp, { force: true }); } catch { /* best effort */ } throw error; }
}

function openStore(dataDir) {
  const file = path.join(dataDir, 'db.json');
  // A corrupt file is an error, never silently replaced by an empty store.
  const db = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { sources: {}, jobs: {}, drafts: {}, lessons: {} };
  return { db, save: () => atomicWrite(file, JSON.stringify(db)) };
}

const latestRevision = lesson => Math.max(0, ...Object.keys(lesson?.revisions || {}).map(Number));

module.exports = { AuthoringError, fail, sha, stable, atomicWrite, openStore, latestRevision };
