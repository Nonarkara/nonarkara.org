// A tablet and a phone, driven by thumbs. Real page, real touches.
import assert from 'node:assert/strict';
import { ownPort } from './scripts/msh/own-port.mjs';
import { chromeExecutable, loadChromium } from './scripts/msh/playwright.mjs';

const site = await ownPort();
const browser = await (await loadChromium()).launch({ executablePath: chromeExecutable(),
  args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const open = async (width, height) => {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true,
    timezoneId: 'Asia/Bangkok', serviceWorkers: 'block' });
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  await page.route('**/*', (r) => new URL(r.request().url()).origin === site.base ? r.continue() : r.abort());
  await page.goto(`${site.base}/?guest&view=room`, { waitUntil: 'commit' });
  await page.waitForFunction(() => document.body?.classList.contains('scene-live') && window.__sunStudy && window.__look, null, { timeout: 60000 });
  await page.evaluate(() => { window.__renderer.setPixelRatio(0.4); window.__sunStudy.setTime(21 * 60); });
  page.tilt = (e) => page.evaluate((v) => {
    const o = new DeviceOrientationEvent('deviceorientation', { alpha: v.alpha, beta: v.beta, gamma: v.gamma || 0 });
    Object.defineProperty(o, 'webkitCompassHeading', { value: v.heading });
    window.dispatchEvent(o);
  }, e);
  page.eye = () => page.evaluate(() => { const c = window.__camera; return { x: c.position.x, y: c.position.y, z: c.position.z, yaw: c.rotation.y, pitch: c.rotation.x, roll: c.rotation.z, fov: c.fov }; });
  const cdp = await page.context().newCDPSession(page);
  page.touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
  page.stick = async (sel) => { const b = await page.locator(`${sel} .walk-stick-base`).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  return page;
};
const WALK = '.walk-stick:not(.look)', LOOK = '.walk-stick.look';

try {
  // Every size has both sticks, clear of everything else that can be pressed.
  const layout = async ([w, h]) => {
    const page = await open(w, h);
    await page.waitForTimeout(500);
    const bad = await page.evaluate(() => {
      const box = (e) => e.getBoundingClientRect();
      const shown = [...document.querySelectorAll('button, a, .walk-stick')].filter((e) => e.checkVisibility() && box(e).width && !e.closest('.modal, .drawer, .sky-hud, #plan, #ioc, .walk-stick .walk-stick'));
      const sticks = shown.filter((e) => e.matches('.walk-stick'));
      const out = sticks.length === 2 ? [] : [`${sticks.length} sticks`];
      for (const s of sticks) for (const o of shown) {
        if (s === o || getComputedStyle(o).pointerEvents === 'none') continue;
        const a = box(s), b = box(o);
        if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) out.push(`${s.className} on ${o.id || o.className}`);
      }
      for (const s of sticks) { const a = box(s); if (a.left < 0 || a.right > innerWidth || a.bottom > innerHeight) out.push('off screen'); }
      return out;
    });
    assert.deepEqual(bad, [], `${w}x${h}`);
    await page.close();
  };

  const drive = async () => {
    const page = await open(1180, 820);
    // In the room the tilt does nothing at all.
    const still = await page.eye();
    for (const beta of [20, 60, 110, 160]) await page.tilt({ alpha: 40, beta, gamma: 30, heading: 200 });
    await page.waitForTimeout(500);
    let now = await page.eye();
    assert(Math.abs(now.yaw - still.yaw) < 1e-6 && Math.abs(now.pitch - still.pitch) < 1e-6 && now.roll === 0, 'tilting the tablet moved the room');

    // A finger dragged over the picture does not turn it either.
    await page.touch('touchStart', [[600, 300]]);
    for (let i = 1; i <= 6; i++) await page.touch('touchMove', [[600 - i * 40, 300 + i * 20]]);
    await page.touch('touchEnd', []);
    now = await page.eye();
    assert(Math.abs(now.yaw - still.yaw) < 1e-6, 'a drag turned the room: only the joystick may');

    // Two thumbs at once: walk and look together, and the lens keeps still.
    const [wx, wy] = await page.stick(WALK), [lx, ly] = await page.stick(LOOK);
    await page.touch('touchStart', [[wx, wy]]);
    await page.touch('touchStart', [[wx, wy], [lx, ly]]);
    await page.touch('touchMove', [[wx, wy - 40], [lx + 40, ly]]);
    await page.waitForFunction((y) => Math.abs(window.__look.yaw - y) > 0.3, still.yaw, { timeout: 15000 });
    await page.touch('touchEnd', []);
    now = await page.eye();
    assert(now.yaw < still.yaw, 'pushing right looks right');
    assert(Math.hypot(now.x - still.x, now.z - still.z) > 0.2, 'the walk stick walks while the other looks');
    assert.equal(now.fov, still.fov, 'two thumbs are not a pinch');
    await page.waitForTimeout(400);
    const rest = await page.eye();
    await page.waitForTimeout(300);
    assert(Math.abs((await page.eye()).yaw - rest.yaw) < 1e-6, 'let go, and it stops');

    // Look up with the stick: the sky arrives and offers the switch.
    await page.touch('touchStart', [[lx, ly]]);
    await page.touch('touchMove', [[lx, ly - 40]]);
    await page.waitForFunction(() => window.__look.pitch > 1.1, null, { timeout: 15000 });
    await page.touch('touchEnd', []);
    await page.waitForFunction(() => document.body.dataset.sky === 'on' && window.__skyGroup?.visible, null, { timeout: 15000 });
    await page.waitForTimeout(300);
    const up = await page.eye();
    await page.tilt({ alpha: 40, beta: 20, heading: 200 });
    await page.waitForTimeout(300);
    assert(Math.abs((await page.eye()).pitch - up.pitch) < 1e-6, 'the sky follows the tilt before it is switched on');

    // Refused: say so, stay on the joystick.
    await page.evaluate(() => { DeviceOrientationEvent.requestPermission = async () => 'denied'; });
    await page.locator('#sky-track').tap();
    await page.waitForFunction(() => document.getElementById('sky-note').dataset.i18n === 'sky_refused');
    assert.equal(await page.evaluate(() => window.__skyView.active), false);

    // Granted: the back of the tablet decides. Low first, then up to 40 degrees.
    await page.evaluate(() => {
      DeviceOrientationEvent.requestPermission = async () => 'granted';
      window.held = { alpha: 200, beta: 45, heading: 90 };
      window.beat = setInterval(() => {
        const o = new DeviceOrientationEvent('deviceorientation', { alpha: window.held.alpha, beta: window.held.beta, gamma: 0 });
        Object.defineProperty(o, 'webkitCompassHeading', { value: window.held.heading });
        window.dispatchEvent(o);
      }, 30);
    });
    await page.locator('#sky-track').tap();
    await page.waitForFunction(() => window.__skyView.active, null, { timeout: 5000 });
    await page.waitForTimeout(300);
    await page.evaluate(() => { window.held = { alpha: 200, beta: 130, heading: 270 }; });
    await page.waitForFunction(() => Math.abs(window.__camera.rotation.x - 40 * Math.PI / 180) < 0.01, null, { timeout: 15000 });
    now = await page.eye();
    assert(Math.abs(Math.atan2(Math.sin(now.yaw + Math.PI / 2), Math.cos(now.yaw + Math.PI / 2))) < 0.03, `it should face east, yaw is ${now.yaw}`);
    // The star drawn there is the star that is there.
    const named = await page.evaluate(async () => {
      const { altAz } = await import('./astronomy.js'), { decodeCatalog } = await import('./starcat.js');
      const C = decodeCatalog(), at = window.__skyGroup.children.find((o) => o.isPoints), i = at.userData.indices[0];
      const d = new Date();   // the real one: the dial says 21:00
      const h = altAz(C.RA[i], C.DEC[i], 13.7563, 100.5018, d), p = at.geometry.attributes.position.array;
      return { alt: h.alt, az: h.az, drawnAlt: Math.asin(p[1] / 400) * 180 / Math.PI, drawnAz: (Math.atan2(p[0], -p[2]) * 180 / Math.PI + 360) % 360 };
    });
    assert(Math.abs(named.alt - named.drawnAlt) < 0.5 && Math.abs(named.az - named.drawnAz) < 0.8, JSON.stringify(named));
    assert.equal(await page.locator('.walk-stick').evaluateAll((l) => l.filter((e) => e.checkVisibility()).length), 0, 'the sticks step aside');

    // Off: level, still in the sky, on the joystick, deaf to the tilt.
    await page.locator('#sky-track').tap();
    await page.waitForFunction(() => window.__skyView.lifted === 0 && window.__camera.rotation.z === 0, null, { timeout: 15000 });
    assert.equal(await page.evaluate(() => document.body.dataset.sky), 'on');
    await page.waitForFunction(() => !window.__look.aim, null, { timeout: 15000 });
    const off = await page.eye();
    await page.evaluate(() => { window.held.beta = 60; });
    await page.waitForTimeout(400);
    now = await page.eye();
    assert(Math.abs(now.pitch - off.pitch) < 1e-6 && Math.abs(now.y - still.y) < 0.1, 'switched off, it let go');

    // Leaving for the plan while it is on lets go too.
    await page.locator('#sky-track').tap();
    await page.waitForFunction(() => window.__skyView.active, null, { timeout: 5000 });
    await page.evaluate(() => window.setView('plan'));
    assert.equal(await page.evaluate(() => window.__skyView.active), false);
    assert.deepEqual(page.errors, []);
    await page.close();
  };

  // At the wheel, on every shape: the truck can be entered, driven and left.
  const wheel = async ([w, h]) => {
    const page = await open(w, h);
    await page.evaluate(() => { const k = window.__walk, at = window.__drive.pos; k.enabled = true; k.teleport(at.x + 3, at.z); });
    await page.waitForFunction(() => document.body.dataset.nearTruck === '1', null, { timeout: 10000 });
    await page.locator('#drive-chip').tap({ timeout: 5000 });
    await page.waitForFunction(() => document.body.classList.contains('driving'));
    const hidden = await page.evaluate(() => ['drive-chip', 'auto-chip', 'cv-chip'].concat('.walk-stick:not(.look) .walk-stick-base').filter((q) => {
      const e = document.getElementById(q) || document.querySelector(q), b = e.getBoundingClientRect();
      return !document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.closest(`#${e.id || 'none'}, .walk-stick-base`)?.isSameNode(e);
    }));
    assert.deepEqual(hidden, [], `covered at the wheel, ${w}x${h}`);
    await page.locator('#drive-chip').tap({ timeout: 5000 });
    assert.equal(await page.evaluate(() => document.body.classList.contains('driving')), false);
    await page.close();
  };

  await Promise.all([drive(), (async () => { for (const s of [[1180, 820], [390, 844], [844, 390]]) await wheel(s); })(), (async () => { for (const s of [[820, 1180], [1366, 1024], [390, 844], [844, 390], [320, 640]]) await layout(s); })()]);
  console.log('touch: sticks at six sizes · tilt cannot move the room · two thumbs · sky switch on, refused, off');
} finally { await browser.close(); site.stop(); }
