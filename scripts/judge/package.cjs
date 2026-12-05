const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { root, read } = require('../project.cjs');
const { siteFiles } = require('../site.cjs');

const output = path.join(root, 'outputs');
fs.mkdirSync(output, { recursive: true });
const stage = fs.mkdtempSync(path.join(output, 'judge-stage-'));
const bundle = path.join(stage, 'EchoLac-GiamKhao');
const destination = path.join(output, 'EchoLac-GiamKhao.zip');
const write = (file, content) => {
  const target = path.join(bundle, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content);
};
const support = [
  ...['index.html', 'admin.js', 'views.js', 'admin.css'].map(file => 'admin/' + file),
  ...['index.html', 'authoring.js', 'authoring.css'].map(file => 'authoring/' + file),
  ...['env', 'project', 'site', 'serve', 'authoring-serve'].map(file => 'scripts/' + file + '.cjs'),
  ...['store', 'review', 'drafts', 'sources', 'cloud'].map(file => 'scripts/authoring/' + file + '.cjs'),
  ...['start.cjs', 'reset.cjs', 'admin-server.cjs', 'admin-data.cjs', 'connect.cjs', 'index.html', 'portal.css'].map(file => 'scripts/judge/' + file),
  'docs/lesson-authoring-prompt.md',
];
const token = /(?:sk-ant-[A-Za-z0-9_-]{22,}|gsk_[A-Za-z0-9]{24,}|sb_secret_[A-Za-z0-9_-]{24,}|Bearer\s+[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,})/;
for (const file of new Set([...siteFiles(), ...support])) {
  if (!fs.existsSync(path.join(root, file))) throw new Error('Missing package file: ' + file);
  const content = fs.readFileSync(path.join(root, file));
  if (/\.(?:js|cjs|html|json|md|txt|css|svg)$/.test(file) && token.test(content.toString('utf8'))) {
    throw new Error('Potential credential in ' + file);
  }
  write(file, content);
}
write('BAT-DAU.cmd', read('scripts/judge/start.cmd').replace(/\r?\n/g, '\r\n'));
write('DAT-LAI.cmd', read('scripts/judge/reset.cmd').replace(/\r?\n/g, '\r\n'));
write('DOC-TRUOC.md', read('docs/judge-demo.md'));
write('USER-GUIDE.md', read('docs/user-guide.md'));
write('judge-online.md', read('docs/judge-online.md'));

const source = [
  'Ma nhai tại danh thắng Ngũ Hành Sơn là một hệ thống văn bản khắc trên đá. Có thể thấy văn khắc trên vách đá và trong hang động.',
  'Hồ sơ ghi danh nêu 78 văn bản bằng chữ Hán và chữ Nôm.',
  'Bộ văn bản có nhiều thể loại văn học.',
];
write('scripts/judge/samples/nguon-ma-nhai.txt', source.join('\n\n') + '\n');
for (const level of ['A1', 'A2']) {
  const sample = JSON.parse(read('tests/fixtures/landmark-draft-a2.json'));
  const lesson = sample.lesson;
  lesson.id = 'marble-mountains-demo-ma-nhai-' + level.toLowerCase();
  lesson.level = level;
  lesson.title.vi = `Mẫu ${level} · ${lesson.title.vi}`;
  lesson.title.en = `Sample ${level} · ${lesson.title.en}`;
  lesson.facts.forEach((fact, i) => {
    fact.evidence = [{ sourceId: 'src-nguon-ma-nhai', location: 'line ' + (2 * i + 1), excerpt: source[i] }];
  });
  if (level === 'A1') {
    lesson.canDo = { vi: 'Nói một câu ngắn để chỉ chữ trên đá.', en: 'I can point out writing on a rock.' };
    lesson.reading.vi = 'Đây là Ngũ Hành Sơn. Có chữ trên đá.';
    lesson.reading.en = 'These are the Marble Mountains. There is writing on the rock.';
    lesson.sample.textEn = 'Look at the rock. There is writing on it.';
  }
  write(`scripts/judge/samples/bai-${level.toLowerCase()}.json`, JSON.stringify(sample, null, 2) + '\n');
}

const zip = path.join(stage, 'EchoLac-GiamKhao.zip');
const result = spawnSync('tar.exe', ['-a', '-cf', zip, '-C', stage, 'EchoLac-GiamKhao'], { stdio: 'inherit' });
if (result.status !== 0) throw result.error || new Error('Windows tar failed to create ZIP.');
fs.renameSync(zip, destination);
console.log(destination);
console.log('Package source for inspection: ' + bundle);
