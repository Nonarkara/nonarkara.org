// Prove outcomes on the real desk; no publisher traffic and no credentials.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { ownPort } from './own-port.mjs';
import { loadChromium, chromeExecutable } from './playwright.mjs';

const dir = new URL('../../.msh-desk-reliability/', import.meta.url);
await mkdir(dir, { recursive: true });
const site = await ownPort();
let browser;
try {
  browser = await (await loadChromium()).launch({ executablePath: chromeExecutable(), args: ['--disable-webgl'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce',
    serviceWorkers: 'block', timezoneId: 'Asia/Bangkok' });
  const errors = [];
  ctx.on('page', p => p.on('pageerror', err => errors.push(err.message)));
  const now = new Date('2026-12-13T14:00:00+07:00').getTime();
  let snapshots = 0;
  const row = (id, data) => ({ id, data, state: 'fresh', expiresAt: now + 3_600_000 });
  await ctx.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== site.base) return route.abort();
    if (url.pathname !== '/signals/v1') return route.continue();
    snapshots += 1;
    const validMarket = { observedAt: now, provider: 'Fixture', moves: [{ symbol: 'TEST', changePct: 1 }] };
    return route.fulfill({ json: { version: 1, rows: [
      row('air', { title: 'Test station', titleTh: 'สถานีทดสอบ', provider: 'Fixture', unit: 'µg/m³', value: 22, observedAt: now }),
      row('flood', { observedAt: now, coverageUnknown: true }),
      row('markets', snapshots === 1 ? validMarket : { ...validMarket, moves: null }),
      row('nonism', { publishedAt: now, title: 'A fixture episode', show: 'Test show' }),
    ] } });
  });
  const desk = site.base + '/?host&view=plan';
  const page = await ctx.newPage();
  await page.clock.install({ time: now });
  await page.goto(desk, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.body.dataset.appReady === '1');
  const rows = page.locator('#os-update-rows');
  await rows.getByText('TEST +1.0%').waitFor();
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await rows.getByText(/Last available/).waitFor();
  assert.match(await rows.innerText(), /22 µg\/m³.*Test station/);
  assert.match(await rows.innerText(), /24-hour coverage incomplete/);
  assert.match(await rows.innerText(), /TEST \+1.0%/);
  assert.match(await rows.innerText(), /A fixture episode/);
  await page.screenshot({ path: new URL('signals-partial-fixture.png', dir).pathname });
  console.log('signals: malformed market row retained with original time; other rows stayed visible');

  const modal = page.locator('#pomodoro');
  await page.locator('#hud-focus').click();
  await modal.locator('#pomo-toggle').click();
  await page.waitForFunction(() => document.getElementById('pomo-toggle').textContent === 'PAUSE');
  await page.clock.fastForward(5 * 60_000);
  await page.waitForFunction(() => document.getElementById('pomo-time').textContent === '20:00');
  // The light desk used to make the fixed black Focus overlay near black
  // on black. Measure the exposed timer and real controls, not CSS tokens.
  assert.equal(await page.locator('body').getAttribute('data-theme'), 'light');
  const contrast = (style) => {
    const values = style.color.match(/[\d.]+/g).map(Number);
    const rgb = values.slice(0, 3).map(v => v * (values[3] ?? 1) * style.opacity / 255);
    const linear = rgb.map(v => v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92);
    return (linear[0] * .2126 + linear[1] * .7152 + linear[2] * .0722 + .05) / .05;
  };
  for (const sel of ['#pomo-time', '#pomo-phase', '#pomo-cycle', '#pomo-toggle', '#pomo-skip', '#pomo-reset', '#pomo-exit']) {
    const css = await page.locator(sel).evaluate(el => { const s = getComputedStyle(el); return { color: s.color, opacity: +s.opacity }; });
    assert(contrast(css) >= 4.5, `${sel} must be legible on the fixed black Focus surface`);
  }
  await page.screenshot({ path: new URL('focus-after-five-minutes.png', dir).pathname });
  console.log('focus: 25:00 → 20:00 after five elapsed minutes with delayed callbacks');

  await modal.locator('#pomo-toggle').click();
  await page.waitForFunction(() => document.getElementById('pomo-toggle').textContent === 'START');
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('nonarkara.focus-session.v1')));
  const paused = await state();
  assert.equal(paused.deadline, null);
  const pauseLabel = await modal.locator('#pomo-time').textContent();
  assert.equal(pauseLabel, new Date(Math.ceil(paused.remainingMs / 1000) * 1000).toISOString().slice(14, 19));
  await page.clock.fastForward(60_000);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.body.dataset.appReady === '1');
  await page.locator('#hud-focus').click();
  assert.equal(await modal.locator('#pomo-time').textContent(), pauseLabel);
  await modal.locator('#pomo-toggle').click();
  await page.waitForFunction(() => document.getElementById('pomo-toggle').textContent === 'PAUSE');
  const running = await state();

  // A real second tab reads the same record. Old callback ordering in
  // either tab cannot create a second credit.
  const other = await ctx.newPage();
  await other.clock.install({ time: new Date(running.deadline + 1) });
  await other.goto(desk, { waitUntil: 'domcontentloaded' });
  await other.waitForFunction(() => JSON.parse(localStorage.getItem('nonarkara.focus-session.v1')).minutes === 25);
  await page.clock.fastForward(60 * 60_000);
  await page.waitForFunction(() => document.getElementById('pomo-phase').textContent === 'BREAK');
  const done = await state();
  assert.equal(done.minutes, 25);
  assert.equal(done.deadline, null);
  assert.equal(done.phase, 'shortBreak');
  assert.equal(done.remainingMs, 5 * 60_000);
  assert.equal(await page.locator('#pomo-toggle').textContent(), 'START');
  await page.screenshot({ path: new URL('focus-break-ready.png', dir).pathname });
  assert.deepEqual(errors, []);
  console.log('focus: pause survived reload, second tab saw one completion, break stayed stopped');
  await ctx.close();
} finally {
  await browser?.close();
  site.stop();
}
