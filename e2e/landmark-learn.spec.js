const { test, expect } = require('@playwright/test');
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');

// Landmark lessons (docs/landmark-learning-spec.md §7). Cloud off as in smoke.spec.js; the fixture catalog is served for the public URL.
const SITE = 'http://127.0.0.1:4199/';
const FIXTURE = path.join(__dirname, '../tests/fixtures/landmark-learning.fixture.json');
const SHOTS = path.join(__dirname, '../docs/screenshots');
// A fixed learningId keeps the same local owner across reloads (the init script re-seeds the user every load).
const LEARNER = { user: { name: 'Lan', consent: { terms: true }, placeId: 'other', learningId: 'local-e2e' }, lang: 'vi' };
const AI = /\.netlify\/functions|\/api\/|anthropic|openai|groq|azure|cognitive|ai-converse/i;

async function open(page, { fixture = true, seed = LEARNER } = {}) {
  await page.route(SITE + 'config.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.ECHOLAC_CONFIG={};' }));
  if (fixture) await page.route('**/assets/data/landmark-learning.v1.json', r => r.fulfill({ path: FIXTURE, contentType: 'application/json' }));
  await page.addInitScript(s => { for (const [k, v] of Object.entries(s)) localStorage.setItem('lt:' + k, JSON.stringify(v)); }, seed);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => /Content Security Policy|unknown action/.test(m.text()) && errors.push(m.text()));
  return errors;
}
const noSideScroll = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
// Camera → Chọn địa điểm thủ công → Ngũ Hành Sơn (real recognition needs the device camera; never faked here)
async function manualPick(page) {
  await page.goto(SITE + '#explore');
  await page.getByRole('button', { name: 'Mở camera' }).click();
  await page.getByRole('button', { name: 'Chọn địa điểm thủ công' }).click();
  await page.locator('#sheet-root').getByRole('button', { name: /Marble Mountains/ }).click();
  await expect(page.locator('#pr-h')).toHaveText('Ngũ Hành Sơn');
}
const tapTargets = async (page, sel) => {
  for (const b of await page.locator(sel).all()) {
    const r = await b.boundingBox();
    if (r) expect(Math.min(r.width, r.height), await b.textContent()).toBeGreaterThanOrEqual(44);
  }
};

// Mobile-only slice (owner order 30/11): every landmark flow runs at both phone widths.
for (const [width, height] of [[360, 800], [390, 844]]) test.describe(`${width}px`, () => {
test.use({ viewport: { width, height } });

test('entry points: library and direct URL open the same landmark page; Back returns to the source', async ({ page }) => {
  const errors = await open(page);
  await page.goto(SITE + '#explore');
  await page.locator('.loc-row', { hasText: 'Marble Mountains' }).click();
  await expect(page).toHaveURL(/#learn\/marble-mountains$/);
  await expect(page.locator('.ll-draft')).toHaveText('Bản nháp local · chưa duyệt');
  await page.locator('.topbar .icon-btn').first().click();
  await expect(page).toHaveURL(/#explore$/);

  await page.goto(SITE + '#learn/marble-mountains');
  await page.reload();
  await expect(page.locator('#ll-lv-B1')).toBeVisible();
  await page.goto(SITE + '#learn/no-such-place');
  await expect(page.locator('#ll-h')).toHaveText('Không tìm thấy địa danh');
  expect(errors).toEqual([]);
});

test('levels and progress: B1 quiz resumes at the first unanswered question; A2 keeps its own record', async ({ page }) => {
  const errors = await open(page);
  await page.goto(SITE + '#learn/marble-mountains');
  await expect(page.locator('#ll-lv-A2')).toHaveAttribute('aria-pressed', 'true'); // no estimate: lowest published level
  await page.locator('#ll-lv-B1').click();
  await page.locator('#ll-tab-quiz').click();
  await expect(page.locator('#ll-tab-quiz')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#ll-step-h')).toBeFocused();
  await expect(page.locator('#ll-panel')).toContainText('1/2');
  await page.locator('.ll-choice').first().click();
  await expect(page.locator('#ll-q-fb')).toBeVisible();
  await page.reload();
  await expect(page.locator('#ll-lv-B1')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#ll-tab-quiz')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#ll-panel')).toContainText('2/2');
  await page.locator('#ll-lv-A2').click();
  await page.locator('#ll-tab-quiz').click();
  await expect(page.locator('#ll-panel')).toContainText('1/2');
  expect(errors).toEqual([]);
});

test('scripted speak: sample dialog keeps the turn and focus, no mic is requested, language switch keeps English, no AI requests', async ({ page }) => {
  const errors = await open(page);
  const calls = [];
  page.on('request', r => ['fetch', 'xhr', 'websocket'].includes(r.resourceType()) && AI.test(r.url()) && calls.push(r.url()));
  await page.goto(SITE + '#learn/marble-mountains');
  await page.locator('#ll-tab-speak').click();
  await expect(page.locator('#ll-panel')).toContainText('theo mẫu');
  await page.getByRole('button', { name: 'Bỏ qua ôn từ' }).click();
  await expect(page.locator('#ll-prompt')).toContainText('What is Ma Nhai?');
  await page.locator('#ll-sample-0').click();
  await expect(page.locator('#ll-sample-dlg')).toBeVisible();
  await page.locator('#ll-dlg-close').click();
  await expect(page.locator('#ll-sample-dlg')).toBeHidden();
  await expect(page.locator('#ll-sample-0')).toBeFocused();
  await expect(page.locator('#ll-prompt')).toContainText('What is Ma Nhai?');
  await expect(page.locator('#ll-mic')).toHaveCount(0); // phase 1 never asks for the mic (PRD §9)
  await expect(page.locator('#ll-panel [role="note"]').last()).toContainText('nói thành tiếng rồi bấm Xong');
  await page.fill('#ll-answer', 'It is a group of texts carved on the rock.');
  await page.getByRole('button', { name: 'Xong', exact: true }).click();
  await expect(page.locator('.ll-fb')).toContainText('Ma Nhai is a group of texts carved into rock.');
  await page.evaluate(() => setLang('en'));
  await expect(page.locator('#ll-prompt')).toContainText('What is Ma Nhai?');
  await expect(page.locator('#ll-panel')).toContainText('Sample answer');
  await page.getByRole('button', { name: 'Next question' }).click();
  await expect(page.locator('#ll-prompt')).toContainText('Where can I see it?');
  expect(calls).toEqual([]);
  expect(errors).toEqual([]);
});

test('public catalog: no published lesson shows "Chưa có bài" and no draft content', async ({ page }) => {
  const errors = await open(page, { fixture: false });
  await page.goto(SITE + '#learn/marble-mountains');
  await expect(page.locator('.ll-none')).toContainText('Chưa có bài');
  await expect(page.locator('#ll')).not.toContainText('Ma Nhai');
  await expect(page.locator('.ll-draft')).toHaveCount(0);
  await expect(page.locator('#lt-tabs')).toBeVisible(); // the on-the-spot lesson stays
  expect(errors).toEqual([]);
});

test('layout: one column, main action visible, material on demand, 44 px targets, no side scroll; screenshots', async ({ page }) => {
  const errors = await open(page);
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.goto(SITE + '#learn/marble-mountains');
  await page.locator('#ll-tab-speak').click();
  await page.getByRole('button', { name: 'Bỏ qua ôn từ' }).click();
  await page.reload();
  await expect(page.locator('.ll-aside-body')).toBeHidden();
  await expect(page.locator('#ll-tab-speak')).toBeInViewport();
  await page.locator('.ll-aside-toggle').click();
  await expect(page.locator('.ll-aside-body')).toBeVisible();
  await expect(page.locator('#ll-answer')).toBeHidden(); // reload restores Speak to its start, not mid-turn
  await tapTargets(page, '#ll button, #ll a');
  expect(await noSideScroll(page)).toBe(true);
  await page.screenshot({ path: path.join(SHOTS, `landmark-learn-${width}.png`) });
  expect(errors).toEqual([]);
});

test('camera result: manual pick shows information first, then each way to learn opens its step; screenshot', async ({ page }) => {
  const errors = await open(page);
  await manualPick(page);
  const sheet = page.locator('#sheet-root .sheet');
  await expect(sheet).toContainText('Marble Mountains');
  await expect(sheet.locator('.pr-facts li').first()).toContainText('Ma Nhai');
  await expect(sheet.locator('.pr-src')).toContainText('Cục Di sản văn hóa Việt Nam');
  await expect(sheet.locator('button[data-click="openVoicePractice"]')).toBeVisible();
  await expect(sheet.locator('.pr-off')).toHaveCount(0);
  await tapTargets(page, '#sheet-root .sheet button, #sheet-root .sheet a');
  expect(await noSideScroll(page)).toBe(true);
  await sheet.evaluate(el => { el.scrollTop = el.scrollHeight; });
  await page.screenshot({ path: path.join(SHOTS, `camera-result-${width}.png`) });
  for (const [label, step] of [['Đọc & nghe', 'read'], ['Nói', 'speak'], ['Quiz', 'quiz']]) {
    await sheet.getByRole('button', { name: label, exact: true }).click();
    await expect(page).toHaveURL(/#learn\/marble-mountains$/);
    await expect(page.locator('#ll-tab-' + step)).toHaveAttribute('aria-selected', 'true');
    await manualPick(page);
  }
  expect(errors).toEqual([]);
});

test('camera result with the public catalog: information shows, the steps say "Chưa mở" and nothing navigates', async ({ page }) => {
  const errors = await open(page, { fixture: false });
  await manualPick(page);
  const sheet = page.locator('#sheet-root .sheet');
  await expect(sheet.locator('.pr-facts li').first()).toContainText('Năm ngọn núi');
  await expect(sheet.locator('.pr-off')).toHaveCount(3);
  for (const b of await sheet.locator('.pr-off').all()) await expect(b).toHaveAttribute('aria-disabled', 'true');
  await expect(sheet.locator('#pr-why')).toContainText('Chưa mở · Bài đang chờ duyệt nội dung');
  await expect(sheet).not.toContainText('Ma Nhai');
  await expect(sheet.locator('.ll-draft')).toHaveCount(0);
  await sheet.locator('.pr-off').first().dispatchEvent('click'); // aria-disabled and inside the sliding sheet: a real click can land outside the viewport
  await expect(page).toHaveURL(/#explore$/);
  await expect(sheet.locator('button[data-click="openVoicePractice"]')).toBeVisible();
  expect(errors).toEqual([]);
});
});

test('live Camera result uses the common landmark sheet and does not claim GPS verification', async ({ page }) => {
  const errors = await open(page, { fixture: false });
  await page.goto(SITE + '#camera');
  await expect(page.locator('#tm[data-state="intro"]')).toBeVisible();
  await expect(page.locator('#splash')).toBeHidden();
  await page.evaluate(() => recognised('dragon', loc('dragon-bridge')));
  const sheet = page.locator('#sheet-root .sheet');
  await expect(sheet.locator('#pr-h')).toHaveText('Cầu Rồng');
  await expect(sheet.locator('.pr-off')).toHaveCount(3);
  await expect(sheet.getByRole('button', { name: 'Quét lại' })).toBeVisible();
  await expect(sheet.getByRole('button', { name: 'Không phải nơi này' })).toBeVisible();
  await sheet.getByRole('button', { name: 'Bài học tại chỗ' }).click();
  await expect(page).toHaveURL(/#learn\/dragon-bridge$/);
  await expect(page.getByText('Gợi ý từ Camera · chưa kiểm tra GPS', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('authoring tool: TXT import shows line locators, prompt is prepared, a bad draft keeps the source', async ({ page }) => {
  const { listenAuthoring } = require('../scripts/authoring-serve.cjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'll-author-'));
  const server = await new Promise(res => { const s = listenAuthoring({ dataDir: dir, exportFile: path.join(dir, 'out.json') }, 0, () => res(s)); });
  const url = `http://127.0.0.1:${server.address().port}/`;
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => /Content Security Policy/.test(m.text()) && errors.push(m.text()));
  try {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(url);
    await page.setInputFiles('#a-files', { name: 'ma-nhai.txt', mimeType: 'text/plain', buffer: Buffer.from('Ma Nhai <b>là</b> văn khắc.\n\nĐoạn hai.') });
    await expect(page.locator('#a-segments')).toContainText('line 1');
    await expect(page.locator('#a-segments')).toContainText('<b>là</b>'); // shown as text, never parsed
    await page.locator('#a-prompt-btn').click();
    await expect(page.locator('#a-prompt')).not.toHaveValue('');
    await page.fill('#a-json', '{ not json');
    await page.locator('#a-import').click();
    await expect(page.locator('#a-issues')).not.toBeEmpty();
    await expect(page.locator('#a-sources')).toContainText('ma-nhai.txt');
    await page.screenshot({ path: path.join(SHOTS, 'authoring-1440.png') });
  } finally {
    server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
  expect(errors).toEqual([]);
});
