/**
 * Photograph every system on the IOC wall, each from its own address.
 *
 *   node scripts/msh/ioc-captures.mjs            all of them
 *   node scripts/msh/ioc-captures.mjs CHULA KL   only these
 *
 * Needs Playwright and cwebp. Look at the pictures before committing: a
 * page can answer 200 and still show nothing. Then set IOC_CAPTURED in
 * ioc.js to the day they were taken.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { IOC } from '../../ioc.js';
import { chromeExecutable, loadChromium } from './playwright.mjs';

// What a few systems need before they show themselves.
const SPECIAL = {
  // The door stands in front of the room; go past it, in daylight.
  NONARKARA: { url: 'https://nonarkara.org/?guest&view=room', ready: () => window.__sunStudy?.setTime(960) },
  JAKARTA: { below: 40 },              // the footer names a person: keep it out of frame
};

const only = process.argv.slice(2);
const queue = IOC.filter(s => !only.length || only.includes(s.code));
const tmp = mkdtempSync(join(tmpdir(), 'ioc-'));
const root = new URL('../../', import.meta.url).pathname;
const browser = await (await loadChromium()).launch({
  executablePath: chromeExecutable(),
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
});
let failed = 0;

async function worker() {
  for (let s; (s = queue.shift());) {
    const { url = s.url, ready, below = 0 } = SPECIAL[s.code] || {};
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 + below } });
    const page = await context.newPage();
    try {
      const res = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30_000 });
      if (!res?.ok()) throw Error('HTTP ' + res?.status());
      await page.waitForTimeout(8000);
      if (ready) await page.evaluate(ready);
      else await page.keyboard.press('Escape');  // a welcome window is not the system
      await page.waitForTimeout(22_000);         // maps and tiles
      const png = join(tmp, s.code + '.png');
      await page.screenshot({ path: png, timeout: 60_000, clip: { x: 0, y: 0, width: 1440, height: 900 } });
      execFileSync('cwebp', ['-quiet', '-q', '72', '-resize', '800', '500', png, '-o', root + s.shot]);
      console.log(s.code, '→', s.shot);
    } catch (e) {
      failed += 1;
      console.error(s.code, 'kept its old picture:', e.message.split('\n')[0]);
    } finally { await context.close(); }
  }
}
await Promise.all([1, 2, 3].map(worker));
await browser.close();
process.exitCode = failed ? 1 : 0;
