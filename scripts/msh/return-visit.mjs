// Live smoke test; deliberately separate from CI's offline regression suite.
// node scripts/msh/return-visit.mjs https://nonarkara.org [expected-build]
import assert from 'node:assert/strict';
import { chromeExecutable, loadChromium } from './playwright.mjs';

const base = new URL(process.argv[2] || 'https://nonarkara.org');
const expected = process.argv[3];
const chromium = await loadChromium();
const browser = await chromium.launch({
  executablePath: chromeExecutable(),
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => localStorage.setItem('nonarkara.lang', 'th'));
  const url = new URL('/?guest&view=plan', base);
  url.searchParams.set('probe', String(Date.now()));
  const navigate = { waitUntil: 'domcontentloaded', timeout: 45000 };

  for (let visit = 1; visit <= 3; visit++) {
    const response = visit === 1 ? await page.goto(url.href, navigate) : await page.reload(navigate);
    assert.equal(response.status(), 200);
    if (visit > 1) assert(response.fromServiceWorker(), 'return navigation bypassed the service worker');
    await page.waitForFunction(() => document.documentElement.lang === 'th'
      && /[ก-๙]/.test(document.querySelector('#plan')?.innerText || '')
      && document.querySelector('#plan-guest-qr')?.naturalWidth > 0);
    const { font, family, build } = await page.evaluate(async () => {
      const faces = await document.fonts.load('400 16px "IBM Plex Sans Thai"', 'สวัสดีกรุงเทพ');
      return { font: faces.some((face) => face.status === 'loaded'),
        family: getComputedStyle(document.querySelector('#plan')).fontFamily, build: window.NON_BUILD };
    });
    assert(font, 'Thai font fell back to a system font');
    assert.match(family, /^"?IBM Plex Sans Thai"?\s*,/, 'PLAN does not prefer the Thai face');
    if (expected) assert.equal(build, expected);
    console.log(`visit ${visit}: Thai font + vCard QR · ${visit > 1 ? 'worker-controlled' : 'fresh'} · build ${build}`);
    if (visit === 1) await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 45000 });
  }

  const room = new URL(url);
  room.searchParams.set('view', 'room');
  await page.goto(room.href, navigate);
  await page.waitForFunction(() => !!window.__ground);
  assert.equal(await page.evaluate(() => !!window.__cityModel), false, 'Bangkok built before looking down');
  await page.keyboard.press('j');
  await page.waitForFunction(() => document.body.dataset.ground === 'on'
    && window.__cityModel?.group.visible
    && document.querySelector('#ground-cap-meta')?.textContent.includes('LEVEL-DERIVED')
    && Number(document.body.dataset.groundTiles?.split('/')[0]) > 0, null, { timeout: 30000 });
  console.log('Bangkok: ground tiles and charcoal city rendered in a phone-size viewport',
    await page.evaluate(() => ({ tiles: document.body.dataset.groundTiles,
      ink: window.__cityModel.faces.material.color.getHexString() })));
  assert.equal(await page.evaluate(() => window.__cityModel.faces.material.color.getHexString()), '2b343c');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__groundGroup.visible === false);

  const record = await page.goto(new URL('/mixtape', base).href, navigate);
  assert.equal(record.status(), 200);
  assert.equal(new URL(page.url()).pathname, '/mixedtape');
  await page.getByRole('heading', { name: 'A MIXTAPE', exact: true }).waitFor();
  console.log('record redirect: /mixtape → /mixedtape');

  const missing = await page.goto(new URL(`/missing-return-visit-${Date.now()}`, base).href, navigate);
  assert(missing.fromServiceWorker(), '404 probe bypassed the service worker');
  assert.equal(missing.status(), 404);
  assert.deepEqual(errors, [], 'uncaught page errors');
  console.log('worker-controlled unknown path: HTTP 404');
} finally {
  await browser.close();
}
