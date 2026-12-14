// Self-check for the service worker's two lists.
//
// THE CLASS OF BUG THIS GUARDS
//
// The service worker fetches the app's own code network-first and
// everything else cache-first. A module that is missing from the CODE
// list is therefore cache-first: the first visit fetches it and the
// runtime cache keeps it, and from then on a change to that file is
// invisible for as long as the cache entry lives — hours, sometimes.
//
// It looks like "none of my work was committed" while curl shows the
// new build live. That is the failure this list exists to prevent, and
// it cannot be prevented by a list nobody checks.
//
// So: every module the site can load is in CODE, every path in CODE
// is a file that exists, and the cache version carries the app's own
// version number so a stale cache cannot outlive a release.
import assert from 'node:assert';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
// A leading slash in a file: URL means the FILESYSTEM ROOT, not this
// directory. Every path here is site-relative, so it is joined, not
// resolved.
const onDisk = (p) => existsSync(path.join(ROOT, p));

const sw = readFileSync(new URL('./sw.js', import.meta.url), 'utf8');
const app = readFileSync(new URL('./app.js', import.meta.url), 'utf8');

const listOf = (name) => {
  // CODE is a Set([...]), SHELL is a plain [...]. Find whichever form
  // the file uses, then read to the closing bracket of that list.
  const at = sw.indexOf(`const ${name} = `);
  assert(at >= 0, `sw.js has no ${name}`);
  const open = sw.indexOf('[', at);
  const end = sw.indexOf(']', open);
  // Strip the comments first. A line's comment is everything after the
  // first //, and the comments in this file contain apostrophes — the
  // door's own type — which a naive quote-matching reads as the start
  // of a string and then swallows half the list.
  const code = sw.slice(open, end)
    .split('\n')
    .map((line) => line.split('//')[0])
    .join('\n');
  return [...code.matchAll(/'([^']+)'/g)].map((m) => m[1]);
};

const CODE = new Set(listOf('CODE'));
const SHELL = listOf('SHELL');
const ROOM_SHELL = listOf('ROOM_SHELL');
assert(ROOM_SHELL.includes('/app.js') && ROOM_SHELL.includes('/vendor-three-0.160.0.js'));
assert(ROOM_SHELL.every(p => !SHELL.includes(p)), 'installing the desk must not prefetch the estate');

// ── Lazy views stay lazy ─────────────────────────────────────────
//
// CODE means network-first after use; SHELL means downloaded during
// service-worker installation. The city is a quarter-megabyte ground-only
// payload, so putting it in both lists quietly defeats the dynamic import.
for (const lazy of ['/citymass.js', '/city-model.js']) {
  assert(CODE.has(lazy), `${lazy} must be network-first after it is requested`);
  assert(!SHELL.includes(lazy), `${lazy} must not download before the visitor opens the ground view`);
}

// ── Every module the site can load is network-first ──────────────
{
  const modules = readdirSync(ROOT)
    .filter((f) => f.endsWith('.js') && f !== 'sw.js');
  const missing = modules.map((m) => `/${m}`).filter((p) => !CODE.has(p));
  assert.equal(missing.length, 0,
    `these modules are cache-first, so a change to them will not reach a returning visitor: ${missing.join(', ')}`);
}

// ── Every module in CODE is a file that exists ───────────────────
//
// A path in CODE that no longer exists is a 404 the worker will
// revalidate on every load, forever, for a file nobody asked for.
{
  const ghosts = [...CODE].filter((p) => p.endsWith('.js') && !onDisk(p));
  assert.equal(ghosts.length, 0, `the worker will look for files that do not exist: ${ghosts.join(', ')}`);
}

// ── The shell's files exist too ──────────────────────────────────
{
  const ghosts = [...SHELL, ...ROOM_SHELL].filter((p) => p.endsWith('.js') && !onDisk(p));
  assert.equal(ghosts.length, 0, `the shell precaches files that do not exist: ${ghosts.join(', ')}`);
}

// ── The cache version carries the app's version ───────────────────
//
// The worker and the app must agree on which release this is. When
// they disagree, a visitor keeps the old app while the page says it
// is new — which is the exact confusion the version stamp exists to
// prevent, and it cannot be fixed by a comment.
{
  const version = (app.match(/const NON_VERSION = '([^']+)'/) || [])[1];
  assert(version, 'app.js must declare a NON_VERSION');
  const cacheVersion = (sw.match(/const CACHE_VERSION = '([^']+)'/) || [])[1];
  assert(cacheVersion, 'sw.js must declare a CACHE_VERSION');
  assert(cacheVersion.includes(version),
    `the worker caches "${cacheVersion}" but the app is "${version}" — one of them is a release behind`);
}

// ── The worker is not the only place the version is written ───────
{
  // The service worker file itself is edge-cached for hours, so a
  // stale worker is a stale app. It is fetched with a cache-busting
  // query by the page, and that must still be true.
  const index = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
  assert(/sw\.js\?v=/.test(index) || /serviceWorker\.register\([^)]*sw\.js/.test(index),
    'the page must register the worker with a version, or a stale worker outlives the release');
}

// ── The worker only fetches what its own CSP lets it fetch ────────
{
  // A worker's fetch() obeys the CSP served with sw.js. It once
  // intercepted Google Fonts and jsDelivr, which connect-src does not
  // name, and re-fetched them as no-cors: every returning visitor lost
  // the webfonts and the contact card's QR while a first visit looked
  // perfect. Every host it intercepts must be in connect-src, and it
  // must never override a request's mode.
  const headers = readFileSync(new URL('./_headers', import.meta.url), 'utf8');
  const connect = (headers.match(/connect-src ([^;]*);/) || [])[1] || '';
  const hosts = [...sw.matchAll(/url\.hostname\s*===\s*'([^']+)'/g)].map((m) => m[1]);
  for (const h of hosts) assert(connect.split(' ').includes(`https://${h}`),
    `the worker intercepts ${h}, which its connect-src blocks: every such request would fail`);
  assert(!/hostname\)|\.has\(url\.hostname/.test(sw),
    'the worker must name each host it intercepts, so the CSP check above can see it');
  assert(!/fetch\(req,\s*\{[^}]*mode:/.test(sw),
    'the worker must not override a request\'s mode: an opaque reply to a CORS request is a network error');
}

// Exercise the actual event handlers. Model a browser with a still-fresh
// four-hour HTTP cache entry and a separate offline Cache Storage copy.
{
  const origin = 'https://site.example';
  const handlers = new Map();
  const storage = new Map();
  const legacyCache = new Map([['/vendor-three-0.160.0.js', new Response('legacy GL bytes')]]);
  let legacy = false;
  let missingRoomFile = false;
  let network = 'online';
  runInNewContext(sw, {
    self: { location: { origin }, addEventListener: (name, fn) => handlers.set(name, fn),
      skipWaiting() {} },
    URL,
    Request: class {
      constructor(url, options) { Object.assign(this, { url }, options); }
    },
    Response,
    caches: {
      keys: async () => legacy ? ['non-legacy'] : [],
      open: async (name) => {
        const entries = name === 'non-legacy' ? legacyCache : storage;
        return {
          put: async (key, value) => entries.set(key.url || key, value),
          match: async (key) => entries.get(key.url || key)?.clone(),
        };
      },
      match: async (key) => storage.get(key.url || key)?.clone(),
    },
    fetch: async (req, options) => {
      if (network === 'offline') throw new Error('network unavailable');
      if (req.url.endsWith('/missing')) return new Response('not found', { status: 404 });
      const path = req.url.startsWith('/') ? req.url : new URL(req.url).pathname;
      if (missingRoomFile && path === '/world.js') return new Response(null, { status: 503 });
      const revalidated = (options?.cache ?? req.cache) === 'no-cache';
      return new Response(CODE.has(path) && !revalidated ? 'stale HTTP bytes' : 'current bytes');
    },
  });
  let install;
  handlers.get('install')({ waitUntil: (promise) => { install = promise; } });
  await install;
  assert(!storage.has('/app.js') && !storage.has('/vendor-three-0.160.0.js'));
  assert.equal(await storage.get('/entry.js').text(), 'current bytes', 'install cached stale entry code');
  let warm;
  handlers.get('message')({ data: { type: 'NON_WARM_ROOM' }, source: { url: 'https://other.example/' },
    waitUntil: promise => { warm = promise; } });
  assert.equal(warm, undefined, 'a foreign client cannot warm the room');
  handlers.get('message')({ data: { type: 'NON_WARM_ROOM' }, source: { url: origin + '/?view=room' },
    waitUntil: promise => { warm = promise; } });
  assert(await warm, 'the explicit room visit should warm its offline pack');
  assert(storage.has('/__non_room_ready'));
  assert.equal(await storage.get('/app.js').text(), 'current bytes', 'room pack cached stale app code');

  const request = (url, destination = 'script') => {
    let response;
    handlers.get('fetch')({
      request: { url, method: 'GET', destination, mode: destination === 'document' ? 'navigate' : 'cors',
        headers: new Headers() },
      respondWith: (promise) => { response = promise; },
    });
    return response;
  };
  assert.equal(request('https://fonts.googleapis.com/css2', 'style'), undefined,
    'the worker must leave font CSS to the browser');
  assert.equal(request('https://fonts.gstatic.com/thai.woff2', 'font'), undefined,
    'the worker must leave Thai font bytes to the browser');
  assert.equal(await (await request(origin + '/app.js')).text(), 'current bytes',
    'network-first app code must revalidate the HTTP cache');
  const missing = await request(origin + '/missing', 'document');
  assert.equal(missing.status, 404, 'online 404 must not be replaced with the room');
  network = 'offline';
  assert.equal(await (await request(origin + '/app.js')).text(), 'current bytes',
    'app code should still be available offline after a successful visit');

  storage.clear();
  network = 'online';
  legacy = true;
  missingRoomFile = true;
  handlers.get('install')({ waitUntil: promise => { install = promise; } });
  await assert.rejects(install, /room shell update incomplete/);
  assert(!storage.has('/__non_room_ready'), 'an incomplete upgrade must not advertise a cached room');
  assert.equal(await legacyCache.get('/vendor-three-0.160.0.js').clone().text(), 'legacy GL bytes');
  missingRoomFile = false;
  handlers.get('install')({ waitUntil: promise => { install = promise; } });
  await install;
  assert(storage.has('/__non_room_ready'));
  assert.equal(await storage.get('/vendor-three-0.160.0.js').text(), 'current bytes');
}

console.log(`service worker: ${CODE.size} code paths · ${SHELL.length} shell paths · revalidation, fonts, 404 and offline fallback pass`);
