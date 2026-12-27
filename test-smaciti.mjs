// สมาธิ and the estate at rest. Rules first, then one real browser pass.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { WORKS, workFor, horizonOn, BREATH, breathAt, minutesSat } from './smaciti.js';
import { mishear, SIGN } from './quiet.js';
import { SECRETS } from './discover.js';

// One work a weekday, all present, all different, all credited.
assert.equal(WORKS.length, 7);
assert.equal(new Set(WORKS.map((w) => w.file)).size, 7);
const credits = readFileSync('zen/CREDITS.md', 'utf8');
for (const w of WORKS) {
  assert(existsSync(w.file), `${w.file} is missing`);
  assert(credits.includes(w.file.slice(4)) && credits.includes(w.by), `${w.file} is not credited`);
}
assert.equal(workFor(new Date(2026, 11, 27)).by, 'Jean Siméon Chardin');   // a Sunday

// The line the desk becomes must be the picture's own horizon.
const sea = WORKS[2];
assert(Math.abs(horizonOn(sea, sea.w, sea.h) - sea.line) < 1e-9, 'uncropped, the horizon is where it was painted');
assert(horizonOn(sea, 1440, 700) < sea.line, 'a wide crop from the middle lifts a horizon that sits above it');

// The line, the light and the sound breathe together, at a resting pace.
assert.equal(breathAt(0), 0); assert(Math.abs(breathAt(BREATH / 2) - 1) < 1e-9);
assert(60 / BREATH > 5 && 60 / BREATH < 6.5, 'five or six breaths a minute');
assert(readFileSync('styles.css', 'utf8').includes(`smaciti-breath ${BREATH / 2}s `), 'the CSS line keeps the same time');
assert.deepEqual([59_999, 60_000, 185_000].map(minutesSat), [0, 1, 3], 'time sat is never rounded up');

// The sign never changes while it is being looked at, nor before it was read.
let s = { at: 0, seen: 0, away: 0 };
for (let i = 0; i < 600; i++) s = mishear(s, true, 0.05);
assert.equal(s.at, 0, 'it must not change under your eyes');
let unread = { at: 0, seen: 0, away: 0 };
for (let i = 0; i < 600; i++) unread = mishear(unread, false, 0.05);
assert.equal(unread.at, 0, 'it must be read before it mishears');
for (let turn = 0; turn < 4; turn++) {
  for (let i = 0; i < 20; i++) s = mishear(s, false, 0.05);
  for (let i = 0; i < 20; i++) s = mishear(s, true, 0.05);
}
assert.equal(SIGN.words[s.at], 'สมาธิ', 'and it settles there');
for (const id of ['smaciti', 'drop', 'still']) assert(SECRETS.some((x) => x.id === id));

// The Gallery was black for every visitor: museums refuse other people's
// pages. Every painting is ours to serve, light enough for a phone, sourced.
for (const a of JSON.parse(readFileSync('art-manifest.json', 'utf8'))) {
  assert.equal(a.image, `/gallery/${a.id}.webp`, 'no painting is borrowed from another server');
  assert(statSync(`.${a.image}`).size < 450_000, `${a.id} is missing or too heavy`);
  assert(a.source.startsWith('https://') && a.license === 'CC0', `${a.id} says where it came from`);
}

const { loadChromium, chromeExecutable } = await import('./scripts/msh/playwright.mjs');
const { ownPort } = await import('./scripts/msh/own-port.mjs');
const site = await ownPort();
const browser = await (await loadChromium()).launch({ executablePath: chromeExecutable() });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [], asked = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => asked.push(new URL(r.url()).pathname));
  await page.addInitScript(() => {
    const Real = window.AudioContext;
    window.AudioContext = class extends Real { constructor() { super(); window.__audio = (window.__audio || 0) + 1; }
      close() { window.__closed = (window.__closed || 0) + 1; return super.close(); } };
    addEventListener('keydown', (e) => { if (document.querySelector('dialog[open]')) (window.__leaked ??= []).push(e.key); });
    localStorage.setItem('nonarkara.intent', 'an old thing');
    localStorage.setItem('nonarkara.intent.date', '2020-01-01');
  });
  await page.goto(`${site.base}/?host&view=plan&desk=light`, { waitUntil: 'load' });
  await page.waitForTimeout(500);
  await page.locator('#hud-smaciti').focus();
  await page.keyboard.press('z');
  await page.waitForSelector('.smaciti-stage.open');
  const open = await page.evaluate(() => ({
    top: document.elementFromPoint(195, 200)?.closest('dialog')?.className,
    one: document.querySelector('.smaciti-one').textContent,
    back: document.querySelector('.smaciti-back').getBoundingClientRect().height,
    drawn: document.querySelector('.smaciti img').naturalWidth,
  }));
  assert.equal(open.top, 'smaciti', 'it covers everything');
  assert(open.drawn > 0, 'the picture arrived');
  assert(open.back >= 44, 'the way out is a full target');
  assert(!/an old thing/.test(open.one), "yesterday's intent is not today's");
  await page.keyboard.press('p');                 // a desk shortcut, swallowed
  await page.mouse.click(195, 200); await page.keyboard.press('m');
  await page.waitForFunction(() => document.querySelector('.smaciti-stage.still'), null, { timeout: 12000 });
  // Still: the painting is alive, and silent until somebody asks otherwise.
  assert.equal(await page.evaluate(() => document.querySelectorAll('.smaciti canvas').length), 1, 'the picture is moving');
  assert.equal(await page.evaluate(() => window.__audio || 0), 0, 'no sound was asked for');
  await page.mouse.move(100, 300); await page.mouse.move(120, 320);
  await page.waitForFunction(() => !document.querySelector('.smaciti-stage.still'));
  await page.waitForTimeout(700);                 // long enough to have read it
  await page.locator('.smaciti-sound').click();
  assert.equal(await page.evaluate(() => window.__audio), 1, 'one press, one sound');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('dialog.smaciti').open && !('smaciti' in document.body.dataset));
  assert.equal(await page.evaluate(() => document.querySelectorAll('.smaciti canvas').length), 0, 'and it stops when you leave');
  await page.waitForFunction(() => window.__closed === 1, null, { timeout: 3000 });
  await page.evaluate(() => localStorage.removeItem('nonarkara.smaciti.sound'));
  const after = await page.evaluate(() => ({
    view: document.body.dataset.view, parked: 'smaciti' in document.body.dataset,
    transform: getComputedStyle(document.body).transform, focus: document.activeElement.id, leaked: window.__leaked || [],
  }));
  assert.deepEqual(after, { view: 'plan', parked: false, transform: 'none', focus: 'hud-smaciti', leaked: [] }, 'everything is back exactly where it was');
  // However hard it is left, at whatever moment, the page comes back.
  for (const [hits, gap] of [[2, 60], [2, 200], [3, 300], [1, 100]]) {
    await page.keyboard.press('z');
    for (let i = 0; i < hits; i++) { await page.waitForTimeout(gap); await page.keyboard.press('Escape'); }
    await page.waitForFunction(() => !document.querySelector('dialog.smaciti').open && !('smaciti' in document.body.dataset), null, { timeout: 4000 });
    assert.deepEqual(await page.evaluate(() => [getComputedStyle(document.body).transform, 'smaciti' in document.body.dataset, document.title === 'สมาธิ']),
      ['none', false, false], `${hits} Escapes ${gap} ms apart must not strand the page`);
  }
  // Tab can put focus back on the page; the shortcuts still must not hear it.
  await page.keyboard.press('z'); await page.waitForSelector('.smaciti-stage.open');
  for (const k of ['Tab', 'Tab', 'p']) await page.keyboard.press(k);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('dialog.smaciti').open && !('smaciti' in document.body.dataset));
  assert.deepEqual(await page.evaluate(() => window.__leaked || []), []);
  // A picture that never comes leaves the line, not a broken-image icon, and
  // the way out works while it is still being waited for.
  await page.route('**/zen/*', (route) => setTimeout(() => route.abort().catch(() => {}), 2500));
  await page.evaluate(() => { Date.prototype.getDay = () => 1; });
  await page.keyboard.press('z'); await page.waitForTimeout(1000); await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('dialog.smaciti').open && !('smaciti' in document.body.dataset), null, { timeout: 1500 });
  await page.evaluate(() => { Date.prototype.getDay = () => 5; });
  await page.keyboard.press('z'); await page.waitForSelector('.smaciti-stage.open.bare', { timeout: 8000 });
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.smaciti img')).visibility), 'hidden');
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.smaciti-line')).opacity === '1', null, { timeout: 3000 });
  assert(!asked.some((p) => /three|app\.js|quiet|pavilion/.test(p)), 'the light desk still loads no room');
  assert.deepEqual(errors, []);

  // Opened for real, the Gallery shows a painting; with none to be had it stops asking.
  for (const offline of [false, true]) {
    const wall = await browser.newPage();
    let tries = 0;
    await wall.route('**/gallery/*', (r) => { tries++; return offline ? r.abort() : r.continue(); });
    await wall.goto(`${site.base}/?host&view=plan`, { waitUntil: 'commit' });
    await wall.waitForFunction(() => document.body?.dataset.appReady === '1', null, { timeout: 60000 });
    await wall.evaluate(() => document.getElementById('hud-frame').click());
    if (!offline) await wall.waitForFunction(() => document.getElementById('frame-img').naturalWidth > 800, null, { timeout: 10000 });
    else { await wall.waitForTimeout(3000); assert(tries > 0 && tries <= 47, `${tries} requests for 47 paintings`); }
    await wall.close();
  }

  // A finger on the still painting wakes the words and presses nothing.
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await phone.goto(`${site.base}/?host&view=plan&desk=light`, { waitUntil: 'load' });
  await phone.evaluate(async () => { (await import('/smaciti.js')); document.getElementById('hud-smaciti').click(); });
  for (const key of ['sound', 'back']) {
    await phone.waitForSelector('.smaciti-stage.still', { timeout: 15000 });
    const box = await phone.locator(`.smaciti-${key}`).boundingBox();
    await phone.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await phone.waitForTimeout(120);                // and again, before the words are back
    await phone.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await phone.waitForTimeout(700);
    assert(await phone.evaluate(() => +getComputedStyle(document.querySelector('.smaciti-words')).opacity) > 0.9, 'the words come straight back');
    assert.deepEqual(await phone.evaluate(() => [document.querySelector('dialog.smaciti').open, document.querySelector('.smaciti-sound').textContent.includes('off'), document.querySelector('.smaciti-stage').classList.contains('still')]),
      [true, true, false], `an unseen ${key} button was pressed`);
  }
  await phone.touchscreen.tap(...await phone.locator('.smaciti-back').boundingBox().then((b) => [b.x + 9, b.y + 9]));
  await phone.waitForFunction(() => !document.querySelector('dialog.smaciti').open, null, { timeout: 4000 });
  await phone.close();

  // What wakes the resting room must not also press something it could not show.
  const room = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const finger = await room.context().newCDPSession(room);
  const touch = (type, on) => finger.send('Input.dispatchTouchEvent', { type, touchPoints: on ? [{ x: 40, y: 40 }] : [] });
  await room.goto(`${site.base}/?host&view=plan&desk=light`, { waitUntil: 'load' });
  await room.evaluate(async () => {
    const { buildRest, REST_AFTER } = await import('/quiet.js');
    window.__rest = buildRest(() => {});
    window.__sleep = () => { __rest.tick(REST_AFTER + 1, true); return document.body.dataset.rest; };
    const b = Object.assign(document.createElement('button'), { id: 'probe', onclick: () => { window.__pressed = (window.__pressed || 0) + 1; } });
    b.style.cssText = 'position:fixed;left:0;top:0;width:90px;height:90px;z-index:1200';
    document.body.append(b);
  });
  const pressed = () => room.evaluate(() => window.__pressed || 0);
  const awake = () => room.waitForFunction(() => !('rest' in document.body.dataset), null, { timeout: 3000 });
  assert.equal(await room.evaluate(() => __sleep()), '1');
  await touch('touchStart', true); await room.waitForTimeout(600); await touch('touchEnd', false); await awake();
  assert.equal(await pressed(), 0, 'a slow press on a hidden control only wakes the room');
  await room.touchscreen.tap(40, 40);
  assert.equal(await pressed(), 1, 'and the next press works');
  for (const key of ['Enter', ' ']) {
    await room.focus('#probe'); await room.evaluate(() => __sleep());
    await room.keyboard.press(key); await awake();
    assert.equal(await pressed(), 1, 'a waking key presses nothing');
  }
  await room.evaluate(() => { __sleep(); document.dispatchEvent(new CustomEvent('smaciti:open')); });
  await awake();
} finally { await browser.close(); site.stop(); }
console.log('smaciti: all checks passed · 7 works · the horizon lines up · the sign waits its turn · the Gallery owns its paintings');
