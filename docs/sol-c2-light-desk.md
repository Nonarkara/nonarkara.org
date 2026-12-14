# C2: lightweight NON OS route

13 December 2026 · local v4.70 candidate · opt-in only; no production change.

## Try it

`/?host&view=plan&desk=light` opens the lightweight desk. The existing `/?host&view=plan`, guest room/door and IOC stay on the classic app. **Full desk** exits the opt-in on the same origin. Legacy tools such as the gallery, in-desk music player, fleet and original market board offer that link when selected rather than loading the estate behind the reader's back or pretending their data is available.

The lightweight path keeps the existing Focus controller, signals, private agenda wiring and local document surfaces. The shared note pad, theme/language controls and project visit/QR dialog are usable without the room module. Notes still save to device first and attempt the same capture endpoint only when the user clicks Save. Failed sends say that they were not sent; there is no promised automatic retry. Classic and lightweight routes use the same device storage.

## Routing, caching and rollback

- Only an explicit host and plan view with `desk=light` skips the app graph. The guard is in `boot.js`, which also decides whether to add a Three preload; `entry.js` awaits the existing eager app on all other routes. Enter Room navigates to a new room document. Browser Back returns to the exact opt-in URL, and Back/Forward Cache restores an enabled Enter button. If the room module fails, the recovery shows Retry and a link back to the lightweight desk; a fresh navigation can retry a failed ES module fetch. First-time offline entry is declined in place.
- The service worker installs a desk shell without room scripts. A loaded classic/room document explicitly asks the worker to complete the matching room pack. It advertises offline readiness only once all the pack files are present. A visited room remains reopenable offline. Uncached external layers such as live map tiles still need a network connection.
- On an upgrade from a legacy cache that already contains the room, the new worker warms **the new** room pack before claiming clients. A failed required room fetch aborts the install rather than substituting old code into the new graph. The legacy worker remains available for retry. The cold zero-request gate is for a clean worker and cache, not an old service worker that already precaches the entire estate.
- Roll back the user route with Full desk; keep the default classic until the remainder of the tool inventory is resolved. For deployment rollback, stage the previous coherent Pages/worker pair and verify old and new return visitors. No data store or upstream API change is required. The local A+B/C1/C2 tree is behind the upstream IOC imagery commit `0e2f96e`; reconcile its shared files before any production promotion. A firmware-like cache upgrade or a new API permission is not implied by this preview.

## Evidence

`node scripts/msh/c2-light-desk.mjs` launches Chromium with a real service worker on an isolated loopback origin. The fresh named desk had **zero room-code requests and no room files in Cache Storage** through opening Focus, saving a fixture note, opening a project QR, and switching language and theme. At this test point page-side resource timing reported about **147 kB decoded local JS** (the earlier C1 classic desk reported about **2.2 MB** under its local profile); this is not a CDN bandwidth estimate or a physical-phone timing claim.

The browser journey also verifies a first offline visit to the room is declined, an online room actually renders, Back returns to the exact desk route, the warmed room renders offline, and a hard-blocked room module returns to a working lightweight desk. The Focus deadline is kept throughout. Note submission is blocked from contacting production by the fixture. Captures at 390, 1024 and 1440 and `.msh-c2/c2-receipt.json` preserve separately measured geometry and network/cache checks. `test-sw.mjs` also exercises a legacy cache, a failed warm upgrade, retry and the explicit warm message.

## Before making it default

Preserve the remaining full-desk tools without forcing the room into memory: extract the legacy document actions in small slices, or get explicit agreement on which tools the lightweight desk should hand off. Re-run guest, IOC, offline room, audio/range and all three languages on the reconciled release candidate. Obtain a separate production decision; completing this local test is not approval to deploy.
