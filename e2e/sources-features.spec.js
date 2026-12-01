const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

// docs/feature-prompt-sources.md AC-1..AC-5. Cloud is off (stubbed config.js), so the UI parts of AC-1/AC-2 override the
// cloud globals in the page (CLOUD, cloudUserId, cloudClient) and route the function URL: the real lib/grammar-check.js
// still runs and sends the request. Cross-device sync (AC-4) needs Supabase and is covered by tests/pron-review.test.cjs.
const SITE = 'http://127.0.0.1:4199/';
const FN = '**/functions/v1/grammar-check';
const LEARNER = { user: { name: 'Lan', consent: { terms: true }, placeId: 'other', learningId: 'local-e2e' }, lang: 'vi' };
const MATCH = { offset: 4, length: 2, message: 'Use past tense', shortMessage: '', ruleId: 'BASEFORM_PAST', category: 'GRAMMAR', replacements: ['went'] };
const DICT = [{ word: 'lantern', phonetic: '/ˈlæntən/', meanings: [{ partOfSpeech: 'noun', definitions: [{ definition: 'a lamp with a protective case' }] }] }];

async function open(page, seed = LEARNER) {
  await page.route(SITE + 'config.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.ECHOLAC_CONFIG={};' }));
  await page.addInitScript(s => { for (const [k, v] of Object.entries(s)) localStorage.setItem('lt:' + k, JSON.stringify(v)); }, seed);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => /Content Security Policy|unknown action/.test(m.text()) && errors.push(m.text()));
  return errors;
}
const fakeCloud = page => page.evaluate(() => {
  Object.assign(CLOUD, { enabled: true, url: location.origin, key: 'anon' });
  cloudVerifiedAdult = true; cloudUserId = () => 'u1'; cloudSignal = () => undefined;
  cloudClient = async () => ({ auth: { getSession: async () => ({ data: { session: { access_token: 't', user: { id: 'u1' } } } }) } });
});

for (const [width, height] of [[360, 800], [390, 844]]) test.describe(`${width}px`, () => {
  test.use({ viewport: { width, height } });

  test('AC-1/AC-2: consent first, no request before it; underline, sheet, then Radar to Tutor', async ({ page }) => {
    const errors = await open(page);
    const calls = [];
    await page.route(FN, r => { calls.push(JSON.parse(r.request().postData())); return r.fulfill({ json: { matches: [MATCH] } }); });
    await page.goto(SITE + '#tutor');
    await fakeCloud(page);
    await page.fill('#gc-tutor-text', 'She go to school yesterday.');
    await page.click('#gc-tutor-btn');
    await expect(page.locator('#gc-consent')).toBeVisible();
    expect(calls).toEqual([]);
    await page.click('#gc-consent-yes');
    await expect(page.locator('#gc-tutor-out .gc-err')).toHaveText('go');
    expect(calls).toEqual([{ text: 'She go to school yesterday.', lang: 'en-US', consent: true }]);
    await page.locator('#gc-tutor-out .gc-err').click();
    await expect(page.locator('#gc-sheet')).toContainText('went');
    await page.evaluate(() => closeSheet());
    // Radar lists skills, not sentences: its grammar row leads to the Tutor grammar list holding the recorded sentence.
    await page.evaluate(() => { location.hash = '#radar'; });
    await page.locator('[data-click="practiseThis"][data-arg="grammar"]').click();
    await expect(page).toHaveURL(/#tutor/);
    await expect(page.locator('#app')).toContainText('She went to school yesterday.');
    expect(errors).toEqual([]);
  });

  test('AC-2: the real client sends nothing before consent; quota gives the closed message', async ({ page }) => {
    const errors = await open(page);
    let n = 0;
    await page.route(FN, r => { n++; return r.fulfill({ status: 429, json: { error: 'quota' } }); });
    await page.goto(SITE + '#tutor');
    await fakeCloud(page);
    expect(await page.evaluate(() => checkGrammar('She go to school.'))).toMatchObject({ ok: false, code: 'NO_CONSENT' });
    expect(n).toBe(0);
    await page.evaluate(() => setGrammarConsent(true));
    await page.fill('#gc-tutor-text', 'She go to school yesterday.');
    await page.click('#gc-tutor-btn');
    await expect(page.locator('#gc-tutor-out')).toContainText('Chưa mở · Hết lượt hôm nay');
    expect(n).toBe(1);
    expect(errors).toEqual([]);
  });

  test('AC-3: A2 comparative topic has rule, 5 credited examples, 5 exercises; a wrong gap reaches Tutor', async ({ page }) => {
    const errors = await open(page);
    await page.goto(SITE + '#practice/danang');
    await page.click('#gp-level-A2');
    await page.click('#gp-topic-comparative-than');
    await expect(page.locator('#gp-rule')).toBeVisible();
    await expect(page.locator('#gp-examples li')).toHaveCount(5);
    await expect(page.locator('#gp-examples li .gp-credit')).toHaveCount(5);
    for (const c of await page.locator('#gp-examples .gp-credit').all()) await expect(c).not.toBeEmpty();
    await expect(page.locator('[id^=gp-ex-]')).toHaveCount(5);
    const wrong = await page.evaluate(() => {
      const x = GP.topic.exercises.find(e => e.type === 'gap');
      return { id: x.id, choice: x.choices.find(c => c !== x.answer) };
    });
    await page.locator(`#gp-ex-${wrong.id} .chip`, { hasText: new RegExp(`^${wrong.choice}$`) }).click();
    expect(await page.evaluate(() => S.errors.filter(e => e.cat === 'grammar').length)).toBeGreaterThan(0);
    await page.evaluate(() => { location.hash = '#tutor'; });
    await expect(page.locator('#app')).toContainText(await page.evaluate(() => S.errors.find(e => e.cat === 'grammar').word));
    expect(errors).toEqual([]);
  });

  test('AC-4 (local): dictionary word is added to Từ của bạn, edited and deleted', async ({ page }) => {
    const errors = await open(page);
    await page.route('https://api.dictionaryapi.dev/**', r => r.fulfill({ json: DICT }));
    await page.goto(SITE + '#tutor');
    await page.fill('#dict-q', 'lantern');
    await page.click('#dict-go');
    await page.click('#dict-add');
    await expect(page.locator('#dict-add-status')).toContainText('Đã thêm');
    await page.evaluate(() => { location.hash = '#home'; });
    await page.locator('.uw-open').click();
    await expect(page.locator('#uw-list')).toContainText('lantern');
    await page.locator('.uw-edit').click();
    await page.fill('#uw-meaning', 'đèn lồng');
    await page.click('#uw-save');
    await expect(page.locator('#uw-list')).toContainText('đèn lồng');
    await page.locator('.uw-delete').click();
    await page.locator('.uw-delete').click();
    await expect(page.locator('#uw-list')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('AC-5: Settings lists every used source with name, licence and https link', async ({ page }) => {
    const errors = await open(page);
    const used = JSON.parse(fs.readFileSync(path.join(__dirname, '../assets/data/learning/sources.json'), 'utf8')).filter(s => s.status === 'used');
    expect(used.length).toBeGreaterThan(0);
    await page.goto(SITE + '#profile');
    await page.click('#sources-toggle');
    const items = page.locator('#sources-list .src-item');
    await expect(items.first()).toBeVisible();
    for (const s of used) {
      const li = items.filter({ hasText: s.name });
      await expect(li, s.id).toHaveCount(1);
      await expect(li).toContainText(s.license);
      await expect(li.locator('a[href^="https://"]').first()).toBeVisible();
    }
    expect(errors).toEqual([]);
  });
});
