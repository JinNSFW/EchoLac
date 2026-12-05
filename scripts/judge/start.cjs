const fs = require('node:fs');
const path = require('node:path');
const { execFile } = require('node:child_process');
const { root, read } = require('../project.cjs');
const { createSiteServer } = require('../serve.cjs');
const { createAuthoringServer } = require('../authoring-serve.cjs');
const { createJudgeAdmin } = require('./admin-server.cjs');
const { demoConnect } = require('./connect.cjs');

const dataDir = path.join(root, 'judge-data');
const catalog = 'assets/data/landmark-learning.v1.json';
const exported = path.join(dataDir, 'landmark-learning.v1.json');
const learnerUrl = 'http://127.0.0.1:4173/judge';
const samples = { 'nguon-ma-nhai.txt': 'text/plain', 'bai-a1.json': 'application/json', 'bai-a2.json': 'application/json' };

function createJudgeSite(store) {
  const server = createSiteServer({ judgeDemo: true });
  const site = server.listeners('request')[0];
  server.removeListener('request', site);
  server.on('request', (req, res) => {
    if (req.headers.host !== '127.0.0.1:4173') return res.writeHead(421).end();
    const url = new URL(req.url, learnerUrl);
    if (url.pathname === '/judge/connect') return void demoConnect(req, res, store);
    if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end();
    if (url.pathname === '/sw.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(req.method === 'HEAD' ? undefined : "self.addEventListener('install', () => self.skipWaiting()); self.addEventListener('activate', e => e.waitUntil(self.registration.unregister()));");
    }
    const file = url.pathname.slice('/judge/'.length);
    const sample = url.pathname.startsWith('/judge/') && Object.hasOwn(samples, file);
    const css = url.pathname === '/judge/portal.css';
    if (url.pathname !== '/judge' && url.pathname !== '/' + catalog && !sample && !css) return site(req, res);
    try {
      const body = url.pathname === '/judge' ? read('scripts/judge/index.html')
        : css ? read('scripts/judge/portal.css') : sample ? read('scripts/judge/samples/' + file)
          : fs.readFileSync(fs.existsSync(exported) ? exported : path.join(root, catalog));
      const mime = url.pathname === '/judge' ? 'text/html' : css ? 'text/css' : sample ? samples[file] : 'application/json';
      res.writeHead(200, { 'Content-Type': mime + '; charset=utf-8', 'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; style-src 'self'; frame-ancestors 'none'; base-uri 'none'" });
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch {
      res.writeHead(503).end('Missing demo file');
    }
  });
  return server;
}

async function main() {
  const admin = createJudgeAdmin(dataDir);
  const servers = [
    [createJudgeSite(admin), 4173],
    [admin.server, 4174],
    [createAuthoringServer({ dataDir: path.join(dataDir, 'authoring'), exportFile: exported }), 4175],
  ];
  for (const [server, port] of servers) {
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(port, '127.0.0.1', resolve);
    });
  }
  console.log(`\nEchoLạc · Bản chấm thử\n${learnerUrl}\nAdmin: ${admin.email}\nMật khẩu demo: ${admin.password}\n\nGiữ cửa sổ này mở. Nhấn Ctrl+C để dừng.\n`);
  if (process.platform === 'win32' && !process.argv.includes('--no-browser')) {
    execFile('rundll32.exe', ['url.dll,FileProtocolHandler', learnerUrl], error => {
      if (error) console.log('Mở địa chỉ trên bằng trình duyệt.');
    });
  }
}

main().catch(error => {
  console.error(error.code === 'EADDRINUSE' ? 'Cổng đang bận. Đóng bản EchoLạc local cũ trên 4173, 4174 hoặc 4175 rồi mở lại.' : error.message);
  process.exit(1);
});
