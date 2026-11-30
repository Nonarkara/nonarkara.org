// Open the real estate at three widths and exercise the authored wheel rig.
// node scripts/msh/truck-motion.mjs [https://nonarkara.org]
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromeExecutable, loadChromium } from './playwright.mjs';
import { ownPort } from './own-port.mjs';

const site = process.argv[2] ? null : await ownPort();
const base = process.argv[2] || site.base;
const output = new URL('../../.msh-truck-motion/', import.meta.url);
await mkdir(output, { recursive: true });
let browser;
try {
  const chromium = await loadChromium();
  browser = await chromium.launch({ executablePath: chromeExecutable(), args: ['--enable-unsafe-swiftshader'] });
  for (const [width, height] of [[390, 844], [1024, 768], [1440, 900]]) {
    const page = await browser.newPage({ viewport: { width, height }, serviceWorkers: 'block' });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(new URL('/?guest&view=room', base).href,
      { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForFunction(() => window.__drive?.group?.shell?.userData?.heroExterior
      && document.body.dataset.view === 'room', null, { timeout: 45000 });
    await page.waitForTimeout(1300); // capture the rendered estate, not its entrance fade
    await page.evaluate(() => {
      window.__sunStudy?.setTime(12 * 60);
      window.__enterTruck();
    });
    await page.keyboard.press('c');
    await page.waitForFunction(() => {
      const d = window.__drive, p = window.__camera.position;
      return d.mode === 'chase' && Math.hypot(p.x - d.pos.x, p.z - d.pos.z) >= 3.08
        && d._clearChaseLine(p.x, p.y, p.z);
    });
    assert(await page.evaluate(() => {
      const d = window.__drive;
      return !d._clearChaseLine(d.pos.x + 7.6 * Math.sin(d.yaw), 3.3, d.pos.z + 7.6 * Math.cos(d.yaw));
    }), 'the Savoye fixture did not obstruct the nominal chase position');
    if (width === 1024) {
      await page.screenshot({ path: new URL('savoye-chase.png', output).pathname, timeout: 45000 });
    }
    await page.keyboard.press('c');
    await page.evaluate(() => {
      // Use the open lawn for a repeatable turn across all viewport widths.
      const d = window.__drive;
      Object.assign(d.pos, { x: -23, z: -32 });
      d.yaw = 0;
      d._chaseAngle = 0;
    });
    await page.keyboard.press('c');
    await page.waitForFunction(() => window.__drive.mode === 'chase'
      && window.__camera.position.y > 2.5);
    await page.keyboard.down('w');
    await page.keyboard.down('d');
    await page.waitForFunction(() => {
      const d = window.__drive;
      const model = d.group.shell.userData.heroExterior;
      return d.pos.z < -33 && d.wheelRotation < -0.8
        && model.getObjectByName('wheel-steer-front-right').rotation.y < -0.15;
    });
    const result = await page.evaluate(() => {
      const d = window.__drive, cam = window.__camera;
      const model = d.group.shell.userData.heroExterior;
      return {
        front: model.getObjectByName('wheel-steer-front-right').rotation.y,
        rear: model.getObjectByName('wheel-steer-rear-right').rotation.y,
        roll: model.getObjectByName('wheel-roll-front-right').rotation.x,
        bodyRoll: d.wheelRotation,
        clear: d._clearChaseLine(cam.position.x, cam.position.y, cam.position.z),
        fits: document.documentElement.scrollWidth <= innerWidth,
      };
    });
    await page.keyboard.up('w');
    await page.keyboard.up('d');
    assert(result.front < -0.15 && result.rear === 0);
    assert.equal(result.roll, result.bodyRoll);
    assert(result.clear && result.fits);
    await page.screenshot({ path: new URL(`chase-${width}.png`, output).pathname, timeout: 45000 });
    await page.keyboard.press('c');
    await page.keyboard.press('v');
    await page.waitForFunction(() => window.__drive.mode === 'seat' && window.__drive.cv
      && window.__drive.group.cabin.group.visible && !window.__drive.group.shell.visible);
    await page.evaluate(() => window.__drive.setChaseOcclusion(() => true));
    await page.keyboard.press('c');
    await page.waitForFunction(() => window.__drive.mode === 'seat'
      && document.body.classList.contains('seat-view') && window.__drive.group.cabin.group.visible
      && !window.__drive.group.shell.visible
      && document.querySelector('#view-chip .hud-chip-label')?.textContent === 'SEAT'
      && document.querySelector('#discover-toast')?.textContent.includes('CHASE BLOCKED'));
    assert.deepEqual(errors, []);
    console.log(`${width}×${height}: front steer ${result.front.toFixed(2)}, rear stays straight, rolling rig, clear chase, seat and CV intact`);
    await page.close();
  }
} finally {
  await browser?.close();
  site?.stop();
}
