// The desk, read as drawn: nothing under 11px, nothing under 4.5:1, nothing
// off the side, and the hour on the first screen of a wide desk.
//   node test-legible.mjs
import assert from 'node:assert/strict';
import { loadChromium, chromeExecutable } from './scripts/msh/playwright.mjs';
import { ownPort } from './scripts/msh/own-port.mjs';

const site = await ownPort();
const browser = await (await loadChromium()).launch({ executablePath: chromeExecutable() });
// A made-up fleet with the longest names the real one has, one of them down.
const hour = (h) => new Date(Date.now() - h * 3600e3).toISOString();
const doms = [...Array.from({ length: 19 }, (_, i) => `${['ascn-smart-cities-network', 'chonburi-control-tower', 'watch'][i % 3]}-${i}.pages.dev`),
  ...['down', ...Array.from({ length: 50 }, (_, i) => `station${i}`)].map((d) => `${d}.nonarkara.org`)];
const API = {
  status: { ts: hour(0), parked: [], pipeline: [], sites: Object.fromEntries(doms.map((d) => [d, { code: d.startsWith('down') ? 530 : 200, ms: 90 }])) },
  uptime: { uptime: Object.fromEntries(doms.map((d) => [d, { d1: 100, d7: 100, d30: 100 }])) },
  incidents: { incidents: [{ domain: 'down.nonarkara.org', downAt: hour(50), upAt: null, lastCode: 530 }] },
};
const feed = (ctx) => ctx.route(/api\.nonarkara\.org\/(status|uptime|incidents)/, (route) => route.fulfill({
  json: API[new URL(route.request().url()).pathname.slice(1)], headers: { 'access-control-allow-origin': '*' } }));
const read = () => {
  const rgba = (c) => { const n = c.match(/[\d.]+/g).map(Number); return [n[0], n[1], n[2], n[3] ?? 1]; };
  const over = (f, b, a) => f.map((v, i) => v * a + b[i] * (1 - a));
  const lum = (c) => c.map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const bad = []; let read = 0;
  for (const el of document.querySelectorAll('#plan *')) {
    if (![...el.childNodes].some((n) => n.nodeType === 3 && /[\p{L}\p{N}]/u.test(n.textContent))) continue;
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || el.closest(':disabled')) continue;
    const box = el.getBoundingClientRect(), css = getComputedStyle(el), svg = el.ownerSVGElement;
    if (!box.width) continue;
    read++;
    const px = parseFloat(css.fontSize) * (svg ? el.getScreenCTM().a : 1);
    let alpha = 1, ground = null;
    for (let p = el; p; p = p.parentElement) {
      alpha *= +getComputedStyle(p).opacity;
      const b = rgba(getComputedStyle(p).backgroundColor);
      if (!ground && b[3] === 1) ground = b.slice(0, 3);
    }
    const ink = rgba(svg ? css.fill : css.color);
    const a = lum(over(ink.slice(0, 3), ground, ink[3] * alpha)), b = lum(ground);
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const name = `${el.id ? '#' + el.id : ''}.${css && (el.className.baseVal ?? el.className)} "${el.textContent.trim().slice(0, 24)}"`;
    if (px < 10.9) bad.push(`${px.toFixed(1)}px ${name}`);
    if (ratio < 4.5) bad.push(`${ratio.toFixed(2)}:1 ${name}`);
    if (box.right > innerWidth + 1) bad.push(`off the side ${name}`);
  }
  const clock = document.getElementById('plan-time').getBoundingClientRect();
  return { read, bad: [...new Set(bad)], clock: clock.bottom < innerHeight };
};
let failed = 0;
try {
  await Promise.all([[390, 844], [1024, 768], [1440, 900]].flatMap(([width, height]) => ['dark', 'light'].map(async (theme) => {
    const ctx = await browser.newContext({ viewport: { width, height } });
    await ctx.addInitScript((v) => localStorage.setItem('nonarkara.theme', v), theme);
    await feed(ctx);
    const page = await ctx.newPage();
    await page.goto(`${site.base}/?host&view=plan`, { waitUntil: 'load' });
    await page.waitForFunction(() => document.body.dataset.appReady === '1' && document.querySelector('#plan-worldmap text'));
    await page.waitForFunction(() => document.querySelector('.fr-row'));
    await page.evaluate((t) => {
      document.querySelectorAll('#plan details').forEach((d) => { d.open = true; });
      // A dark desk opened during Bangkok daytime must ignore the room's bright-sun ink flip.
      if (t === 'dark') document.body.dataset.roomLight = '1';
    }, theme);
    await page.waitForTimeout(800);
    const r = await page.evaluate(read);
    assert(r.read > 100, 'the desk was not drawn');
    if (width >= 1000 && !r.clock) r.bad.push('the clock is below the fold');
    // One press changes every sentence, not only the labels.
    const says = () => page.evaluate(() => ['#fleet-says', '#os-health', '.lit-count'].map((q) => document.querySelector(q).textContent));
    const en = await says();
    if (!/DOWN down · 50 h/.test(en[1])) r.bad.push(`the health line does not name the system: ${en[1]}`);
    await page.locator('#plan-lang [data-l="th"]').click();
    (await says()).forEach((line, i) => { if (!/[ก-๙]/.test(line)) r.bad.push(`still English after ไทย: ${line}`); });
    failed += r.bad.length;
    console.log(`  ${r.bad.length ? '✗' : '✓'} ${width} ${theme}: ${r.read} texts${r.bad.map((b) => '\n      ' + b).join('')}`);
  })));
  // The light desk hands a tool over by name. Nothing else can be pressed,
  // nothing is saved, and a reload does not press it again.
  const visit = async (id) => {
    const page = await (await browser.newContext()).newPage();
    let asked = 0;
    page.on('dialog', (d) => { asked++; d.dismiss(); });
    await page.goto(`${site.base}/?host&view=plan&open=${id}`);
    await page.waitForFunction(() => document.body.dataset.appReady === '1');
    await page.waitForTimeout(500);
    return { page, asked, ...await page.evaluate(() => ({ view: document.body.dataset.view, theme: localStorage.getItem('nonarkara.theme'), url: location.search, frame: document.getElementById('frame').classList.contains('in') })) };
  };
  const [tool, ...others] = await Promise.all(['hud-frame', 'plan-room', 'hud-theme', 'os-r-theme', 'os-steps'].map(visit));
  assert(tool.frame && !tool.url.includes('open'), 'the Gallery opens once');
  for (const o of others) assert(o.view === 'plan' && !o.theme && !o.asked, 'a link must not press other buttons');
  // A city opens from the map and from the palette. Neither did until v4.75.
  const errors = [];
  const { page } = others[0];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.evaluate(() => document.querySelector('#plan-worldmap .city-grp[data-name="tokyo" i]').dispatchEvent(new MouseEvent('click', { bubbles: true })));
  await page.waitForFunction(() => /^\d\d:/.test(document.getElementById('city-time')?.textContent), null, { timeout: 5000 });
  const palette = others[1].page;
  palette.on('pageerror', (e) => errors.push(e.message));
  await palette.keyboard.press('ControlOrMeta+k');
  await palette.fill('#cmd-input', 'tokyo');
  await palette.locator('.cmd-item', { hasText: /tokyo/i }).first().click();
  await palette.waitForFunction(() => /^\d\d:/.test(document.getElementById('city-time')?.textContent), null, { timeout: 5000 });
  assert.deepEqual(errors, []);
} finally { await browser.close(); site.stop(); }
assert.equal(failed, 0);
console.log('legible: every word on the desk');
