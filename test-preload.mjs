// The room's code must be asked for in one round, and all of it.
//
// A module's imports are only found once the module has arrived. app.js names
// forty others, so a phone on a slow line waited for app.js and only THEN
// asked for the rest. index.html names them all up front — but a hand-kept
// list goes stale the day somebody adds a module. So the list is checked
// against the real import graph.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
const html = read('./index.html');
const bare = JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]).imports;

const graph = new Set();
(function walk(file) {
  if (graph.has(file)) return;
  graph.add(file);
  for (const [, spec] of read(file).matchAll(/^\s*(?:import|export)\s(?:[^;'"]*?\sfrom\s+)?['"]([^'"]+)['"]/gm)) walk(bare[spec] || spec);
})('./app.js');

// Already in the page, as the first module scripts.
const inPage = new Set([...html.matchAll(/(?:type="module" src)="(?:\.\/)?([^"]+)"/g)].map((m) => './' + m[1]));
const first = html.match(/ask\('([^']+)', 'auto'\)/), room = html.match(/ask\(`([^`]+)`, 'low'\)/);
assert(first && room, 'index.html no longer asks for the room up front');
const asked = `${first[1]} ${room[1]}`.trim().split(/\s+/).map((m) => `./${m}.js`);
assert(graph.size > 30, 'the import graph was not read');
assert.deepEqual([...asked].sort(), [...graph].filter((f) => f === './boot.js' || !inPage.has(f)).sort(),
  'index.html must name exactly the modules app.js needs');

// Some browsers refuse an import map once any module has been asked for;
// the room then dies on "three". And the request must not wait for styles.
const at = (s) => { const i = html.indexOf(s); assert(i > 0, `missing ${s}`); return i; };
assert(!/<link[^>]+modulepreload/.test(html), 'no static module hint: Pages sends those as a header, ahead of the import map');
assert(at('<script type="importmap">') < at("ask('boot"), 'import map comes before the module list');
assert(at("ask('boot") < at('href="styles.css"'), 'the module list comes before the stylesheet');
console.log(`preload: all checks passed · ${asked.length} modules in one round`);
