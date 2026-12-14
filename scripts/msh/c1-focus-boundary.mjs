// The actual app, with room requests held at the network boundary. The
// returning/offline case uses the real service worker on a loopback alias.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { loadChromium, chromeExecutable } from './playwright.mjs';
import { ownPort } from './own-port.mjs';

const base = process.argv[2] || 'http://127.0.0.1:57652';
assert.equal(new URL(base).hostname, '127.0.0.1');
const baseline = process.argv[3];
if (baseline) assert.equal(new URL(baseline).hostname, '127.0.0.1');
const out = new URL('../../.msh-c1/', import.meta.url);
await mkdir(out, { recursive: true });
const browser = await (await loadChromium()).launch({ executablePath: chromeExecutable(),
  args: ['--enable-unsafe-swiftshader'] });
const records = [];
const isRoomCode = url => ['/app.js', '/vendor-three-0.160.0.js'].includes(new URL(url).pathname);
const sessionKey = 'nonarkara.focus-session.v1';
const phone = { width: 390, height: 844 };
const session = (p) => p.evaluate(key => JSON.parse(localStorage.getItem(key)), sessionKey);
async function stamp(url) {
  const [manifest, app] = await Promise.all(['/version.json', '/app.js'].map(path =>
    fetch(url + path, { signal: AbortSignal.timeout(5000) })));
  assert(manifest.ok && app.ok);
  return { ...await manifest.json(), appSha256: createHash('sha256').update(await app.text()).digest('hex') };
}
const ready = p => p.waitForFunction(() => document.body.dataset.appReady === '1');
const running = p => p.waitForFunction(() => document.getElementById('pomo-toggle').textContent === 'PAUSE');
const at = '2026-12-13T14:00:00+07:00';
let offlineServer, offlineBrowser;
try {
  for (const [url, name] of [[baseline, 'before'], [base, 'after']]) {
    if (!url) continue;
    const build = await stamp(url);
    const ctx = await browser.newContext({ viewport: phone, serviceWorkers: 'block',
      timezoneId: 'Asia/Bangkok', reducedMotion: 'reduce' });
    const errors = [];
    const handlers = [];
    await ctx.addInitScript(() => {
      localStorage.setItem('nonarkara.theme', 'light');
      const add = EventTarget.prototype.addEventListener;
      window.__c1FocusBindings = {};
      EventTarget.prototype.addEventListener = function (type, fn, options) {
        if (type === 'click' && ['hud-focus', 'room-hud-focus', 'pomo-toggle'].includes(this.id)) {
          const map = window.__c1FocusBindings;
          map[this.id] = (map[this.id] || 0) + 1;
        }
        return add.call(this, type, fn, options);
      };
    });
    let held = false;
    let pending = [];
    await ctx.route('**/*', async r => {
      if (!r.request().url().startsWith(url + '/')) return r.abort();
      if (!held || !isRoomCode(r.request().url())) return r.continue();
      await new Promise(resolve => pending.push(resolve));
      return r.continue().catch(() => {});
    });
    try {
      const p = await ctx.newPage();
      p.on('pageerror', e => errors.push(e.message));
      await p.clock.install({ time: new Date(at) });
      // Start in the actual room, not from a seeded localStorage payload.
      await p.goto(url + '/?host&view=room', { waitUntil: 'domcontentloaded' });
      await ready(p);
      await p.waitForFunction(() => document.body.dataset.view === 'room' && window.__renderer.info.render.frame > 0);
      await p.locator('#room-hud-focus').click();
      await p.locator('#pomo-toggle').click();
      await running(p);
      const started = await session(p);
      assert(Number.isFinite(started.deadline));
      await p.clock.fastForward(5 * 60_000);

      held = true;
      await p.goto(url + '/?host&view=plan', { waitUntil: 'commit' });
      await p.waitForFunction(() => document.body?.dataset.view === 'plan'
        && document.body.dataset.mode === 'host' && document.getElementById('hud-focus')?.getClientRects().length);
      assert(pending.length > 0, 'the test did not actually hold back any room requests');
      await p.locator('#hud-focus').click();
      if (name === 'before') {
        assert(!await p.locator('#pomodoro').isVisible(), 'baseline should fail the held-room Focus gate');
        await p.screenshot({ path: new URL('desk-before-while-room-held.png', out).pathname, timeout: 5000 });
        records.push({ name, build, roomRequestsHeld: pending.length, opened: false });
        continue;
      }
      await running(p);
      await p.waitForFunction(() => /^19:5\d$|^20:00$/.test(document.getElementById('pomo-time').textContent));
      const readout = await p.locator('#pomo-time').textContent();
      assert.equal((await session(p)).deadline, started.deadline, 'desk restored the room-started deadline');
      const beforeRelease = await p.evaluate(() => ({ renderer: !!window.__renderer,
        version: window.NON_VERSION ?? null, appReady: document.body.dataset.appReady ?? null,
        finishedRoomResources: performance.getEntriesByType('resource')
          .filter(r => ['/app.js', '/vendor-three-0.160.0.js'].includes(new URL(r.name).pathname)).length }));
      assert.deepEqual(beforeRelease, { renderer: false, version: null, appReady: null, finishedRoomResources: 0 });
      // Screenshots cannot wait on the intentionally held page load.
      await p.screenshot({ path: new URL('focus-while-room-held.png', out).pathname, timeout: 5000 });
      await p.locator('#pomo-toggle').click();
      await p.waitForFunction(() => document.getElementById('pomo-toggle').textContent === 'START');
      const paused = await session(p);
      assert.equal(paused.deadline, null);
      assert.equal(paused.rev, started.rev + 1);
      held = false;
      const heldCount = pending.length;
      pending.splice(0).forEach(resolve => resolve());
      await ready(p);
      handlers.push(await p.evaluate(() => window.__c1FocusBindings));
      assert.deepEqual(handlers[0], { 'hud-focus': 1, 'room-hud-focus': 1, 'pomo-toggle': 1 });
      assert.deepEqual(await session(p), paused, 'room boot must not replace shared session');
      await p.keyboard.press('Escape');
      await p.locator('#plan-room').click();
      await p.waitForFunction(() => document.body.dataset.view === 'room' && window.__renderer.info.render.frame > 0);
      await p.locator('#room-hud-focus').click();
      await p.locator('#pomo-toggle').click();
      await running(p);
      assert.equal((await session(p)).rev, paused.rev + 1);
      assert.deepEqual(errors, []);
      records.push({ name, build, roomRequestsHeld: heldCount, opened: true, roomStartedReadout: readout,
        singleBinding: handlers[0], beforeRelease, finalView: 'room', version: await p.evaluate(() => window.NON_VERSION) });
    } finally {
      held = false;
      pending.splice(0).forEach(resolve => resolve());
      await ctx.close();
    }
  }

  // localhost normally unregisters service workers by design. Map a test
  // hostname to this same private loopback server, not to an external host.
  offlineServer = await ownPort();
  const offlineBuild = await stamp(offlineServer.base);
  const swOrigin = `http://non-c1-preview.test:${offlineServer.port}`;
  offlineBrowser = await (await loadChromium()).launch({ executablePath: chromeExecutable(), args: [
    '--enable-unsafe-swiftshader', '--no-proxy-server', '--host-resolver-rules=MAP non-c1-preview.test 127.0.0.1',
    `--unsafely-treat-insecure-origin-as-secure=${swOrigin}`,
  ] });
  const ctx = await offlineBrowser.newContext({ viewport: phone, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Network.enable');
  await cdp.send('Network.setBlockedURLs', { urls: ['https://*'] });
  const route = swOrigin + '/?host&view=plan';
  await p.goto(route, { waitUntil: 'domcontentloaded' });
  await ready(p);
  await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 45000 });
  const modulesCached = await p.evaluate(async () => ({
    ui: !!await caches.match('/focus-ui.js'), clock: !!await caches.match('/focus-session.js'),
  }));
  assert.deepEqual(modulesCached, { ui: true, clock: true });
  await p.locator('#hud-focus').click();
  await p.locator('#pomo-toggle').click();
  await running(p);
  const deadline = (await session(p)).deadline;
  await ctx.setOffline(true);
  await p.goto(route, { waitUntil: 'domcontentloaded' });
  await p.locator('#hud-focus').click();
  await running(p);
  assert.equal((await session(p)).deadline, deadline, 'controlled offline revisit keeps session');
  records.push({ name: 'controlled-return-offline', build: offlineBuild, modulesCached,
    route: '/?host&view=plan', correctDeadline: true });
  await writeFile(new URL('focus-boundary.json', out), JSON.stringify(records, null, 2));
  console.log(JSON.stringify(records, null, 2));
} finally {
  await offlineBrowser?.close();
  offlineServer?.stop();
  await browser.close();
}
