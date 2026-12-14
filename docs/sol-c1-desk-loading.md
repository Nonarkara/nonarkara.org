# C1 approval brief: make Focus independent of the room

13 December 2026 · C1 implemented locally on the A+B preview tree · production loader unchanged.

Give the desk's first useful action its own startup path. **Prove it by blocking Three, not by hiding the canvas.** A and B repair the public signal summaries and the device-local Focus clock. They do not make the host desk independent of the large room module. The no-WebGL shadow crash found during B is an example of the cost of that coupling.

| Control | Current owner | C1 disposition |
|---|---|---|
| View and mode | early `boot.js`; later `app.js` | Record both decisions and identify the first actor that can safely own a named route. Do not turn the guest door into the desk. |
| Public source rows | `desk-signals.js` via `desk.js` | Already decoupled from the WebGL loop; leave the feed API and data semantics alone. |
| Focus | `focus-session.js` model; UI/hold/ritual still wired by `app.js` | Move one complete vertical slice: open, start, pause, visible clock, restore and completion, with 2D and room callers sharing one lifecycle. |
| Notes, project actions, music, palette | markup/desk entries delegate to `app.js` | Inventory only in C1. Leaving these half-extracted would make the eventual split look safer than it is. |
| Agenda and IOC | separate document data; IOC canvas still coordinated by app | Inventory load/ownership and verify they remain independent of a stopped room loop. Never copy private agenda into diagnostics. |

First, record network bytes (transferred and decoded separately), script evaluation, context creation and time to an **actually working** Focus click on cold named Host, Guest, IOC and returning/offline paths. One machine/profile, five cold samples. After the first vertical slice, block the room module at the network layer and run the real Focus journey from the desk, including a stored session started in the room. Assert no duplicate handlers when the room later arrives. Audit the service-worker module list; print the route and underlying build in the receipt. Do not interpret a successful fallback as a passing guest room.

Smallest review unit: dependency inventory, one shared Focus binding, one blocked-room fixture, matching screenshots and before/after waterfall evidence. If Focus still needs unrelated audio, agenda or gallery code after tracing the ritual, bring the dependency cut back for review instead of silently increasing scope. **No production loader flip, deployment or engine upgrade in C1.** Then ask separately for C2 (production entrypoint split) with the evidence.

## C1 result

`desk.js` and `app.js` now consume the same `focus-ui.js` module. The pure deadline/storage model stays in `focus-session.js`. The shared module owns the Focus button bindings, keyboard entry, quotes, overlay, hold-to-exit, lifecycle and three Focus readouts. The gallery imports the exit ritual without the Focus module importing any gallery code. The HTML entrypoints and Three preload are unchanged; the new module is registered in both service-worker code and shell lists.

The blocked-room test holds **both** `app.js` and Three in Chromium. On the untouched A+B snapshot, the desk button did not open Focus. On C1 it opened, read **20:00** from a running session started in the visible room, and paused before either held request finished. The context had no renderer or room-ready marker. After release, each entry button and the toggle had one listener, and the room resumed the same paused record. In a separate context, a real local service worker served both Focus modules on an offline desk revisit and preserved the deadline.

Evidence: `.msh-c1/focus-boundary.json` (includes app SHA-256 to distinguish the local v4.69 trees), matching screenshots with both room requests held, and `.msh-c1/waterfall-{before,after}.json`. Reproduce with `scripts/msh/c1-focus-boundary.mjs` and `scripts/msh/c1-waterfall.mjs`. Independent review passed the 390 px local preview for visual preservation and dependency separation; it does not certify physical-phone performance.

| 390×844 local Chrome, five samples per path | Before | C1 |
|---|---:|---:|
| Cold named desk: first Focus opens, Start also exercised | 338 ms | 184 ms |
| Cold named desk: JS transferred (including headers; uncompressed loopback) | 2,218,906 B | 2,219,172 B |
| Cold named desk: decoded JS | 2,205,406 B | 2,205,372 B |
| Cold named desk: WebGL context calls | 4 | 4 |
| Cold guest room: first verified movement | 669 ms | 483 ms |
| Cold IOC: expected wall initialized | 404 ms | 257 ms |
| Returning desk, same HTTP cache: first Focus opens | 335 ms | 122 ms |

Medians describe this machine and run, not a real-phone speedup or a guarantee. Guest and IOC rows are preservation checks, not performance benefits attributed to the extraction. Script and resource details are in the receipts; do not interpret the returning navigation's raw script-duration delta as a CPU measurement. Real offline behavior was checked separately from the matched HTTP waterfalls.

The repository's tracked `origin/main` advanced to `0e2f96e` (IOC imagery) while the local C1 tree was being exercised. That revision touches the shared files and is **not** in either measured snapshot. Keep its images and display changes when integrating; re-run the same route evidence against the reconciled candidate before promotion.

## Next decision: C2

Recommended: approve **only the explicit named host-desk route** for the first lazy-load rollout. Leave guest/default and IOC startup unchanged. Inventory and move the essential uncoupled desk actions (note, project links, settings) before removing its room preload. One lightweight router must record a room request, load once, handle retry/cancellation, and preserve URL/Back behavior. Revisit the SW installation policy so a clean named desk visit does not download the estate through precache; a previously explored room remains available offline. Publish an old/new compatibility and rollback plan before touching production. **Gate:** on a fresh named desk visit, Focus and the other agreed 2D actions work even under a hard block, and the network trace records **no room module request at all** until Enter Room is chosen.
