// End-to-end check of an extracted judge ZIP. Run from the repo with the Playwright browser installed.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { spawn, spawnSync } = require('node:child_process');
const { once } = require('node:events');
const { chromium } = require('playwright');

const dir = path.resolve(process.argv[2]);
const learner = 'http://127.0.0.1:4173';
const admin = 'http://127.0.0.1:4174';
const author = 'http://127.0.0.1:4175';
const sampleDir = path.join(dir, 'scripts/judge/samples');
const waitFor = (page, text) => page.getByText(text, { exact: false }).first().waitFor();
const date = ts => new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
}).format(new Date(ts)).replace(', ', ' ');

function launch() {
  const processHandle = spawn(process.execPath, ['scripts/judge/start.cjs', '--no-browser'], { cwd: dir, windowsHide: true });
  const password = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Servers did not start.')), 10000);
    let log = '';
    processHandle.stdout.on('data', chunk => {
      log += chunk;
      const match = log.match(/Mật khẩu demo: ([\w-]+)/);
      if (match) { clearTimeout(timer); resolve(match[1]); }
    });
    processHandle.stderr.on('data', chunk => process.stderr.write(chunk));
    processHandle.on('exit', code => { clearTimeout(timer); reject(new Error('Server exited with ' + code)); });
  });
  return { processHandle, password };
}

async function stop(run) {
  if (run.processHandle.exitCode !== null || run.processHandle.signalCode !== null) return;
  const closed = once(run.processHandle, 'exit');
  run.processHandle.kill();
  await closed;
}

async function login(page, password) {
  await page.goto(admin);
  await page.locator('[name=email]').fill('admin@echolac.test');
  await page.locator('[name=password]').fill('wrong-password-for-test');
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await waitFor(page, 'Sai tài khoản hoặc mật khẩu demo');
  await page.locator('[name=email]').fill('admin@echolac.test');
  await page.locator('[name=password]').fill(password);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await page.getByRole('tab', { name: 'Học viên' }).waitFor();
}

async function verifyAdmin(page, password) {
  assert.equal((await fetch(admin + '/judge-admin/data')).status, 401);
  await login(page, password);
  const row = page.getByRole('row').filter({ hasText: 'Học viên mẫu An' });
  await row.locator('[name=verification]').selectOption('verified');
  await row.locator('[name=level]').selectOption('A2');
  await row.getByRole('button', { name: 'Lưu' }).click();
  await waitFor(page, 'Đã lưu.');
  await row.getByRole('button', { name: 'Duyệt khai báo 18+' }).click();
  await waitFor(page, 'Đã cập nhật duyệt 18+');
  await page.getByRole('tab', { name: 'Buổi nhóm' }).click();
  await page.locator('[name=start]').fill(date(Date.now() + 86400000));
  await page.locator('[name=end]').fill(date(Date.now() + 90000000));
  await page.getByRole('button', { name: 'Tạo buổi', exact: true }).click();
  await waitFor(page, 'Đã tạo buổi nhóm.');
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Đóng buổi' }).click();
  await waitFor(page, 'Đã đóng buổi.');
  await page.getByRole('tab', { name: 'Yêu cầu & báo cáo' }).click();
  await page.getByRole('button', { name: 'Đã xem', exact: true }).click();
  await waitFor(page, 'Đã cập nhật báo cáo.');
  await page.getByRole('button', { name: 'Đóng', exact: true }).click();
  await page.getByRole('tab', { name: 'Nhật ký' }).click();
  await waitFor(page, 'admin_resolve_report');
  await page.reload();
  await page.getByRole('tab', { name: 'Nhật ký' }).click();
  assert.equal(await page.getByText('admin_resolve_report', { exact: true }).count(), 2);
  console.log('Admin: authentication, approval, add/close session, resolve report, audit and reload passed.');
}

async function verifyAuthoring(page) {
  await page.goto(author);
  await page.locator('#a-landmark').selectOption('marble-mountains');
  await page.locator('#a-topic').fill('demo-ma-nhai');
  await page.locator('#a-files').setInputFiles(path.join(sampleDir, 'nguon-ma-nhai.txt'));
  await waitFor(page, 'nguon-ma-nhai');
  await page.locator('#a-reviewer').fill('Giám khảo kiểm thử');
  await page.locator('#a-date').fill(date(Date.now()));
  for (const level of ['A1', 'A2']) {
    const key = level.toLowerCase();
    const lessonButton = page.locator('#a-lessons button').filter({ hasText: 'demo-ma-nhai-' + key });
    await page.locator('#a-level').selectOption(level);
    await page.locator('#a-prompt-btn').click();
    await waitFor(page, 'Prompt sẵn sàng');
    const sample = JSON.parse(fs.readFileSync(path.join(sampleDir, `bai-${key}.json`), 'utf8'));
    await page.locator('#a-json').fill(JSON.stringify(sample));
    await page.locator('#a-import').click();
    await waitFor(page, 'hợp lệ');
    if (level === 'A1') {
      sample.lesson.title.vi += ' · bản sửa';
      await page.locator('#a-json').fill(JSON.stringify(sample));
      await page.locator('#a-import').click();
      await waitFor(page, 'hợp lệ');
    }
    await lessonButton.click();
    await waitFor(page, sample.lesson.title.vi);
    await page.locator('[data-t=submit]').click();
    await lessonButton.filter({ hasText: 'in_review' }).waitFor();
    if (level === 'A1') {
      await page.locator('[data-t=return]').click();
      await lessonButton.filter({ hasText: 'draft' }).waitFor();
      await page.locator('[data-t=submit]').click();
      await lessonButton.filter({ hasText: 'in_review' }).waitFor();
    }
    await page.locator('#a-confirm').check();
    await page.locator('[data-t=approve]').click();
    await lessonButton.filter({ hasText: 'approved' }).waitFor();
    await page.locator('[data-t=publish]').click();
    await lessonButton.filter({ hasText: 'published' }).waitFor();
  }
  await page.locator('#a-export-ok').check();
  await page.locator('#a-export').click();
  await waitFor(page, 'Đã xuất catalogVersion');
  console.log('Authoring: A1 edited and returned, A1/A2 reviewed, published and exported through the UI.');
}

async function verifyLearner(page) {
  await page.goto(learner + '/judge');
  await page.getByRole('link', { name: 'Vào bằng hồ sơ giám khảo' }).click();
  await page.waitForURL('**/#home');
  await page.waitForFunction(() => document.querySelector('#splash') === null);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('lt:user')).name), 'Giám khảo EchoLạc');
  assert.equal(await page.evaluate(() => stopState(JOURNEY.length - 1)), 'open');
  await page.goto(learner + '/#learn/marble-mountains');
  await page.locator('#ll-lv-A1').click();
  await waitFor(page, 'Mẫu A1 · Ma Nhai · văn khắc trên đá · bản sửa');
  await page.locator('#ll-lv-A2').click();
  await waitFor(page, 'Mẫu A2 · Ma Nhai · văn khắc trên đá');
  for (const step of ['listen', 'speak', 'quiz', 'read']) {
    const tab = page.locator('#ll-tab-' + step);
    await tab.click();
    assert.equal(await tab.getAttribute('aria-selected'), 'true');
  }
  for (const hash of ['roleplay', 'practice/danang', 'practice/directions', 'Tutor', 'radar', 'profile']) {
    await page.goto(learner + '/#' + hash.toLowerCase());
    await page.waitForFunction(() => document.querySelector('#app')?.textContent.trim().length > 20);
  }
  console.log('Learner: separate profile, unlocked final stop, A1/A2 visible and opened, learning routes rendered.');
}

async function verifyConnect(page) {
  await page.goto(learner + '/?judge=tourist#spot/marble-mountains');
  await page.getByRole('button', { name: 'Find a guide' }).click();
  await page.getByRole('button', { name: 'Report or block' }).click();
  await page.getByRole('button', { name: 'Spam or scam' }).click();
  await waitFor(page, 'Report sent. Thank you.');
  await page.getByRole('button', { name: 'Request this time' }).click();
  await page.locator('textarea[name=message]').fill('Please email contact@example.com');
  await page.getByRole('button', { name: 'Send request' }).click();
  await waitFor(page, 'Remove contact details');
  const message = 'Could we talk about the stone inscriptions?';
  await page.locator('textarea[name=message]').fill(message);
  await page.getByRole('button', { name: 'Send request' }).click();
  await page.waitForURL('**/#connections');
  await waitFor(page, message);
  await page.goto(learner + '/?judge=start#connect');
  const request = page.locator('[data-req]').filter({ hasText: message });
  await request.getByRole('button', { name: 'Chấp nhận' }).click();
  await request.getByText('Đã chấp nhận', { exact: true }).waitFor();
  await request.getByRole('button', { name: 'Báo cáo hoặc chặn' }).click();
  await page.getByRole('button', { name: 'Nội dung không phù hợp' }).click();
  await waitFor(page, 'Đã gửi báo cáo.');
  await page.goto(admin);
  await page.getByRole('tab', { name: 'Yêu cầu & báo cáo' }).click();
  const report = page.getByRole('row').filter({ hasText: 'inappropriate' });
  await report.getByText('Lời nhắn được báo cáo').click();
  await report.getByText(message).waitFor();
  console.log('Connect: tourist request, contact rejection, learner acceptance and report received by Admin.');
}

async function verifyCamera(page) {
  await page.context().grantPermissions(['camera'], { origin: learner });
  await page.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = ok => ok({ coords: { latitude: 0, longitude: 0, accuracy: 10 } });
  });
  await page.goto(learner + '/?judge=start#home');
  await page.getByRole('link', { name: 'Camera', exact: true }).click();
  await page.getByRole('button', { name: 'Mở camera', exact: true }).click();
  await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
  await waitFor(page, 'Không khớp GPS');
  await page.getByRole('link', { name: 'Tiếp: mở camera' }).click();
  await page.waitForFunction(() => document.querySelector('#cam-v')?.srcObject?.active);
  await page.getByRole('button', { name: 'Chọn nơi' }).click();
  await waitFor(page, 'Ngũ Hành Sơn');
  console.log('Camera: Home viewfinder opens with GPS out of range, and manual choice is offered.');
}

(async () => {
  let run = launch();
  let browser;
  try {
    const password = await run.password;
    browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
    const page = await browser.newPage({ viewport: { width: 1050, height: 820 } });
    page.setDefaultTimeout(8000);
    page.on('pageerror', error => console.error('Page error:', error.message));
    await verifyAdmin(page, password);
    await verifyAuthoring(page);
    await verifyLearner(page);
    await verifyConnect(page);
    await verifyCamera(page);
    for (const url of ['/judge/portal.css', '/judge/bai-a1.json', '/assets/data/landmark-learning.v1.json']) {
      assert.equal((await fetch(learner + url)).status, 200);
    }
    assert.equal(spawnSync(process.execPath, ['scripts/judge/reset.cjs'], { cwd: dir }).status, 1);
    await stop(run);
    run = launch();
    await run.password;
    const getCatalog = async () => (await fetch(learner + '/assets/data/landmark-learning.v1.json')).json();
    assert.deepEqual((await getCatalog()).lessons.map(lesson => lesson.level).sort(), ['A1', 'A2']);
    await stop(run);
    const reset = spawnSync(process.execPath, ['scripts/judge/reset.cjs'], { cwd: dir, encoding: 'utf8' });
    assert.equal(reset.status, 0, reset.stderr);
    assert.ok(fs.readdirSync(dir).some(name => name.startsWith('judge-backup-')));
    run = launch();
    await run.password;
    assert.equal((await getCatalog()).lessons.length, 0);
    console.log('Launcher: restart preserves published lessons; reset requires stopped services, backs up data and restores the original catalog.');
  } finally {
    await browser?.close();
    await stop(run);
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
