const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { root, read } = require('../project.cjs');

const output = path.join(root, 'outputs');
fs.mkdirSync(output, { recursive: true });
const stage = fs.mkdtempSync(path.join(output, 'judge-online-'));
const files = [
  ...['index.html', 'admin.js', 'views.js', 'admin.css'].map(name => 'admin/' + name),
  ...['index.html', 'authoring.js', 'authoring.css', 'cloud-auth.js'].map(name => 'authoring/' + name),
  ...['env', 'project', 'admin-serve', 'authoring-serve'].map(name => 'scripts/' + name + '.cjs'),
  ...['store', 'review', 'drafts', 'sources', 'cloud'].map(name => 'scripts/authoring/' + name + '.cjs'),
  'assets/data/landmark-learning.v1.json', 'lib/landmark-schema.js', 'docs/lesson-authoring-prompt.md',
];
const base = path.join(stage, 'EchoLac-GiamKhao-Online');
function put(name, bytes) {
  const file = path.join(base, name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, bytes);
}
for (const file of files) put(file, read(file));
put('scripts/judge/start.cjs', read('scripts/judge/start-online.cjs'));
put('BAT-DAU.cmd', read('scripts/judge/start.cmd').replace(/\r?\n/g, '\r\n'));
put('DOC-TRUOC.md', read('docs/judge-online.md'));
put('env.cong-khai.example', 'SUPABASE_URL=https://YOUR_PROJECT.supabase.co\nSUPABASE_PUBLISHABLE_KEY=\n# TURNSTILE_SITE_KEY=\n');
const zip = path.join(stage, 'EchoLac-GiamKhao-Online.zip');
const packed = spawnSync('tar.exe', ['-a', '-cf', zip, '-C', stage, 'EchoLac-GiamKhao-Online'], { stdio: 'inherit' });
if (packed.status !== 0) throw packed.error || new Error('Cannot build ZIP');
const destination = path.join(output, 'EchoLac-GiamKhao-Online.zip');
fs.renameSync(zip, destination);
console.log(destination);
