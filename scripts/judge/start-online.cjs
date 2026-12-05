const { cloudConfig } = require('../env.cjs');
const { createAdminServer } = require('../admin-serve.cjs');
const { createAuthoringServer } = require('../authoring-serve.cjs');

async function start() {
  const config = cloudConfig();
  if (!config.supabaseUrl || !config.supabaseKey) throw new Error('Thieu SUPABASE_URL hoac SUPABASE_PUBLISHABLE_KEY trong .env.local.');
  const servers = [[createAdminServer(config), 4174], [createAuthoringServer({ cloud: config }), 4175]];
  for (const [server, port] of servers) {
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(port, '127.0.0.1', resolve);
    });
  }
  console.log(['EchoLac | Supabase', 'Hoc vien online: https://echolac.dlgamer6585.workers.dev/',
    'Admin: http://127.0.0.1:4174/', 'Bien soan: http://127.0.0.1:4175/', 'Nhan Ctrl+C de dung.'].join('\n'));
}

start().catch(error => {
  console.error(error.code === 'EADDRINUSE' ? 'Cong 4174 hoac 4175 dang ban. Dong ban EchoLac local cu.' : error.message);
  process.exit(1);
});
