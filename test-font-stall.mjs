// A third party that never answers must not hold the site.
//
// Found 2026-12-22: Google's font server stalled, and because its stylesheet
// sat in the <head> every script waited behind it. The room, the desk and the
// door never started. Here every foreign request hangs forever.
import assert from 'node:assert/strict';
import { ownPort } from './scripts/msh/own-port.mjs';
import { chromeExecutable, loadChromium } from './scripts/msh/playwright.mjs';

const site = await ownPort();
const browser = await (await loadChromium()).launch({ executablePath: chromeExecutable() });
try {
  await Promise.all([
    ['/?host&view=plan', () => document.body?.dataset.view === 'plan' && !!document.querySelector('#hud-focus')?.getBoundingClientRect().height],
    ['/mixedtape.html', () => document.readyState !== 'loading'],
    ['/reading.html', () => document.readyState !== 'loading'],
  ].map(async ([path, ready]) => {
    const page = await browser.newPage({ serviceWorkers: 'block' });
    await page.route('**/*', (r) => {
      if (new URL(r.request().url()).origin === site.base) return r.continue();
    });
    await page.goto(site.base + path, { waitUntil: 'commit' });
    const alive = await page.waitForFunction(ready, null, { timeout: 12000 }).then(() => true, () => false);
    assert(alive, `${path} waits for a server that is not ours`);
  }));
  console.log('font-stall: all checks passed · desk, mixtape and reading start with every third party silent');
} finally { await browser.close(); site.stop(); }
