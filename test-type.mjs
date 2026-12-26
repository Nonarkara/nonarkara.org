// Thai must never fall to the phone's system face. JetBrains Mono and
// Josefin Sans have no Thai glyphs, so a stack that names either without
// IBM Plex Sans Thai sends Thai text to the system font, which on iOS is
// the looped Thonburi (CLAUDE.md: non-looped Thai only). Eight desk and
// room labels did exactly that until v4.64.
//   node test-type.mjs
import assert from 'node:assert';
import { readFileSync } from 'node:fs';

const FILES = ['styles.css', 'entrance.css', 'mixedtape.html', 'index.html', 'reading.html'];
let stacks = 0;
for (const f of FILES) {
  const src = readFileSync(new URL('./' + f, import.meta.url), 'utf8');
  assert(!/Plex Sans Thai Looped|Sarabun/i.test(src), `${f} names a looped Thai face`);
  for (const [, stack] of src.matchAll(/font-family:\s*([^;}"]+)/g)) {
    if (!/JetBrains Mono|Josefin Sans/.test(stack)) continue;
    stacks++;
    assert(/IBM Plex Sans Thai/.test(stack), `${f}: "${stack.trim()}" has no Thai face; Thai text falls to the looped system font`);
  }
}
const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');
assert(/body\[data-lang="th"\] \* \{ letter-spacing: 0 !important; \}/.test(css),
  'Thai must not be letter-spaced: tracking splits Thai words into loose letters');
// Four sizes and the clocks. Labels were set at 6-9px until v4.75. The world
// map is lettered in its own units; test-legible.mjs measures it as drawn.
const raw = [...css.matchAll(/font-size:\s*([\d.]+(?:px|rem|em))/g)].map((m) => m[1]);
assert.deepEqual(raw.filter((v) => !['0', '11.6px', '6.5px', '9px', '16px'].includes(v)), [], 'use --t-micro, --t-body, --t-title or --t-display');
assert.deepEqual([...css.matchAll(/--t-\w+:\s*(\d+)px/g)].map((m) => +m[1]), [11, 14, 22, 32]);
console.log(`type: ${stacks} Latin stacks all carry IBM Plex Sans Thai · no looped faces`);
