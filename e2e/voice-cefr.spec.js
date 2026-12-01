const { test, expect } = require('@playwright/test');

const site = `http://127.0.0.1:${process.env.ECHOLAC_VOICE_TEST_PORT || 4199}/`;
const keys = ['task', 'coherence', 'range', 'accuracy', 'fluency'];
const quote = 'We watched the boats go by';
const cefr = {
  range: ['A2', 'B1'], confidence: 'medium', rubricVersion: '2026-12-02-v1',
  criteria: Object.fromEntries(keys.map(key => [key, { band: key === 'accuracy' ? 'A1' : 'A2', evidence: [quote] }])),
};
const feedback = { strength: 'detail', quote, next: 'closing', try: 'End with a recommendation.' };

async function load(page, reply) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (/Content Security Policy|unknown action/.test(message.text())) errors.push(message.text()); });
  await page.route(site + 'config.js', route => route.fulfill({ contentType: 'text/javascript', body: 'window.ECHOLAC_CONFIG={};' }));
  await page.route('**/functions/v1/voice-practice', route => {
    const body = route.request().postDataJSON();
    return route.fulfill({ json: body.audio ? reply(body) : { available: true } });
  });
  await page.addInitScript(() => {
    localStorage.setItem('lt:user', JSON.stringify({ name: 'Local test', placeId: 'other', learningId: 'cefr-test', consent: { terms: true }, voiceConsentAt: '2026-11-29T10:00:00Z' }));
    localStorage.setItem('lt:lang', JSON.stringify('vi'));
  });
  await page.goto(site + '#home');
  await expect(page.locator('#splash')).toBeHidden();
  await page.evaluate(() => {
    Object.assign(CLOUD, { url: location.origin, key: 'test' });
    cloudUserId = () => 'test';
    cloudSignal = () => new AbortController().signal;
    cloudClient = async () => ({ auth: { getSession: async () => ({ data: { session: { access_token: 'test', user: { id: 'test' } } } }) } });
    asrDecode = async () => new Float32Array([0.2, 0.2]);
    pronAudible = () => true;
    createDirectionsRecorder = change => ({ clip: {}, start: () => change('ready'), reset: () => change('idle') });
  });
  return errors;
}

async function submit(page, reading = false) {
  await page.locator('[data-voice-record]').click();
  if (reading) await page.locator('[data-voice-reading]').check();
  await page.locator('[data-voice-consent]').check();
  await page.locator('[data-voice-send]').click();
}

async function allBandsHaveNotice(page) {
  const bands = await page.locator('[data-cefr-band]').all();
  expect(bands.length).toBeGreaterThan(0);
  for (const band of bands) {
    await expect(band.locator('xpath=ancestor::*[@data-cefr-surface][1]').locator('[data-cefr-notice]'))
      .toContainText('chưa được giáo viên kiểm định');
  }
}

for (const width of [360, 390]) test.describe(`Speaking estimate at ${width}px`, () => {
  test.use({ viewport: { width, height: 820 } });

  test('story shows an estimate, five excerpts, practice advice and an account summary', async ({ page }) => {
    const errors = await load(page, () => ({ ...feedback, cefr, wordCount: 37, wordsPerMinute: 111 }));
    await page.evaluate(() => openVoicePractice('story'));
    await submit(page);
    await expect(page.locator('[data-cefr-overview]')).toContainText('A2–B1');
    await expect(page.locator('[data-cefr-overview]')).toContainText('111 từ/phút');
    await page.getByRole('button', { name: 'Vì sao?' }).click();
    await expect(page.locator('[data-cefr-details] q')).toHaveCount(5);
    for (const evidence of await page.locator('[data-cefr-details] q').all()) await expect(evidence).toHaveText(quote);
    await allBandsHaveNotice(page);
    await expect(page.locator('#voice-cefr-detail-title')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Vì sao?' })).toBeFocused();
    await page.getByRole('button', { name: 'Luyện tiếp' }).click();
    await expect(page.locator('[data-voice-cefr-goal]')).toContainText('Độ chính xác');
    await expect(page.locator('[data-voice-record]')).toBeFocused();
    // Re-submitting one recording only contributes one history item.
    await page.locator('[data-voice-consent]').check();
    await page.locator('[data-voice-send]').click();
    await expect(page.locator('[data-cefr-overview]')).toBeVisible();
    await expect.poll(() => page.evaluate(() => voiceCefrHistory().length)).toBe(1);
    await page.evaluate(() => { location.hash = '#profile'; });
    await expect(page.locator('#app [data-cefr-surface]')).toContainText('Cần thêm 2 bài');
    await page.evaluate(() => openVoicePractice('story'));
    await submit(page);
    await expect.poll(() => page.evaluate(() => voiceCefrHistory().length)).toBe(2);
    await submit(page);
    await expect.poll(() => page.evaluate(() => voiceCefrHistory().length)).toBe(3);
    await page.evaluate(() => { location.hash = '#radar'; });
    await expect(page.locator('#app [data-cefr-band]')).toHaveText('A2–B1');
    await allBandsHaveNotice(page);
    const stored = await page.evaluate(() => JSON.stringify(voiceCefrHistory()));
    expect(stored).not.toMatch(/evidence|We watched the boats go by/);
    await page.evaluate(() => { connectHint = 'tourist'; location.hash = '#profile'; });
    await expect(page.locator('#app [data-cefr-surface]')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('trainee guide describes the short answer and read-aloud stays on word matching', async ({ page }) => {
    const errors = await load(page, body => body.readSample
      ? { kind: 'read-aloud', matched: 4, total: 8 } : { ...feedback, wordCount: 21, cefr: null });
    await page.evaluate(() => openVoicePractice('guide', 'dragon-bridge'));
    await submit(page);
    await expect(page.locator('[data-voice-result]')).toContainText('Chưa đủ dữ liệu để ước lượng');
    await expect(page.locator('[data-voice-result]')).toContainText('ít nhất 30 từ');
    await expect(page.locator('[data-voice-result] [data-cefr-band]')).toHaveCount(0);
    await submit(page, true);
    await expect(page.locator('[data-voice-result]')).toContainText('4/8 từ');
    await expect(page.locator('[data-voice-result] [data-cefr-surface]')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});
