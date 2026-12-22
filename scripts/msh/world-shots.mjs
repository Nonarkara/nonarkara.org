#!/usr/bin/env node
/**
 * Fixed viewpoints of the 3D estate, with the cost of each frame.
 *
 *   node scripts/msh/world-shots.mjs <outdir> [--phone] [--only=name,name]
 *
 * Same places, same hours, every time, so two builds can be laid side by
 * side. The picture is for the eye; the draw calls and milliseconds are
 * printed because a prettier world that a phone cannot run is not better.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { ownPort } from './own-port.mjs';
import { chromeExecutable, loadChromium } from './playwright.mjs';

const out = process.argv[2];
if (!out || out.startsWith('--')) throw new Error('usage: world-shots.mjs <outdir>');
const phone = process.argv.includes('--phone');
const only = process.argv.find(a => a.startsWith('--only='))?.slice(7).split(',');
await mkdir(out, { recursive: true });

// [name, minutes after midnight, eye, target]
const VIEWS = [
  ['arrive-noon', 12 * 60, [20.5, 1.65, -10.2], [-3, 1.5, -1]],
  ['onyx-1500', 15 * 60, [3.5, 1.65, 5.6], [-2, 1.4, -1.2]],
  ['pool-1650', 16 * 60 + 50, [26, 1.65, 9.5], [0, 1.6, -2]],
  ['savoye-0900', 9 * 60, [-14, 1.65, 26], [-40, 4, 48]],
  ['farnsworth-1600', 16 * 60, [16, 1.65, -34], [0, 1.8, -52]],
  ['falling-1000', 10 * 60, [26, 1.65, -10], [48, 4, -28]],
  ['glass-1530', 15.5 * 60, [24, 1.65, 34], [40, 1.6, 48]],
  ['sunward-1720', 17 * 60 + 20, [24, 1.65, -10.5], [-10, 3, 10]],
  ['estate-1630', 16.5 * 60, [42, 24, 30], [0, 0, -4]],
  ['pool-night', 21 * 60, [26, 1.65, 9.5], [0, 1.6, -2]],
].filter(v => !only || only.includes(v[0]));

const site = await ownPort();
const chromium = await loadChromium();
const browser = await chromium.launch({ executablePath: chromeExecutable(),
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
let failed = false;
try {
  const page = await browser.newPage({
    viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone,
    serviceWorkers: 'block', reducedMotion: 'reduce' });
  // Our own files only: a slow font or tile must not decide what we measure.
  await page.route('**/*', r => new URL(r.request().url()).origin === site.base ? r.continue() : r.abort());
  page.on('pageerror', e => { failed = true; console.log('PAGE ERROR', e.message); });
  page.on('console', m => { if (/THREE|shader|GL_/i.test(m.text()) && m.type() !== 'log') { failed = true; console.log(m.text().slice(0, 900)); } });
  await page.goto(`${site.base}/?guest&view=room`, { waitUntil: 'commit' });
  await page.waitForFunction(() => document.body?.classList.contains('scene-live') && window.__sunStudy, null, { timeout: 40000 });
  await page.waitForTimeout(3500);
  for (const [name, minutes, eye, at] of VIEWS) {
    const cost = await page.evaluate(async ({ minutes, eye, at }) => {
      window.__sunStudy.setTime(minutes);
      const { __camera: c, __look: L, __walk: W, __renderer: R, __scene: S } = window;
      const put = () => {
        c.position.set(...eye); c.lookAt(...at);
        L.adopt?.(c.rotation.y, c.rotation.x);
      };
      put();
      const end = performance.now() + 700;
      while (performance.now() < end) { put(); await new Promise(requestAnimationFrame); }
      put(); c.updateMatrixWorld(true);
      const gl = R.getContext(), px = new Uint8Array(4);
      const t = [];
      for (let i = 0; i < 14; i++) {
        const a = performance.now();
        window.__water?.render(performance.now(), 1);
        R.render(S, c); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        t.push(performance.now() - a);
      }
      t.sort((a, b) => a - b);
      R.render(S, c);
      const png = R.domElement.toDataURL('image/png');
      return { png, ms: +t[7].toFixed(1), calls: R.info.render.calls, tris: R.info.render.triangles,
        ratio: R.getPixelRatio(), alt: +(window.__worldState?.sun?.alt ?? 0).toFixed(1) };
    }, { minutes, eye, at });
    await writeFile(`${out}/${name}.png`, Buffer.from(cost.png.split(',')[1], 'base64'));
    delete cost.png;
    console.log(name.padEnd(18), JSON.stringify(cost));
  }
  console.log(await page.evaluate(() => {
    const g = window.__renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info');
    return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown GPU';
  }));
} finally { await browser.close(); await site.stop(); }
process.exit(failed ? 1 : 0);
