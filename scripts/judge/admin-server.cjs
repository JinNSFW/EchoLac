const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { randomBytes, timingSafeEqual } = require('node:crypto');
const { root, read } = require('../project.cjs');
const { atomicWrite } = require('../authoring/store.cjs');
const { seedAdmin, applyAction } = require('./admin-data.cjs');
const { configJs } = require('../env.cjs');

const email = 'admin@echolac.test';
const sessionAge = 12 * 3600;
const files = { '/': 'index.html', '/admin.js': 'admin.js', '/views.js': 'views.js', '/admin.css': 'admin.css' };
const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  'Referrer-Policy': 'no-referrer' };

function createJudgeAdmin(dataDir) {
  const file = path.join(dataDir, 'admin.json');
  let data = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : seedAdmin();
  const transact = change => {
    const updated = structuredClone(data);
    const result = change(updated);
    if (result?.ok === false) return result;
    atomicWrite(file, JSON.stringify(updated, null, 2) + '\n');
    data = updated;
    return result;
  };
  const password = randomBytes(12).toString('base64url');
  const sessions = new Map();
  const send = (res, status, output, extra) => {
    res.writeHead(status, { ...headers, ...extra });
    res.end(output);
  };
  const json = (res, status, payload, extra) => send(res, status, JSON.stringify(payload),
    { 'Content-Type': 'application/json; charset=utf-8', ...extra });
  const error = (res, status, message) => json(res, status, { error: { message } });
  const cookie = (token, lifetime) => ({ 'Set-Cookie': `judge-admin=${token}; Path=/judge-admin/; HttpOnly; SameSite=Strict; Max-Age=${lifetime}` });
  const server = http.createServer(async (req, res) => {
    const host = `127.0.0.1:${server.address().port}`;
    if (req.headers.host !== host) return send(res, 421);
    const url = req.url.split('?')[0];
    if (req.method === 'GET' && Object.hasOwn(files, url)) {
      const name = files[url];
      let text = read('admin/' + name);
      if (name === 'index.html') text = text.replace(/^.*<script defer src="https:.*<\/script>\r?\n/m, '');
      return send(res, 200, text, { 'Content-Type': type[path.extname(name)] + '; charset=utf-8' });
    }
    if (req.method === 'GET' && url === '/config.js') {
      return send(res, 200, configJs({ judgeDemo: true }), { 'Content-Type': 'text/javascript; charset=utf-8' });
    }
    const token = (req.headers.cookie || '').match(/(?:^|; )judge-admin=([a-f\d]{48})(?:;|$)/)?.[1];
    const authorized = (sessions.get(token) || 0) > Date.now();
    if (req.method === 'GET' && url === '/judge-admin/session') return json(res, 200, { data: authorized ? email : null });
    if (req.method === 'GET' && url === '/judge-admin/data') {
      if (!authorized) return error(res, 401, 'Phiên Admin demo đã hết. Hãy đăng nhập lại.');
      return json(res, 200, { data: { ...data, people: Object.fromEntries(data.profiles.map(row => [row.id, row])) } });
    }
    if (req.method !== 'POST' || !['login', 'logout', 'action'].some(name => url === '/judge-admin/' + name)) return send(res, 404);
    if (req.headers.origin !== 'http://' + host || req.headers['content-type'] !== 'application/json') return send(res, 403);
    let text = '';
    try {
      for await (const chunk of req) {
        text += chunk;
        if (text.length > 8192) return error(res, 413, 'Yêu cầu quá lớn.');
      }
      const body = JSON.parse(text);
      if (url.endsWith('/login')) {
        const input = Buffer.from(String(body.password || ''));
        const expected = Buffer.from(password);
        if (body.email !== email || input.length !== expected.length || !timingSafeEqual(input, expected)) return error(res, 401, 'Sai tài khoản hoặc mật khẩu demo.');
        for (const [key, expiry] of sessions) if (expiry <= Date.now()) sessions.delete(key);
        if (token) sessions.delete(token);
        const next = randomBytes(24).toString('hex');
        sessions.set(next, Date.now() + sessionAge * 1000);
        return json(res, 200, { data: email }, cookie(next, sessionAge));
      }
      if (url.endsWith('/logout')) {
        sessions.delete(token);
        return json(res, 200, { data: null }, cookie('', 0));
      }
      if (!authorized) return error(res, 401, 'Phiên Admin demo đã hết. Hãy đăng nhập lại.');
      transact(updated => applyAction(updated, body.name, body.args));
      return json(res, 200, { data: true });
    } catch (err) {
      return error(res, 400, typeof err.code === 'string' ? 'Không lưu được dữ liệu demo.' : err.message);
    }
  });
  return { server, email, password, transact, getData: () => data };
}

module.exports = { createJudgeAdmin };
