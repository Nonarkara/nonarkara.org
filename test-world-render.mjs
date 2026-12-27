// Does the light reach the screen? Real browser, real shaders, real pixels.
import assert from 'node:assert/strict';
import { ownPort } from './scripts/msh/own-port.mjs';
import { chromeExecutable, loadChromium } from './scripts/msh/playwright.mjs';

const site = await ownPort();
const browser = await (await loadChromium()).launch({ executablePath: chromeExecutable(),
  args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  // 15:00 below is the site's afternoon. setTime() speaks the visitor's
  // clock, and CI visitors live in UTC, where 15:00 is 22:00 in Bangkok
  // and the sun has already set — a night wall cannot show a shadow.
  const page = await browser.newPage({ viewport: { width: 640, height: 400 },
    timezoneId: 'Asia/Bangkok', serviceWorkers: 'block', reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (/THREE\.WebGLProgram|GL_INVALID|feedback loop/i.test(m.text())) errors.push(m.text().slice(0, 400)); });
  // The first ask for the stars is refused, as a bad deploy or no signal would.
  let refused = 0, stars = false;
  await page.route('**/*', (r) => /starcat|constellations/.test(r.request().url()) && !stars ? (refused++, r.abort()) : new URL(r.request().url()).origin === site.base ? r.continue() : r.abort());
  await page.goto(`${site.base}/?guest&view=room`, { waitUntil: 'commit' });
  await page.waitForFunction(() => document.body?.classList.contains('scene-live') && window.__sunStudy, null, { timeout: 60000 });
  const seen = await page.evaluate(() => {
    const { __renderer: R, __scene: S, __camera: c, __worldLighting: L, __water: W, __daySky: D } = window;
    window.__sunStudy.setTime(15 * 60);
    c.position.set(26, 1.65, 9.5); c.lookAt(0, 1.6, -2); c.updateMatrixWorld(true);
    D.dome.position.copy(c.position); D.uniforms.room.value = 1;
    const gl = R.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    const shot = () => { R.render(S, c); const p = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, p); return p; };
    const compare = (a, b) => { let less = 0, more = 0; for (let i = 0; i < a.length; i += 4) {
      const d = a[i] + a[i + 1] + a[i + 2] - b[i] - b[i + 1] - b[i + 2]; if (d < -12) less++; if (d > 12) more++; } return { less: less / (w * h), more: more / (w * h) }; };
    const mirrored = W.render(0, 1); shot();
    const day = shot();
    W.uniforms.mirrorOn.value = 0; const dry = shot(); W.uniforms.mirrorOn.value = 1;
    const keep = L.uniforms.sunMap.value;
    // Same sun, but walls that cannot be shadowed: the difference is shadow.
    const m = L.uniforms.sunMatrix.value; L.uniforms.sunMatrix.value = m.clone().makeTranslation(9, 9, 9);
    const open = shot(); L.uniforms.sunMatrix.value = m; L.uniforms.sunMap.value = keep;
    D.dome.visible = false; const noSky = shot(); D.dome.visible = true;
    // Weather and night: cloud only when reported, lamps and stars after dark.
    const share = (d) => d.less + d.more;
    D.uniforms.cloud.value = 0; const clear = shot(); D.uniforms.cloud.value = 0.5; const cloudy = shot(); D.uniforms.cloud.value = 0;
    window.__sunStudy.setTime(21 * 60 + 30);
    const lamps = L.uniforms.lampOn, night = shot(), on = lamps.value; lamps.value = 0; const unlit = shot(); lamps.value = on;
    return { cloud: share(compare(clear, cloudy)), lampOn: on, lamps: compare(night, unlit), mirrored, water: compare(day, dry), shadow: compare(day, open), sky: compare(noSky, day), surfaces: L.surfaceCount };
  });
  console.log(JSON.stringify(seen));
  assert.deepEqual(errors, [], 'the shaders compile');
  assert(seen.surfaces > 20, 'the estate is lit, not one wall of it');
  assert(seen.mirrored && seen.water.less + seen.water.more > 0.02, 'the pool shows the Pavilion');
  assert(seen.shadow.less > 0.002 && seen.shadow.more < 0.0005, 'shadows fall on walls, and only darken');
  assert(seen.sky.less + seen.sky.more > 0.05 && seen.sky.less + seen.sky.more < 0.7, 'there is a sky, and it is not in front of the house');
  assert(seen.cloud > 0.03, 'reported cloud is in the sky');
  assert.equal(seen.lampOn, 1);
  assert(seen.lamps.more > 0.01 && seen.lamps.less < 0.0005, 'the lamps light the houses, and darken nothing');
  await page.waitForTimeout(6000);
  assert(refused > 0 && refused <= 4, `a missing star chart is asked for once, not on every frame (${refused})`);
  // Looking up asks again at once. Then, on the ground, they are simply out.
  stars = true;
  const look = (up) => page.evaluate((v) => { window.__skyBlend = v; }, up);
  await page.keyboard.press('u');
  await page.waitForFunction(() => window.__skyGroup, null, { timeout: 15000 });
  await page.keyboard.press('u'); await look(0);
  await page.waitForFunction(() => { const g = window.__skyGroup;
    return g?.visible && g.children.some((o) => o.isPoints && o.material.opacity > 0.1); }, null, { timeout: 30000 });
  // Raising your head and lowering it never puts them out.
  const least = await page.evaluate(async () => {
    const star = window.__skyGroup.children.filter((o) => o.isPoints).sort((a, b) => (b.userData.targetOpacity ?? 0) - (a.userData.targetOpacity ?? 0))[0];
    window.__cloudCover = 0; window.__daySky.uniforms.cloud.value = 0;
    const settle = (ms) => new Promise((r) => setTimeout(r, ms));
    await settle(2500);
    const from = star.material.opacity; let low = from, on = true;
    const watch = () => { low = Math.min(low, star.material.opacity); if (on) requestAnimationFrame(watch); }; watch();
    window.__skyBlend = 1; await settle(2500); window.__skyBlend = 0; await settle(3500); on = false;
    const moon = window.__skyGroup.children.find((o) => o.isSprite && o.userData.drawPhase);
    return { share: low / from, moonBehindRoofs: moon.material.depthTest };
  });
  assert(least.share > 0.9, `the stars dipped to ${least.share} of themselves`);
  assert.equal(least.moonBehindRoofs, true, 'the moon does not shine through a ceiling');
  console.log('world-render: all checks passed · lit walls · a mirror · a sky behind the house');
} finally { await browser.close(); site.stop(); }
