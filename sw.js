/**
 * NON OS · Service Worker
 *
 * Bump CACHE_VERSION in the same commit as any change to index.html,
 * styles.css, app.js or mixedtape.html. The fetch handler is cache-first
 * for media; app code and documents revalidate before using offline copies.
 */

const CACHE_VERSION = 'non-2026-12-31-v4.80';
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`;

// The app's own code. These are always revalidated when online so a
// deploy is visible on the next load, not the load after the load after.
const CODE = new Set([
  '/', '/index.html', '/mixedtape',
  '/styles.css', '/app.js', '/boot.js', '/desk.js', '/agenda.js', '/agenda-model.js', '/common.js', '/discover.js', '/sky.js', '/ground.js',
  '/desk-read.js',                     // what the desk's numbers say
  '/desk-signals.js',                  // public desk signals, not their live response
  '/focus-session.js',                 // local deadline/phase state
  '/focus-ui.js',                      // the desk's standalone Focus controls
  '/smaciti.js',                       // สมาธิ: the one control that puts the screen down
  '/quiet.js',                         // the estate at rest: the sign, the picture, the water
  '/entry.js', '/desk-actions.js',      // desk/room routing and shared actions
  '/entrance.css',                    // the door's own type and colour — it is not in styles.css
  '/vendor-three-0.160.0.js',         // upstream's own three.module.min.js; pinned by name, but still the app's own code
  '/vendor-qrcode-1.4.4.js',          // the contact card's QR; self-hosted, see index.html
  '/starcat.js',                      // 5,021 real stars, fetched on the first look up
  '/citymass.js',                     // the city massing — the buildings under the plate
  '/city-model.js',                   // and the module that draws them
  '/constellations.js',               // the eighty-eight Modern figures — same rule
  '/fonts.js',                       // asks for the webfonts without holding the page
  '/render-quality.js',
  '/world-lighting.js', '/water.js',
  '/sun-study.js',                    // the sun-path chart and the dial
  '/pavilion.js', '/glasshouse.js', '/savoye.js', '/farnsworth.js', '/fallingwater.js', '/bake-shade.js',
  '/walk.js', '/daylight.js', '/astronomy.js', '/world.js', '/poems.js', '/starlore.js', '/look.js', '/skyview.js', '/pool.js', '/interiors.js',
  '/yard.js', '/drive.js', '/arcade.js', '/exhibit.js', '/balls.js',
  '/glb-lite.js',                    // idle-only static prop loader; not precached
  // The truck's brain (23 Oct 2026). These MUST be here: a module that the
  // service worker does not know about is a module it answers 404 for,
  // and app.js imports all of them at once — so one missing entry here
  // is a site that does not boot at all.
  '/vision.js',                      // the detector: closed vocabulary, confidence
  '/autopilot.js',                   // the Intelligent Driver Model, driving itself
  '/cv-overlay.js',                  // the boxes, the names, the percentages
  '/side-cam.js',                    // the two flank cameras
  '/props.js',                       // the things the cameras can see
  '/rng.js',                         // seedable noise, for both of the above
  '/ioc.js',                         // the IOC wall
  '/crt.js',                         // the signal on the wall
  // Must be network-first or the staleness check reads a stale answer
  // about staleness, which is a very good way to never fix anything.
  '/version.json',
  '/heal',
  // Podcast archive (18 Oct 2026): data + code must not stick in the runtime cache.
  '/podcast-archive/archive.json', '/podcast-archive/archive.js',
]);

const SHELL = [
  '/',
  '/index.html',
  // The record. Pages serves mixedtape.html at /mixedtape and 308s the
  // .html form to it, so /mixedtape is the only path worth a cache
  // entry — /music and /mixtape 301 here (see _redirects).
  '/mixedtape',
  '/styles.css',                    // v2: extracted from inline
  '/entrance.css',                  // the door's own type and colour
  '/fonts.js',
  '/boot.js',                       // the theme and the view, before the first paint
  '/desk.js',                       // the NON OS as a document — no 3D code
  '/desk-read.js', '/astronomy.js',  // the desk's readings, and where the sun is
  '/desk-signals.js',               // host summary and offline states
  '/focus-session.js',              // Focus also works from the offline shell
  '/focus-ui.js',                   // the offline shell must wire Focus
  '/smaciti.js',                    // สมาธิ, on every desk
  '/common.js',                     // the words, the data, the theme
  '/ioc.js',                        // the IOC wall
  '/manifest.webmanifest',
  '/icon.svg',
  '/apple-touch-icon.png',
  '/icon-192.png',
  '/icon-512.png',
  '/og.png',
  '/og.svg',
  '/cv.pdf',
  '/art-manifest.json',
  '/vendor-qrcode-1.4.4.js',
  '/portraits/01-speaker.jpg',
  '/portraits/02-depa.jpg',
  '/portraits/03-asean.jpg',
  '/portraits/04-roundtable.jpg',
  '/portraits/total-domination.jpg',
  '/portraits/p-01-formal-2024.jpg',
  '/portraits/p-02-formal-2026.jpg',
  '/portraits/p-03-formal-alt.jpg',
  '/portraits/p-04-john-wick.jpg',
  '/portraits/p-05-blue-suit-window.jpg',
  '/portraits/p-06-leap-east-2026.jpg',
  '/portraits/p-07-civil-service.jpg',
  '/city-photos/bangkok.jpg',
  '/city-photos/london.jpg',
  '/city-photos/tokyo.jpg',
  '/city-photos/new-york.jpg',
  '/city-photos/sydney.jpg',
  '/entry.js', '/desk-actions.js', '/agenda.js', '/agenda-model.js',
];

// Only an explicit legacy/room boot or a worker upgrade of a cached estate
// may fetch this graph. The lightweight desk never requests it.
const ROOM_SHELL = [
  '/app.js',                        // v2: extracted from inline
  '/render-quality.js',             // adaptive DPR + frame pacing
  '/world-lighting.js',              // real sun position + adaptive soft shadows
  '/water.js',                      // the pools that mirror the Pavilion
  '/discover.js',                   // pavilion discovery counter
  '/quiet.js',                      // the sign, the picture, the water, the rest
  '/sky.js',                        // the planetarium — must work offline
  '/starcat.js',                    // 5,021 real stars — the sky, offline
  '/constellations.js',             // the figures on those stars — offline too
  '/pavilion.js',                   // the Barcelona plan
  '/glasshouse.js',                 // New Canaan, 1949
  '/savoye.js',                     // Poissy, 1931
  '/farnsworth.js',                 // Plano, 1951
  '/bake-shade.js',                 // lays the baked ground light under a building
  '/fallingwater.js',               // Bear Run, 1935
  '/walk.js',                       // first-person movement
  '/daylight.js',                   // sun, weather, rain
  '/world.js',                      // procedural mountain horizon
  '/poems.js',                      // the wall, one day at a time
  '/starlore.js',                   // what the constellations mean
  '/look.js',                       // the one owner of the camera
  '/skyview.js',                    // the device as a window on the sky
  '/pool.js',                       // the world, reflected in the water
  '/interiors.js',                  // the furniture that IS the plan
  '/yard.js',                       // paths, pitch, court, the shooting games
  '/balls.js',                      // the ball you carry, and the shootout
  '/drive.js',                      // the Cybertruck, and the driving of it
  '/vision.js',                     // the detector: closed vocabulary, confidence
  '/autopilot.js',                  // the Intelligent Driver Model, driving itself
  '/cv-overlay.js',                 // the boxes, the names, the percentages
  '/side-cam.js',                   // the two flank cameras
  '/props.js',                      // the things the cameras can see
  '/rng.js',                        // seedable noise
  '/crt.js',                        // the signal on the wall
  '/arcade.js',                     // kiosks in the Glass House
  '/exhibit.js',                    // the Bangkok Room on Savoye's living floor
  '/ground.js',                     // the satellite floor (tiles need network)
  '/vendor-three-0.160.0.js',      // pinned by name, but still the app's own code
];

// Music is NOT precached: ten tracks are 52MB, and installing the app
// used to pull all of them down on first visit — on mobile data, for a
// visitor who may never open the mixtape. Tracks are cache-first at
// runtime instead, so each one is kept after its first play.

const ROOM_READY = '/__non_room_ready';
let roomWarming = null;

async function cacheFiles(cache, urls) {
  const results = await Promise.all(urls.map(async (url) => {
    try {
      if (await cache.match(url)) return true;
      const request = new Request(url, {
        mode: 'same-origin',
        cache: CODE.has(url) ? 'no-cache' : 'default',
      });
      const response = await fetch(request);
      if (!response?.ok) return false;
      await cache.put(url, response.clone());
      return true;
    } catch { return false; }
  }));
  return results.every(Boolean);
}

function warmRoom(cache) {
  roomWarming ??= (async () => {
    if (await cache.match(ROOM_READY)) return true;
    const complete = await cacheFiles(cache, ROOM_SHELL);
    if (complete) await cache.put(ROOM_READY, new Response('ready'));
    return complete;
  })().finally(() => { roomWarming = null; });
  return roomWarming;
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_VERSION);
    await cacheFiles(cache, SHELL);
    // A legacy install precached the room whether used or not. Treat an
    // existing legacy GL bundle as a prior offline entitlement once; do
    // not mix old room files with the new script graph when upgrading.
    const prior = (await caches.keys()).filter(k => k.startsWith('non-') && k !== CACHE_VERSION && !k.endsWith('-runtime'));
    for (const name of prior) {
      const old = await caches.open(name);
      if (await old.match(ROOM_READY) || await old.match('/vendor-three-0.160.0.js')) {
        if (!(await warmRoom(cache))) throw new Error('room shell update incomplete');
        break;
      }
    }
    self.skipWaiting();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data?.type !== 'NON_WARM_ROOM' || !event.source?.url) return;
  if (new URL(event.source.url).origin !== self.location.origin) return;
  const task = caches.open(CACHE_VERSION).then(warmRoom);
  event.waitUntil(task);
  const reply = event.ports?.[0];
  if (reply) event.waitUntil(task.then(ready => reply.postMessage({ ready })));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(k => k !== CACHE_VERSION && k !== RUNTIME_CACHE)
      .map(k => caches.delete(k))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // The desk machine. Its answers are a private day. This worker does
  // not store them and does not answer for them.
  if (url.hostname.endsWith('.local')) return;

  // Audio and range requests go straight to the network, never the cache:
  // media elements ask for byte ranges, and a 206 Partial Content response
  // makes cache.put() reject (podcast archive, 18 Oct 2026).
  // Podcast host only: the site's own /music/track-NN.mp3 stay cache-first (warmMusic keeps them offline).
  if (url.hostname === 'api.nonarkara.org' && (req.destination === 'audio' || req.destination === 'video' ||
      req.headers.has('range') || /\.(mp3|m4a|aac|wav|ogg|opus)$/i.test(url.pathname))) return;

  if (url.hostname === 'api.nonarkara.org') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        if (fresh && fresh.status === 200) {
          const cache = await caches.open(RUNTIME_CACHE);
          cache.put(req, fresh.clone()).catch(() => {});
        }
        return fresh;
      } catch (e) {
        const cached = await caches.match(req);
        if (cached) return cached;
        return new Response('{"sites":{}}', { headers: { 'content-type': 'application/json' } });
      }
    })());
    return;
  }

  // The code of the app is network-first; everything else is cache-first.
  //
  // This used to be cache-first for all same-origin requests, and app.js
  // was served from cache with no revalidation at all. The effect: after
  // a deploy, a returning visitor kept running the OLD app.js until a new
  // service worker activated — and sw.js itself is edge-cached for four
  // hours. So a shipped change could be invisible for hours on the one
  // browser that mattered, while curl showed the new build live. That is
  // exactly how you conclude "none of the work was committed."
  //
  // Network-first here costs one conditional request per file when online
  // and changes nothing offline: the cache is still written on every
  // success and still answers the moment the network fails.
  if (url.origin === self.location.origin) {
    const isCode = CODE.has(url.pathname) || req.destination === 'document';
    event.respondWith((async () => {
      if (isCode) {
        try {
          // A fetch with the default cache mode can still return four-hour-old
          // bytes from the browser's HTTP cache, even before Cache Storage.
          const fresh = await fetch(req, { cache: 'no-cache' });
          if (fresh.status === 200) {
            const cache = await caches.open(CACHE_VERSION);
            cache.put(req, fresh.clone()).catch(() => {});
          }
          // The server answered, so its answer stands: a 404 is the 404 page,
          // not the homepage shell. Only a dead network falls back to cache.
          if (fresh.status < 500) return fresh;
        } catch (e) { /* offline — fall through to cache */ }
        const cachedCode = await caches.match(req);
        if (cachedCode) return cachedCode;
        if (req.mode === 'navigate') {
          const shell = await caches.match('/');
          if (shell) return shell;
        }
        return fetch(req, { cache: 'no-cache' });
      }

      const cached = await caches.match(req);
      if (cached) {
        return cached;
      }
      try {
        const fresh = await fetch(req);
        if (fresh && fresh.status === 200) {
          const cache = await caches.open(RUNTIME_CACHE);
          cache.put(req, fresh.clone()).catch(() => {});
        }
        return fresh;
      } catch (e) {
        if (req.mode === 'navigate') {
          const shell = await caches.match('/');
          if (shell) return shell;
        }
        throw e;
      }
    })());
    return;
  }

  // Every other origin (Google Fonts, the analytics beacon, open data APIs)
  // is left to the browser. The worker's own fetch() obeys the CSP served
  // with sw.js, whose connect-src does not name the font hosts, so a CDN
  // branch here could only fail: since it was added, every returning
  // visitor lost the webfonts. The browser's HTTP cache keeps them instead.
});
