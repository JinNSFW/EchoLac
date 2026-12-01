const { test, expect } = require('@playwright/test');

const SITE = `http://127.0.0.1:${process.env.ECHOLAC_CONNECT_TEST_PORT || 4199}/`;
const startsAt = '2032-10-11T02:00:00.000Z';
const locationRow = { id: 'han-market', name_vi: 'Chợ Hàn', name_en: 'Han Market' };
const slot = { id: 'slot-1', student_id: 'student', display_name: 'Lan', level: 'B1', starts_at: startsAt, interests: ['food'] };

async function open(page, url, role, rpc) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => { if (/Content Security Policy|unknown action/.test(msg.text())) errors.push(msg.text()); });
  await page.route(SITE + 'config.js', route => route.fulfill({ contentType: 'text/javascript', body: 'window.ECHOLAC_CONFIG={};' }));
  await page.route(SITE + 'connect-test', async route => {
    const { name, args } = route.request().postDataJSON();
    await route.fulfill({ json: rpc(name, args) });
  });
  await page.addInitScript(({ role }) => {
    localStorage.setItem('lt:user', JSON.stringify({ name: 'Local test', consent: { terms: true }, placeId: 'other', learningId: 'local-test' }));
    localStorage.setItem('lt:connect-role', JSON.stringify(role));
    localStorage.setItem('lt:lang', JSON.stringify('vi'));
  }, { role });
  await page.goto(SITE + url);
  await page.evaluate(({ role, locationRow }) => {
    const uid = role === 'student' ? 'student' : 'tourist';
    const tables = {
      profiles: { id: uid, role, level: 'B1', age_group: 'adult', verification_status: 'verified' },
      locations: [locationRow], blocks: [],
    };
    const c = {
      from(name) {
        const query = {
          select: () => query, eq: () => query, maybeSingle: () => query,
          then: resolve => Promise.resolve({ data: tables[name] }).then(resolve),
        };
        return query;
      },
      async rpc(name, args) {
        const response = await fetch('/connect-test', { method: 'POST', body: JSON.stringify({ name, args }) });
        return { data: await response.json() };
      },
    };
    connectClient = async () => ({ c, uid });
    loadConnect(true);
  }, { role, locationRow });
  return errors;
}

for (const width of [360, 390]) test.describe(`Connect at ${width}px`, () => {
  test.use({ viewport: { width, height: 800 } });

  test('traveller chooses an approved guide, gets an inline error and sends a request', async ({ page }) => {
    let booking, retry;
    const errors = await open(page, '#spot/han-market', 'tourist', (name, args) => {
      if (name === 'connect_read') return { gate: 'ready', slots: args.p_location ? [slot] : [], bookings: booking ? [booking] : [] };
      expect(args.p_action).toBe('request');
      expect(args.p_data.id).toBe(slot.id);
      if (args.p_data.message.includes('@')) { retry = args.p_data.retry_id; return { reason: 'contact-in-message' }; }
      expect(args.p_data.retry_id).toBe(retry);
      booking = { ...slot, id: 'request-1', tourist_id: 'tourist', location_id: locationRow.id, status: 'pending', mode: 'one-to-one', message: args.p_data.message };
      return { ok: true, id: booking.id };
    });
    await page.getByRole('button', { name: 'Find a guide' }).click();
    await expect(page.locator('#connect-guides .c-guide')).toContainText('Lan');
    await expect(page.locator('#connect-guides .c-guide .tag').first()).toHaveText('B1');
    await page.getByRole('button', { name: 'Request this time' }).click();
    await page.getByLabel('Message in English (optional)').fill('name@example.test');
    await page.getByRole('button', { name: 'Send request' }).click();
    await expect(page.getByRole('alert')).toContainText('Remove contact details');
    await page.getByLabel('Message in English (optional)').fill('I would love to learn about the market.');
    await page.getByRole('button', { name: 'Send request' }).click();
    await expect(page).toHaveURL(/#connections$/);
    await expect(page.locator('[data-req="request-1"]')).toContainText('Han Market');
    expect(errors).toEqual([]);
  });

  test('student accepts a request and sees a confirmed appointment card', async ({ page }) => {
    let status = 'pending';
    const errors = await open(page, '#connect', 'student', (name, args) => {
      if (name === 'connect_push') return { enabled: false, available: true };
      if (name === 'connect_read') return { gate: 'ready', slots: [], bookings: [{
        id: 'request-1', tourist_id: 'tourist', student_id: 'student', location_id: locationRow.id,
        starts_at: startsAt, display_name: 'Alex', mode: 'one-to-one', status,
      }] };
      expect(args).toEqual({ p_action: 'respond', p_data: { id: 'request-1', decision: 'accepted' } });
      status = 'accepted';
      return { ok: true };
    });
    const accept = page.getByRole('button', { name: 'Chấp nhận', exact: true });
    await expect(accept).toBeVisible();
    expect((await accept.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await accept.click();
    await expect(page.locator('[data-req="request-1"]')).toContainText('Đã chấp nhận');
    await expect(page.locator('[data-req="request-1"]')).toContainText('Alex');
    await expect(page.locator('[data-req="request-1"]')).toContainText('Chợ Hàn');
    expect(errors).toEqual([]);
  });

  test('closed pilot keeps report and block actions available without identifying the other person', async ({ page }) => {
    let blocked = false, reported = false;
    const errors = await open(page, '#connections', 'tourist', (name, args) => {
      if (name === 'connect_read') return { gate: 'pilot-closed', slots: [], bookings: [] };
      if (args.p_action === 'list') return blocked ? [] : [{ id: 'request-1', starts_at: startsAt, location_id: locationRow.id }];
      expect(name).toBe('connect_safety');
      expect(args.p_request).toBe('request-1');
      if (args.p_action === 'report') { expect(args.p_reason).toBe('unsafe'); reported = true; }
      if (args.p_action === 'block') blocked = true;
      return { ok: true };
    });
    await expect(page.getByText('The pilot is closed.')).toBeVisible();
    await page.getByRole('button', { name: 'Report or block' }).click();
    await page.getByRole('button', { name: 'Unsafe behaviour' }).click();
    await expect(page.getByText('Report sent.')).toBeVisible();
    await page.getByRole('button', { name: 'Report or block' }).click();
    await page.getByRole('button', { name: 'Block this person' }).click();
    await expect(page.getByRole('button', { name: 'Report or block' })).toHaveCount(0);
    expect(reported && blocked).toBe(true);
    expect(errors).toEqual([]);
  });
});
