# NON OS and the estate: next scopes for GPT‑6.2 Sol

Approval draft · 13 December 2026, Bangkok · baseline `48e4f34` / v4.68. This is a work order, not approval to change production. It supersedes the earlier plan as a list of **remaining** work; it does not reverse its preservation rules.

## What changed since the preview

- The checkout is clean at the same build reported by [production](https://nonarkara.org/version.json). In one read, the [public signals API](https://api.nonarkara.org/signals/v1) returned six rows marked fresh: air, flood, markets and three podcast shows. That is evidence of delivery at the time of the check, not independent verification of every value or continuous uptime. Do **not** rebuild these adapters from the old “not connected” brief.
- The room already parks off-screen. The IOC wall has its own animation again. The estate already has the 5,021-star catalogue, observer-based astronomy, moon phases, live shadows and the optional Detail ceiling. Protect these. The open performance question is what the phone **downloads and initializes**, and what frame pacing it sustains during movement.
- Confirmed parser defect: passing a synthetic water-level event dated **24 hours after** the feed timestamp to `floodAlert()` selected it for the past-day summary. The comparison bounds age on one side only. This was a local fixture, not an observed false public alert.
- Confirmed timer defect: in Chromium on the local v4.68 desk, starting the real countdown at 25:00 and advancing the browser clock five minutes with delayed callbacks produced **24:59**, not **20:00**. This simulates a suspension; it is not a physical phone sleep test. The code also defines a second work-to-break implementation. A separate no-WebGL run could not reach the visible Start control within 30 seconds; retest with and without clock instrumentation before attributing that to a product defect.
- `index.html` preloads Three and imports `app.js` on a named desk visit. Those files alone total **1,661,642 uncompressed bytes on disk**; not a network-transfer or timing claim. The current screenshot harness replaces selected files for “before,” not the entire dependency tree, and resets DPR to the ceiling before the still. It cannot establish sustained speed or fully isolate a lighting change.
- Four focused suites reran and passed: signals, mechanics, sky and render quality. No new whole-site visual clearance, full-suite result, hardware benchmark or security certification is implied.

## Approval menu

| Scope | Outcome | Dependency / effort | Recommendation |
|---|---|---|---|
| A — Truth at the desk | Correct alert windows; independent failure of each source | Independent · small | Approve first |
| B — A reliable focus session | Lock, resume and reload behave like one clock | Independent · medium | Approve with A |
| C — A desk that doesn't boot the estate | The first useful 2D actions work with the room bundle unavailable | After B identifies the timer owner · large; two checkpoints | Approve design/proof after A+B preview |
| D — A world that stays anchored | Protect the real sky, controls and vehicle perception across transitions | Can baseline now; repeat after C · medium | Next 3D priority |
| E — One architectural quality pilot | More legible depth in one real building, not more pixels everywhere | After reproducible captures and hardware baseline · medium | Approve one prototype only |

Effort is relative engineering complexity, not an elapsed-time promise. A and B are separate reviewable changes. No global framework migration, new provider credentials, replacement engine, push to main or production deploy is included.

## A. Make every system row earn what it says

**Files:** `worker/src/signals.js`, `worker/test-signals.mjs`, `desk-signals.js`; add a browser fixture for malformed/partial snapshots under `scripts/msh/`. Keep `/signals/v1` additive; no changes to the upstream systems.

1. Write the failing future-alert fixture before editing. Define the interval endpoints against the source's as-of time. Distinguish invalid timestamps, an incomplete list, a measured level and a forecast. Reject a bad window or label coverage unknown; never derive an all-clear from discarded evidence. Keep raised time separate from source health and last successful fetch.
2. Parse rows independently before updating the DOM. A market record lacking a valid moves array currently reaches an unguarded `.map()`. Feed in that record and verify valid air, flood and podcasts stay readable and clickable. Keep a valid last-known reading with its original time if refresh fails; differentiate absent data, stale data and offline status. Scope the first iteration to in-memory public summaries, not a new persistent data store.
3. Keep market percentages and provider attribution; mark session status only if the publisher supplies it. A 96-hour freshness threshold is not a market calendar. Keep the verified Spotify episode → publisher audio → archive fallback; do not label a show or an MP3 as a Spotify episode. Confirm upstream rights and meaning before adding fields or stronger claims.

**Acceptance:** future, boundary, capped, unknown and last-good fixtures; closed-weekend vs missing provider; mixed valid/invalid sources; no new HTML injection surface or arbitrary source URLs. Run Worker tests **and** the scheduled path under local workerd with isolated bindings and read-only fixtures. Browser proof in EN/TH/ZH, long names, offline and 200% text. Preview a good row and a deliberately broken sibling together. Rollback: old client reads the additive response; hold/revert the affected adapter without deleting its last good data.

## B. Make Focus measure elapsed time

**Files:** extract a small `focus-session.js` from timer responsibilities in `app.js`; reuse the existing buttons and ritual. Add `test-focus-session.mjs`, one browser journey and SW registration for any new served module.

1. Trace Start, Pause, Skip, Reset, hold-to-exit, gallery timer and focus-minute accounting. Do not merge unrelated gallery behavior. Specify one owner for each phase and completion, not just one function that paints the timer.
2. Use a deadline for a running phase and a remaining duration for a paused one. Intervals repaint; they do not advance time. Persist only minimal device-local state sufficient to restore a user-started session. Validate schema, bound impossible values and reconcile on visibility, reload and a second tab. No notes, agenda, analytics or background notifications.
3. **Proposed product rule for approval:** if focus ends while the phone is asleep, credit the completed work phase once and offer the existing next step on return. Do not silently run several imaginary sessions overnight. Pausing stops elapsed time; reload never starts a session that wasn't running.

**Acceptance:** a 25:00 session with five elapsed minutes and only one timer callback reads about 20:00, not 24:59. Test sleep across a boundary, refresh, two tabs, manual pause/resume, interrupted hold, corrupt storage and storage denied. One completion → one credit/ritual. Demonstrate a fast-forwarded local preview; ask Non to lock and unlock a real phone before claiming device verification. Rollback: version the local state, ignore unknown versions safely; do not clear other preferences.

## C. Stop loading the world for a desk visit

**Files:** `boot.js`, `desk.js`, `index.html`, `app.js`, `sw.js`, new small desk action module(s) only where the dependency trace justifies them; `test-plan.mjs`, `test-sw.mjs`, `scripts/msh/astra-preview.mjs` and return-visit proof.

**C1 — inventory and first vertical slice:** run guest, explicit host desk, IOC and returning/offline traces with the same cold-cache profile. Record compressed transfer, JS evaluation, canvas/context creation, and time to a *working* Focus button, note, project link and first room movement. Make a table of each control, event owner, storage, visibility and offline dependency. Move one complete desk action before changing entrypoints. If substantially more shared ownership is discovered, show the revised cut before continuing.

**C2 — switch the entrypoints:** load the estate on a real room entry, not a viewport guess. Keep the public guest room eager where appropriate. Handle duplicate taps, failed imports and retry, room → desk while loading, back navigation and state restoration. Audit SW precache as well as HTML preload; document exactly what a first-ever offline room can and cannot promise. Preserve the cached, previously visited world. Keep IOC's own loop, user-started audio and timer independent.

**Acceptance:** block the Three module on a fresh direct desk visit: Focus, note, settings, source links and the private agenda's unconfigured state remain usable. Network trace with SW enabled shows no unnecessary room bootstrap on that path; entering Room performs one init. Guest room, no-WebGL PLAN, IOC animation, offline revisit and audio seeking must remain working. Compare medians over five cold runs on the same profile; report bytes and wait time, not just Lighthouse scores. Feature-switch the new loader for preview; revert the entrypoint before undoing shared modules if the guest route regresses.

## D. Protect the location-based sky and make travel predictable

**Files:** begin with tests and browser journeys against `astronomy.js`, `sky.js`, `ground.js`, `app.js`, `walk.js`, `look.js`, `drive.js`, `vision.js`, `autopilot.js`, `cv-overlay.js`. Edit a runtime module only for a reproduced defect. Split astronomy and movement repairs into separate commits.

- **Observer journey:** at a fixed UTC instant, test Bangkok, Sydney and a second longitude at the same latitude. Compare named catalogue stars against frozen reference positions independent of the renderer; verify position on the dome, twilight visibility, lunar phase/orientation within the documented model, and changes after advancing the clock. Protect all 5,021 entries, not a requirement that all be visible above every horizon. Test denied permission, manual Sun Study → Live, and a location change after the sky has already loaded. The same observer/time must drive Sun, Moon, shadow and map. Never force location access on entry.
- **Privacy:** record *which services receive what precision* after the user opts in. The star transform is local, but weather uses rounded coordinates and map tile requests reveal an area. Do not describe the whole location feature as offline/private without that qualification. No recording real visitor coordinates in benchmark output; synthetic locations suffice.
- **Movement journey:** Walk → look up → look down → walk through Farnsworth → enter truck at Savoye → drive → return to desk and re-enter. Repeat with touch cancellation, keyboard, reduced motion and app backgrounding. Specify ownership on each transition: no stuck axes, stolen heading, duplicate loops or movement while parked. For the truck, use a deterministic obstacle at a known distance; compare windshield boxes with the visible object through steering and DPR changes, braking and manual takeover. Label it **simulated perception**, not physical-camera recognition.

**Acceptance:** fixed-location night screenshots, denied-location fallback, noon and twilight controls, an uninterrupted touch/keyboard trace, and a deliberately wrong longitude/offset that the new gate catches. Keep GPS permission copy, language, actor pose and trigger boundaries stable. A passing 3D math test alone is not proof of a rendered night sky.

## E. Improve one model where people can see the difference

**Files:** `scripts/msh/astra-preview.mjs` or a companion quality harness first. Then, only for the chosen pilot, `savoye.js`, `tools/export-building.mjs`, bake tooling, one optional asset and its budget test. Benchmark `render-quality.js` and `world-lighting.js`; don't change both material and quality policy in the same comparison.

1. Compare complete pinned builds at identical camera, clock, viewport, weather and content; use the same DPR first. Keep **peak-quality stills** separate from **adaptive motion**. Never reset the controller before the motion measurement. Use three warm traces on named hardware, report settled buffer size, p50/p95, stalls, draw calls and room-entry wait. Include a real mid-range phone and a named high-density desktop; software WebGL is functional evidence only.
2. Pilot **underside light on the Savoye slab between the pilotis**. This is the part that was not solved by the rejected flat ground shadow. Derive the bake from the same procedural geometry as collision, retain the live sun and lighting credit, and compare a matching underside crop with the whole building at noon, 16:00 and 17:00. Keep the current scene as fallback on missing texture or low memory.
3. **Keep only if** an independent reviewer can identify the improvement at normal viewing size, there are no low-sun stripes or doubled sun shadows, first-load 3D asset bytes are unchanged and the optional asset is ≤250 KB. Proposed motion budgets: p95 ≤33 ms on the reference phone, ≤20 ms on the capable desktop and no >10% regression against its same-device baseline. If the baseline misses, address the measured bottleneck or keep the pilot disabled. No global DPR increase, new engine, major asset library or building replacement.

## Delivery and authority

Each approved slice ends with: a clean baseline; a failing case on the old behavior; focused tests; root + Worker suite on the final tree; scoped, reversible diffs; and a local preview with before/after evidence. For visual work include 390×844, tablet, desktop, enlarged text, Thai/Chinese, an independent reviewer, and the spatial gate with proof that it measured the right surface. Preserve existing maps, HUDs, Star/Sun Study, IOC, archive, audio, project links, languages and house style. No file shrinks by >30% without owner approval.

Separate decision after preview: **ship this slice**. Only then use the normal staged Worker/Pages release, verify hashes, production response semantics and returning-phone behavior, and retain prior revisions for rollback. Do not edit upstream products, change Cloudflare permissions, rotate secrets, publish private agenda data or widen scope to “fix everything.” If a contract, permission, physical device or owner choice is missing, report the gap; don't substitute a green mock.

**Suggested approval:** “Sol 6.2: implement A and B locally with the proposed wake-up rule; show the failure and the fix for each. Do not ship. Return C1 as the next decision.”
