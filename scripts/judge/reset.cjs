const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');
const { root } = require('../project.cjs');

async function reset() {
  const locks = [];
  try {
    for (const port of [4173, 4174, 4175]) {
      const server = net.createServer();
      await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, '127.0.0.1', resolve);
      });
      locks.push(server);
    }
    const active = path.join(root, 'judge-data');
    if (fs.existsSync(active)) {
      const backup = 'judge-backup-' + Date.now();
      fs.renameSync(active, path.join(root, backup));
      console.log('Da sao luu vao ' + backup);
    }
  } finally {
    for (const server of locks) server.close();
  }
}

reset().catch(error => {
  console.error(error.code === 'EADDRINUSE' ? 'Dong ban EchoLac dang chay va thu lai.' : error.message);
  process.exitCode = 1;
});
