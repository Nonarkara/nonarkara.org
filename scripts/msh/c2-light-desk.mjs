// Exercise the real loader and service worker; no production note writes.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { readFile } from 'node:fs/promises';
import { loadChromium, chromeExecutable } from './playwright.mjs';
import { ownPort } from './own-port.mjs';

const site = await ownPort();
const origin = `http://non-c2-preview.test:${site.port}`;
const preview = '/?host&view=plan&desk=light';
const artifact = new URL('../../.msh-c2/', import.meta.url);
await mkdir(artifact, { recursive: true });
const swSource = await readFile(new URL('../../sw.js', import.meta.url), 'utf8');
const estate = new Set([...swSource.match(/const ROOM_SHELL = \[([\s\S]*?)\];/)[1].matchAll(/^\s*'([^']+)'/gm)].map(m => m[1]));
assert(estate.has('/app.js') && estate.has('/vendor-three-0.160.0.js'));
const receipt = { preview, viewports: [], visits: [] };
let browser;
try {
  browser = await (await loadChromium()).launch({ executablePath: chromeExecutable(), args: [
    '--enable-unsafe-swiftshader', '--no-proxy-server',
    '--host-resolver-rules=MAP non-c2-preview.test 127.0.0.1',
    `--unsafely-treat-insecure-origin-as-secure=${origin}`,
  ] });

  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const requests = [];
  const errors = [];
  ctx.on('request', r => requests.push({ path: new URL(r.url()).pathname, origin: new URL(r.url()).origin,
    worker: !!r.serviceWorker() }));
  ctx.on('page', p => p.on('pageerror', e => errors.push(e.message)));
  await ctx.route('https://**/*', r => r.abort()); // including the capture POST; every note is synthetic
  const p = await ctx.newPage();
  const none = () => requests.filter(r => r.origin === origin && estate.has(r.path));
  const appReady = () => p.waitForFunction(() => document.body.dataset.appReady === '1');
  const roomRoute = url => url.searchParams.has('host') && url.searchParams.get('view') === 'room';
  const deskRoute = url => url.searchParams.has('host') && url.searchParams.get('view') === 'plan'
    && url.searchParams.get('desk') === 'light';
  await p.goto(origin + preview, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 45000 });
  const cacheProof = () => p.evaluate(async room => {
    const paths = (await Promise.all((await caches.keys()).map(async k =>
      (await (await caches.open(k)).keys()).map(r => new URL(r.url).pathname)))).flat();
    return { estate: paths.filter(p => room.includes(p)), roomReady: paths.includes('/__non_room_ready') };
  }, [...estate]);
  assert.deepEqual(await cacheProof(), { estate: [], roomReady: false });
  assert.deepEqual(none(), [], 'clean desk and worker install must request zero estate files');
  assert.equal(await p.locator('#plan').getAttribute('aria-hidden'), 'false');
  assert.equal(await p.locator('#os-health').getAttribute('data-state'), 'unknown');
  const press = (selector) => p.locator(selector).click();

  await press('#hud-focus');
  await press('#pomo-toggle');
  await p.waitForFunction(() => document.getElementById('pomo-toggle').textContent === 'PAUSE');
  const sessionKey = 'nonarkara.focus-session.v1';
  const deadlineFrom = () => p.evaluate(key => JSON.parse(localStorage.getItem(key)).deadline, sessionKey);
  const deadline = await deadlineFrom();
  await p.keyboard.press('Escape');
  await press('#hud-note');
  await p.locator('#note-input').fill('C2 local fixture — not a real note');
  await press('#note-save');
  await p.locator('#note-list').getByText('C2 local fixture — not a real note').waitFor();
  await p.locator('#note-meta').getByText(/saved locally/).waitFor();
  await press('#note-close');

  await p.locator('#plan-projects summary').first().click();   // six names on a phone; open one
  await p.locator('#plan-projects button').first().click();
  const target = await p.locator('#modal a.modal-visit').getAttribute('href');
  assert.match(target, /^https?:\/\//);
  assert.ok(await p.locator('#modal img').getAttribute('src'));
  await press('#modal-close');
  await press('#plan-lang button[data-l="th"]');
  assert.equal(await p.locator('html').getAttribute('lang'), 'th');
  assert.equal(await p.locator('#plan-lang button[data-l="th"]').getAttribute('aria-pressed'), 'true');
  await press('#plan-lang button[data-l="zh"]');
  assert.equal(await p.locator('html').getAttribute('lang'), 'zh');
  await press('#plan-lang button[data-l="en"]');
  const theme = await p.locator('body').getAttribute('data-theme');
  await press('#hud-theme');
  assert.notEqual(await p.locator('body').getAttribute('data-theme'), theme);
  await press('#hud-theme');
  await press('#hud-frame');
  assert.equal(await p.locator('#modal .modal-visit').getAttribute('href'), '?host&view=plan&open=hud-frame');
  await press('#modal-close');
  await p.evaluate(() => {
    scrollTo(0, 0);
    document.getElementById('plan').scrollTop = 0;
  });
  for (const [width, height] of [[390, 844], [1024, 768], [1440, 900]]) {
    await p.setViewportSize({ width, height });
    const geometry = await p.evaluate(() => {
      const a = document.getElementById('plan-room').getBoundingClientRect();
      const b = document.getElementById('plan-full-desk').getBoundingClientRect();
      return { width: innerWidth, scrollWidth: document.documentElement.scrollWidth, roomRight: a.right,
        fullRight: b.right, fullHeight: b.height, headerBottom: Math.max(a.bottom, b.bottom) };
    });
    assert(geometry.scrollWidth <= width && geometry.roomRight <= width && geometry.fullRight <= width
      && geometry.fullHeight >= 44 && geometry.headerBottom > 0 && geometry.headerBottom < height,
      'the real first screen and controls must fit');
    await p.screenshot({ path: new URL(`desk-${width}.png`, artifact).pathname });
    receipt.viewports.push(geometry);
  }
  assert.deepEqual(none(), [], 'core actions must not start the estate');
  const js = await p.evaluate(() => performance.getEntriesByType('resource')
    .filter(r => r.name.startsWith(location.origin + '/') && new URL(r.name).pathname.endsWith('.js'))
    .reduce((total, r) => total + r.decodedBodySize, 0));
  receipt.visits.push({ case: 'cold + controlled core actions', estateRequests: 0, decodedPageJsBytes: js, cache: await cacheProof(),
    version: await p.locator('#plan-version-stamp').textContent() });

  await ctx.setOffline(true);
  await p.goto(origin + preview, { waitUntil: 'domcontentloaded' });
  await press('#plan-room');
  await p.locator('#plan-room-status').getByText(/Open the room online once/).waitFor();
  assert.equal(p.url(), origin + preview);
  await press('#hud-focus');
  await p.waitForFunction(() => document.getElementById('pomo-toggle').textContent === 'PAUSE');
  assert.equal(await deadlineFrom(), deadline);
  await p.keyboard.press('Escape');
  await ctx.setOffline(false);
  await p.waitForFunction(() => navigator.onLine);

  await p.setViewportSize({ width: 1024, height: 768 });
  await press('#plan-room');
  await p.waitForURL(roomRoute);
  await appReady();
  await p.waitForFunction(() => document.body.dataset.view === 'room' && window.__renderer?.info.render.frame > 0);
  await p.waitForFunction(async () => !!await caches.match('/__non_room_ready'), null, { timeout: 45000 });
  assert(none().some(r => r.path === '/vendor-three-0.160.0.js'));
  const enteredCache = await cacheProof();
  assert.equal(enteredCache.estate.length, estate.size);
  await p.goBack({ waitUntil: 'domcontentloaded' });
  await p.waitForURL(deskRoute);

  await ctx.setOffline(true);
  await press('#plan-room');
  await p.waitForURL(roomRoute);
  await appReady();
  await p.waitForFunction(() => document.body.classList.contains('scene-live') && window.__renderer.info.render.frame > 0);
  assert.equal(await deadlineFrom(), deadline);
  receipt.visits.push({ case: 'explicit room, Back, offline room reopening', warm: enteredCache, deadlinePreserved: true });
  assert.deepEqual(errors, []);
  await ctx.close();

  // A new context with a hard block on the app catches an accidental
  // dependency even if the class of error was hidden by a warm cache.
  const recovery = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await recovery.route('**/app.js', r => r.abort());
  await recovery.route('https://**/*', r => r.abort());
  const q = await recovery.newPage();
  await q.goto(origin + preview, { waitUntil: 'domcontentloaded' });
  await q.locator('#plan-room').click();
  await q.locator('#plan-room-status').getByText(/could not load/).waitFor();
  await q.locator('#plan-full-desk').click();
  await q.waitForURL(deskRoute);
  await q.locator('#hud-focus').click();
  assert(await q.locator('#pomodoro').isVisible());
  receipt.visits.push({ case: 'room request fails, recovery link returns to lightweight desk', passed: true });
  await recovery.close();
  await writeFile(new URL('c2-receipt.json', artifact), JSON.stringify(receipt, null, 2));
  console.log(JSON.stringify(receipt, null, 2));
} finally {
  await browser?.close();
  site.stop();
}
