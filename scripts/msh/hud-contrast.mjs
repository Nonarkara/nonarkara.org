#!/usr/bin/env node
/**
 * Can the words over the room be read, at noon, at sunset and at night?
 *
 *   node scripts/msh/hud-contrast.mjs      the room, the truck, the sky, the ground
 *
 * The room behind the HUD changes colour all day, so a contrast checked in a
 * stylesheet proves nothing. This hides each label's ink, samples the pixels
 * that were really behind it, and compares them with the ink as composited
 * (its own alpha times every ancestor's opacity). Fails under 4.5:1.
 */
import { inflateSync } from 'node:zlib';
import { ownPort } from './own-port.mjs';
import { chromeExecutable, loadChromium } from './playwright.mjs';

function decode(png) {               // 8-bit RGB(A), non-interlaced: what Chrome writes
  let p = 8, w, h, ch; const idat = [];
  while (p < png.length) {
    const n = png.readUInt32BE(p), t = png.toString('latin1', p + 4, p + 8), d = png.subarray(p + 8, p + 8 + n);
    if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ch = d[9] === 6 ? 4 : 3; }
    if (t === 'IDAT') idat.push(d);
    p += n + 12;
  }
  const raw = inflateSync(Buffer.concat(idat)), s = w * ch, out = Buffer.alloc(s * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (s + 1)];
    for (let x = 0; x < s; x++) {
      const a = x >= ch ? out[y * s + x - ch] : 0, b = y ? out[(y - 1) * s + x] : 0;
      const c = x >= ch && y ? out[(y - 1) * s + x - ch] : 0;
      const e = a + b - c, pa = Math.abs(e - a), pb = Math.abs(e - b), pc = Math.abs(e - c);
      const pred = [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][f];
      out[y * s + x] = raw[y * (s + 1) + 1 + x] + pred;
    }
  }
  return { w, h, at: (x, y) => [0, 1, 2].map(i => out[y * s + x * ch + i]) };
}
const lum = (c) => { const [r, g, b] = c.map(v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

// A font server that stalls must not hang the camera; 4.5 s was its chance.
process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY = '1';
const site = await ownPort();
const browser = await (await loadChromium()).launch({ executablePath: chromeExecutable(),
  args: ['--use-angle=metal', '--ignore-gpu-blocklist'] });
const bad = [];
async function measure(width, height, theme, mode = 'room') {
  const page = await browser.newPage({ viewport: { width, height }, isMobile: width < 500, hasTouch: width < 500,
    serviceWorkers: 'block', reducedMotion: 'reduce' });
  await page.addInitScript((t) => localStorage.setItem('nonarkara.theme', t), theme);
  await page.goto(`${site.base}/?guest&view=room`, { waitUntil: 'commit' });
  await page.waitForFunction(() => document.body?.classList.contains('scene-live') && window.__sunStudy, null, { timeout: 40000 });
  await page.waitForTimeout(4500);
  if (mode === 'truck') await page.evaluate(() => window.__enterTruck());
  if (mode === 'sky') await page.keyboard.press('u');
  if (mode === 'ground') await page.keyboard.press('j');
  if (mode !== 'room') {
    await page.waitForFunction((m) => m === 'truck' ? document.body.classList.contains('driving') : document.body.dataset[m] === 'on', mode, { timeout: 15000 });
    await page.waitForTimeout(6000);
  }
  for (const [hour, minutes] of [['noon', 720], ['sunset', 1040], ['dusk', 1065], ['night', 1260]]) {
    await page.evaluate((m) => window.__sunStudy.setTime(m), minutes);
    await page.waitForTimeout(900);
    const labels = await page.evaluate(() => {
      const out = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) {
        const n = walk.currentNode, el = n.parentElement;
        // A bare "·" between two words carries nothing to read.
        if (!/[\p{L}\p{N}]/u.test(n.data) || el.closest('script,style,noscript')) continue;
        const range = document.createRange(); range.selectNodeContents(n);
        const r = range.getBoundingClientRect();
        if (r.width < 3 || r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) {
          if (r.width > 3 && r.left < innerWidth && r.right > innerWidth + 1 && r.top > 0 && r.bottom < innerHeight
            && el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) out.push({ text: n.data.trim(), spill: Math.round(r.right - innerWidth) });
          continue;
        }
        if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
        const hit = document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        const own = getComputedStyle(el).pointerEvents === 'none' || hit[0] === el || el.contains(hit[0]) || hit[0]?.contains(el);
        if (!own) continue;
        let alpha = 1; for (let e = el; e; e = e.parentElement) alpha *= +getComputedStyle(e).opacity;
        if (alpha < 0.03) continue;
        const c = getComputedStyle(el).color.match(/[\d.]+/g).map(Number);
        out.push({ text: n.data.trim().slice(0, 32), sel: el.id ? '#' + el.id : el.tagName.toLowerCase() + '.' + [...el.classList].join('.') + ' < #' + (el.closest('[id]')?.id || ''),
          ink: c.slice(0, 3), a: alpha * (c[3] ?? 1), box: [r.left, r.top, r.right, r.bottom] });
      }
      return out;
    });
    // A plate can make any label pass by hiding the room behind it.
    for (const cover of await page.evaluate(() => [...document.querySelectorAll('body *')].flatMap((el) => {
      if (el.matches('canvas') || el.querySelector('canvas')) return [];
      const bg = getComputedStyle(el).backgroundColor.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0];
      if ((bg[3] ?? 1) < 0.3 || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return [];
      let alpha = 1; for (let e = el; e; e = e.parentElement) alpha *= +getComputedStyle(e).opacity;
      if (alpha < 0.03) return [];
      const r = el.getBoundingClientRect(), share = r.width * r.height / (innerWidth * innerHeight);
      const empty = r.width > 100 && r.height > 12 && !el.innerText?.trim() && !el.querySelector('img,svg');
      return share > 0.25 || empty ? [`#${el.id}.${el.className} ${empty ? 'is an empty plate' : `covers ${Math.round(share * 100)}% of the view`}`] : [];
    }))) bad.push(`${width} ${theme} ${mode} ${hour} ${cover}`);
    const hide = await page.addStyleTag({ content: '*{-webkit-text-fill-color:transparent!important;transition:none!important}' });
    const shot = decode(await page.screenshot({ scale: 'css' }));
    await hide.evaluate((n) => n.remove());
    for (const l of labels) {
      if (l.spill) { bad.push(`${width} ${theme} ${mode} ${hour} "${l.text}" runs ${l.spill}px off the screen`); continue; }
      const [x0, y0, x1, y1] = l.box; const rs = [];
      for (let i = 1; i < 8; i++) for (const j of [0.25, 0.5, 0.75]) {
        const bg = shot.at(Math.min(shot.w - 1, Math.round(x0 + (x1 - x0) * i / 8)), Math.min(shot.h - 1, Math.round(y0 + (y1 - y0) * j)));
        rs.push(ratio(l.ink.map((v, k) => v * l.a + bg[k] * (1 - l.a)), bg));
      }
      rs.sort((a, b) => a - b);
      const mid = rs[rs.length >> 1];
      if (mid < 4.5) bad.push(`${width} ${theme} ${mode} ${hour} ${mid.toFixed(2)} "${l.text}" ${l.sel}`);
    }
    console.log(width, theme, mode, hour, labels.length, 'labels');
  }
  await page.close();
}
const PHONE = [390, 844], DESK = [1440, 900];
try {
  await Promise.all([measure(...PHONE, 'dark'), measure(...PHONE, 'light'), measure(...DESK, 'dark'), measure(...DESK, 'dark', 'truck')]);
  await Promise.all([measure(...PHONE, 'light', 'truck'), measure(...PHONE, 'light', 'sky'), measure(...DESK, 'dark', 'sky'), measure(...DESK, 'dark', 'ground'), measure(...PHONE, 'light', 'ground')]);
} finally { await browser.close(); site.stop(); }
console.log(bad.join('\n'));
console.log(bad.length ? `FAIL — ${bad.length} labels below 4.5:1 or off the screen` : 'PASS — every label over the room reads at 4.5:1');
process.exit(bad.length ? 1 : 0);
