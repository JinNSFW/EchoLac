const { test, expect } = require('@playwright/test');

const SITE = 'http://127.0.0.1:4199/';
const demo = SITE + '?demo=1';
const openButton = page => page.getByRole('button', { name: 'Mở camera demo' });
const shutter = page => page.getByRole('button', { name: 'Chụp ảnh' });
const live = page => page.locator('#cam-v').evaluate(v => v.videoWidth > 0 && v.srcObject?.active);

test.use({ launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } });

test.beforeEach(async ({ page, context }) => {
  await context.grantPermissions(['camera'], { origin: SITE });
  await page.route(SITE + 'config.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.ECHOLAC_CONFIG={};' }));
});

test('opens a video stream without requesting GPS, releases it on Back, and retries after reload', async ({ page }) => {
  await page.addInitScript(() => {
    window.gpsRequests = 0;
    navigator.geolocation.getCurrentPosition = () => { window.gpsRequests++; };
  });
  await page.goto(demo);
  await openButton(page).click();
  await expect(shutter(page)).toBeEnabled();
  await expect.poll(() => live(page)).toBe(true);
  expect(await page.evaluate(() => gpsRequests)).toBe(0);
  await page.evaluate(() => { window.demoTrack = document.querySelector('#cam-v').srcObject.getVideoTracks()[0]; });
  await page.goBack();
  await expect(openButton(page)).toBeVisible();
  expect(await page.evaluate(() => demoTrack.readyState)).toBe('ended');
  await page.goForward();
  await page.reload();
  await expect(shutter(page)).toBeDisabled();
  await openButton(page).click();
  await expect.poll(() => live(page)).toBe(true);
});

for (const [name, status, message] of [
  ['nearby', 'nearby', /Gần|địa danh ở gần/],
  ['out of range', 'outside', /Không khớp GPS/],
  ['denied', 1, /Không có GPS/],
  ['timeout', 3, /Không có GPS/],
  ['pending', null, /Đang tìm vị trí/],
]) {
  test(`optional GPS ${name} never gates the demo camera`, async ({ page }) => {
    await page.addInitScript(result => {
      navigator.geolocation.getCurrentPosition = (ok, error) => {
        if (typeof result === 'string') {
          const coords = result === 'nearby'
            ? { latitude: 16.0604, longitude: 108.2276, accuracy: 10 }
            : { latitude: 0, longitude: 0, accuracy: 10 };
          ok({ coords });
        } else if (result !== null) error({ code: result });
      };
    }, status);
    await page.goto(demo + '#locate');
    await page.getByRole('button', { name: 'Kiểm tra GPS' }).click();
    await expect(page.locator('#loc-body')).toContainText(message);
    await openButton(page).click();
    await expect.poll(() => live(page)).toBe(true);
    await expect(page.locator('.gps-chip')).toContainText('Chỉ dùng ảnh');
  });
}

test('camera permission failure offers retry and an uncertain image does not verify a place', async ({ page }) => {
  await page.addInitScript(() => {
    const getMedia = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    let first = true;
    navigator.mediaDevices.getUserMedia = constraints => {
      if (!first) return getMedia(constraints);
      first = false;
      return Promise.reject(new DOMException('Camera denied in test', 'NotAllowedError'));
    };
  });
  await page.goto(demo);
  await openButton(page).click();
  await expect(page.locator('#cam-hint')).toContainText('Bật quyền camera');
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await expect.poll(() => live(page)).toBe(true);
  await page.evaluate(() => { similarityService = async () => ({ 'dragon-bridge': 0.7, 'apec-park': 0.2 }); });
  await shutter(page).click();
  await expect(page.locator('#rec h2')).toHaveText('Kết quả demo · chỉ từ ảnh');
  await expect(page.locator('#rec')).toContainText('Bỏ qua trong chế độ demo');
  await expect(page.locator('#rec')).toContainText('Bạn cần tự xác nhận');
  await page.getByRole('button', { name: 'Chụp lại' }).click();
  await expect.poll(() => live(page)).toBe(true);
});

test('Home camera continues to photo capture and manual confirmation when GPS finds no match', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('lt:user', JSON.stringify({ name: 'Lan', placeId: 'other', consent: { terms: true } }));
    navigator.geolocation.getCurrentPosition = ok => ok({ coords: { latitude: 0, longitude: 0, accuracy: 10 } });
  });
  await page.goto(SITE + '#home');
  await page.getByRole('link', { name: 'Camera', exact: true }).click();
  await page.getByRole('button', { name: 'Mở camera', exact: true }).click();
  await page.getByRole('button', { name: 'Tiếp tục', exact: true }).click();
  await expect(page.locator('#loc-body')).toContainText('Không khớp GPS');
  await expect(page.locator('#loc-body')).not.toContainText('EchoLạc chưa hỗ trợ địa điểm này');
  await expect(openButton(page)).toHaveCount(0);
  await page.getByRole('link', { name: 'Tiếp: mở camera' }).click();
  await expect.poll(() => live(page)).toBe(true);
  await expect(page.locator('.gps-chip')).toContainText('Không khớp GPS');
  await page.evaluate(() => { similarityService = async () => ({ 'dragon-bridge': 0.95 }); });
  await shutter(page).click();
  await expect(page.locator('#rec')).toContainText('Hãy dựa vào ảnh để tự xác nhận địa danh');
  await expect(page.getByRole('button', { name: /Dragon Bridge/ })).toBeVisible();
});
