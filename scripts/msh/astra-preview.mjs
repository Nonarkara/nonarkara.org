// Launch with NON_OS_PREVIEW=1 on the loopback measurement server.
// node scripts/msh/astra-preview.mjs http://127.0.0.1:8766
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { chromeExecutable, loadChromium } from './playwright.mjs';

const base = new URL(process.argv[2] || 'http://127.0.0.1:8766');
assert(['127.0.0.1', 'localhost'].includes(base.hostname), 'preview is loopback only');
const dir = new URL('../../.msh-astra-preview/', import.meta.url);
await mkdir(dir, { recursive: true });
const path = (name) => new URL(name + '.png', dir).pathname;
const inputFiles = new Map(['index.html', 'app.js', 'styles.css', 'desk.js', 'common.js', 'render-quality.js', 'boot.js']
  .map(file => ['/' + file, execFileSync('git', ['show', '81bb661:' + file], { maxBuffer: 4_000_000 })]));
const chromium = await loadChromium();
const browser = await chromium.launch({ executablePath: chromeExecutable(), args: ['--enable-unsafe-swiftshader'] });
try {
  async function pageFor(width, height, old = false) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2,
      serviceWorkers: 'block', reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem('nonarkara.theme', 'dark'));
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== base.origin) return route.abort();
      if (old && url.pathname === '/version.json') return route.fulfill({ json: { version: '4.67', build: 'dev' } });
      if (old && route.request().isNavigationRequest()) return route.fulfill({ contentType: 'text/html', body: inputFiles.get('/index.html') });
      if (old && inputFiles.has(url.pathname)) return route.fulfill({
        contentType: url.pathname.endsWith('.css') ? 'text/css' : 'text/javascript', body: inputFiles.get(url.pathname),
      });
      return route.continue();
    });
    return { page, errors };
  }

  if (!process.argv.includes('--room-only') && !process.argv.includes('--ioc-only')) for (const [width, height] of [[390, 844], [1024, 768], [1440, 900]]) {
    const { page, errors } = await pageFor(width, height);
    await page.goto(new URL('/?host&view=plan', base).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.body.dataset.appReady === '1' && document.body.dataset.mode === 'host');
    await page.locator('#os-update-rows').getByText(/PM2.5/).waitFor({ timeout: 12000 });
    const measure = () => page.evaluate(() => {
      const box = (sel) => document.querySelector(sel).getBoundingClientRect();
      return { view: document.body.dataset.view, focus: box('#hud-focus').top, signal: box('#os-update-rows a').bottom,
        width: document.documentElement.scrollWidth, frame: window.__renderer?.info.render.frame };
    });
    const first = await measure();
    assert(first.focus < first.signal && first.signal <= height && first.width <= width, JSON.stringify(first));
    await page.screenshot({ path: path('non-os-' + width), scale: 'css' });
    assert.equal((await measure()).frame, first.frame, 'desk has no ongoing room draws');
    if (width === 390) {
      await page.getByRole('button', { name: 'Start Pomodoro focus session' }).click();
      await page.locator('#pomo-toggle').waitFor({ state: 'visible' });
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => !!window.__renderer && !!window.setView);
      for (let i = 0; i < 2; i++) {
        await page.evaluate(() => window.setView('room'));
        await page.waitForFunction(() => document.body.dataset.view === 'room' && window.__renderer.info.render.frame > 0);
        const pose = await page.evaluate(() => {
          window.__walk.keys.add('w');
          window.setView('plan');
          return window.__camera.position.toArray();
        });
        const parked = (await measure()).frame;
        await page.waitForTimeout(220);
        assert.equal((await measure()).frame, parked);
        assert.deepEqual(await page.evaluate(() => window.__camera.position.toArray()), pose);
        assert(await page.evaluate(() => window.__walk.keys.size === 0));
      }
    }
    assert.deepEqual(errors, []);
    console.log('desk', width, first);
    await page.close();
  }

  // The IOC wall owns a live signal. Parking the room must not freeze it.
  // The old build is the control: the probe has to see motion there.
  if (!process.argv.includes('--room-only')) for (const old of [true, false]) {
    const { page, errors } = await pageFor(1024, 768, old);
    await page.goto(new URL('/?guest&view=ioc', base).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!window.__renderer && !!window.setView);
    const signal = async () => page.evaluate(async () => {
      const cvs = document.getElementById('crt-fx');
      const sum = () => {
        if (!cvs.width || !cvs.height) return null;
        const d = cvs.getContext('2d').getImageData(0, 0, cvs.width, cvs.height).data;
        let hash = 0;
        for (let i = 3; i < d.length; i += 4) hash = (Math.imul(hash, 31) + d[i]) | 0;
        return hash;
      };
      const frame = () => window.__renderer.info.render.frame;
      const [before, drawn] = [sum(), frame()];
      await new Promise(r => setTimeout(r, 900));
      return { moved: sum() !== before, room: frame() - drawn };
    });
    await page.waitForTimeout(800);
    const ioc = await signal();
    console.log('ioc', old ? 'v4.67' : 'current', ioc);
    assert(ioc.moved, 'the IOC signal is frozen');
    if (!old) {
      assert.equal(ioc.room, 0, 'the IOC does not draw the hidden room');
      await page.evaluate(() => { window.setView('room'); window.setView('ioc'); });
      await page.waitForTimeout(300);
      assert((await signal()).moved, 'the signal resumes after a visit to the room');
      await page.evaluate(() => window.setView('plan'));
      await page.waitForTimeout(100);
      assert.equal((await signal()).moved, false, 'the signal stops when the wall is closed');
    }
    assert.deepEqual(errors, []);
    await page.close();
  }

  if (!process.argv.includes('--desk-only') && !process.argv.includes('--ioc-only')) for (const old of [true, false]) {
    const { page, errors } = await pageFor(1440, 900, old);
    await page.addInitScript(() => {
      let seed = 314159;
      Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
    });
    await page.goto(new URL('/?guest&view=room' + (old ? '' : '&quality=detail'), base).href,
      { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.body.classList.contains('scene-live')
      && window.__drive?.group?.shell?.userData?.heroExterior);
    await page.evaluate(() => window.__sunStudy.setTime(12 * 60));
    await page.waitForTimeout(3600);
    // Restore the opt-in ceiling just before the still capture. That still
    // compares pixel policy, not sustained FPS on whatever CI is rendering.
    const shot = async (name) => {
      const size = await page.evaluate(() => {
        const q = window.__renderQuality;
        q.resetSamples?.();
        q.apply(q.maxPixelRatio);
        const c = window.__renderer.domElement;
        return [c.width, c.height];
      });
      assert.deepEqual(size, old ? [2160, 1350] : [2880, 1800]);
      await page.screenshot({ path: path(name + (old ? '-before' : '-after')) });
      console.log(name, old ? 'before' : 'after', size);
    };
    await shot('pavilion');
    await page.evaluate(() => window.__enterTruck());
    await page.keyboard.press('c');
    await page.waitForFunction(() => window.__drive.mode === 'chase' && window.__camera.position.y > 2.5);
    await shot('savoye');
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
