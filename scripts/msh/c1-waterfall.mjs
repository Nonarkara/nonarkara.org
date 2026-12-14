// Loopback cold/returning receipt. Run before and after against pinned
// snapshots: node scripts/msh/c1-waterfall.mjs http://127.0.0.1:PORT before
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { loadChromium, chromeExecutable } from './playwright.mjs';

const origin = new URL(process.argv[2]);
const label = process.argv[3];
assert(['127.0.0.1', 'localhost'].includes(origin.hostname));
assert(['before', 'after'].includes(label));
const out = new URL('../../.msh-c1/', import.meta.url);
await mkdir(out, { recursive: true });
const browser = await (await loadChromium()).launch({
  executablePath: chromeExecutable(),
  args: ['--enable-unsafe-swiftshader'],
});
const report = { origin: origin.origin, label, browser: browser.version(), host: process.platform, arch: process.arch,
  width: 390, height: 844, serviceWorker: 'blocked for matched waterfall', protocol: 'local HTTP without compression',
  samples: [] };
const paths = {
  desk: '/?host&view=plan',
  guest: '/?guest&view=room',
  ioc: '/?guest&view=ioc',
  returning: '/?host&view=plan',
};

try {
  for (let run = 0; run < 5; run++) {
    for (const [route, pathname] of Object.entries(paths)) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 },
        reducedMotion: 'reduce', serviceWorkers: 'block' });
      try {
        const page = await ctx.newPage();
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        await page.addInitScript(() => {
          const native = HTMLCanvasElement.prototype.getContext;
          window.__c1GL = [];
          HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
            const result = native.call(this, kind, ...args);
            if (['webgl', 'webgl2', 'experimental-webgl'].includes(kind)) {
              window.__c1GL.push({ kind, ok: !!result, at: performance.now() });
            }
            return result;
          };
          localStorage.setItem('nonarkara.theme', 'dark');
        });
        const cdp = await ctx.newCDPSession(page);
        // Selective request blocks suppress only out-of-scope public feeds
        // in this receipt, keeping local HTTP cache behaviour intact.
        await cdp.send('Network.enable');
        await cdp.send('Network.setBlockedURLs', { urls: ['https://*'] });
        await cdp.send('Performance.enable');
        const getScripts = async () => (await cdp.send('Performance.getMetrics')).metrics
          .find(m => m.name === 'ScriptDuration')?.value || 0;
        const url = new URL(pathname, origin).href;
        if (route === 'returning') {
          await page.goto(url, { waitUntil: 'domcontentloaded' });
          await page.waitForFunction(() => document.body.dataset.appReady === '1');
        }
        const before = await getScripts();
        await page.goto(url, { waitUntil: 'commit' });
        // Probe the actual first action while the module graph is still
        // loading; DOMContentLoaded waits for all static modules.
        let firstActionMs;
        if (route === 'desk' || route === 'returning') {
          await page.waitForFunction(() => {
            const button = document.getElementById('hud-focus');
            if (document.body?.dataset.view !== 'plan' || document.body.dataset.mode !== 'host' || !button) return false;
            if (!document.getElementById('pomodoro')?.classList.contains('in')) button.click();
            if (!document.getElementById('pomodoro')?.classList.contains('in')) return false;
            window.__c1Action ??= performance.now();
            return true;
          });
          await page.locator('#pomo-toggle').click();
          await page.waitForFunction(() => document.getElementById('pomo-toggle').textContent === 'PAUSE');
        } else if (route === 'guest') {
          await page.waitForFunction(() => document.body.dataset.mode === 'guest'
            && document.body.dataset.view === 'room' && document.body.classList.contains('scene-live')
            && document.body.dataset.appReady === '1');
          const previous = await page.evaluate(() => window.__camera.position.toArray());
          await page.keyboard.down('w');
          await page.waitForFunction(start => window.__camera.position.distanceToSquared(
            { x: start[0], y: start[1], z: start[2] }) > .01, previous);
          await page.keyboard.up('w');
          await page.evaluate(() => { window.__c1Action = performance.now(); });
        } else {
          await page.waitForFunction(() => document.body.dataset.view === 'ioc'
            && document.body.dataset.appReady === '1' && document.getElementById('crt-fx')?.width > 300);
          await page.evaluate(() => { window.__c1Action = performance.now(); });
        }
        firstActionMs = Math.round(await page.evaluate(() => window.__c1Action));
        await page.waitForFunction(() => document.body.dataset.appReady === '1');
        const sample = await page.evaluate(() => {
          const scripts = performance.getEntriesByType('resource')
            .filter(r => r.name.startsWith(location.origin + '/') && new URL(r.name).pathname.endsWith('.js'))
            .map(r => ({ file: new URL(r.name).pathname, transfer: r.transferSize,
              decoded: r.decodedBodySize, endMs: Math.round(r.responseEnd) }));
          return { view: document.body.dataset.view, mode: document.body.dataset.mode,
            version: window.NON_VERSION, build: window.NON_BUILD, gl: window.__c1GL, scripts };
        });
        assert.deepEqual(errors, []);
        // Chrome may reset ScriptDuration when reusing the page. A warm
        // navigation delta can therefore be negative even with real JS work.
        const scriptMs = route === 'returning' ? null : Math.round(Math.max(0, await getScripts() - before) * 1000);
        report.samples.push({ run: run + 1, route, firstActionMs, scriptMs, ...sample });
        assert.equal(sample.view, route === 'guest' ? 'room' : route === 'ioc' ? 'ioc' : 'plan');
        const bytes = k => sample.scripts.reduce((sum, r) => sum + r[k], 0);
        console.log(label, run + 1, route, 'action', firstActionMs, 'ms; scripts', bytes('transfer'), '/', bytes('decoded'), 'bytes; GL calls', sample.gl.length);
      } finally {
        await ctx.close();
      }
    }
  }
  await writeFile(new URL(`waterfall-${label}.json`, out), JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}
