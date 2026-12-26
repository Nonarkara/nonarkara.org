
## 2026-08-11 · UI clicks leaked into the 3D scene through a window-level raycast listener
- **What went wrong:** `onClick` (the raycast dispatcher) listened on `window`, so every HTML button's click also fired a ray into the scene at that screen position. Tapping "enter the pavilion" opened the portrait share sheet — the ray went through the door button into the poster wall behind it.
- **Correct behaviour:** a window-level scene-click listener must first check `e.target === renderer.domElement`. Only taps that BEGIN on the canvas may raycast; anything else is UI and already has its own handler.
- **How to recognise:** any `window.addEventListener('click'/'touchend', sceneHandler)` in a page that also has HTML chrome over the canvas. If a modal "opens itself" right after a UI tap, suspect this first.

## 2026-08-11 · Fixed-position HUD chips each hardcoding the same corner
- **What went wrong:** WALK and FOCUS both defaulted `.hud-chip`'s `top/right` and sat exactly on top of each other in host mode; the lang chip landed on the version stamp; the hint ran through the joystick ring. Nobody had measured the phone top strip as one composition.
- **Correct behaviour:** a rail of fixed chips is a COLUMN — declare every occupant's row in one place in the CSS, with a comment mapping the rows. Then measure with real mobile emulation (CDP `Emulation.setDeviceMetricsOverride`, `mobile: true`) and assert zero rect intersections between all HUD pairs.
- **How to recognise:** more than one element sharing `position: fixed` + the same corner offsets; any new chip added "next to" existing ones without a declared row.

## 2026-08-11 · Multi-terrace floor patches must rise in approach order under FLOOR_STEP
- **What went wrong:** Farnsworth’s hi-steps between the lower terrace and the upper tray were indexed from the north (low z). The first riser off the lower deck jumped 0.85m; walk.js `FLOOR_STEP` is 0.55m, so the climber stayed on grass and walked under the house at y=0.
- **Correct behaviour:** order step patches in the direction the walker approaches. Each consecutive rise must be ≤ `FLOOR_STEP`. For a south→north climb, i=0 is the high-z riser.
- **How to recognise:** a walk test that ends at `floorY=0` under a lifted tray, or any gap flight whose first sample from the approach side jumps more than ~0.55m.

## 2026-08-11 · Flat floor patches swallowed rising stairs (walk.js arbitration asymmetry)
- **What went wrong:** the sticky floor patch only re-arbitrated when the CURRENT patch descended. On flat ground (Fallingwater's streambed) the walker strolled straight under the hatch stair — the rising patch never won, so the stair was climbable top-down but not bottom-up.
- **Correct behaviour:** while the sticky patch is flat-or-rising, scan for another patch that is genuinely higher (> 2cm) and still within FLOOR_STEP of the current floor — that is a climb; take it. Symmetric to the existing descend-switch.
- **How to recognise:** any walkable slope that works in one direction only; a walker whose floorY never changes while crossing a stair's footprint.

## 2026-08-11 · Teleporting into a collider bricks the walker
- **What went wrong:** teleport() placed the walker wherever asked; inside a solid, per-axis collision zeroes velocity on both axes forever — stuck until reload, no visible cause.
- **Correct behaviour:** teleport depenetrates — if the target is blocked, spiral-search (12 directions × 0.5m rings, up to 4m) for the nearest open point.
- **How to recognise:** pos frozen, vel zeroed every frame, keys held; any teleport/travel API without a blocked-target check.

## 2026-08-11 · Gyro zeroed on its first sample, which arrives before the user is holding the phone
- **What went wrong:** `deviceorientation` calibration captured `gyroBetaZero` from the FIRST event, which fires the instant permission is granted — phone flat on a table or mid-pickup. Neutral ≈ 0° meant every natural hold (beta 60–80°) read as a 70° upward tilt: the user could only see the horizon by holding the phone parallel to the floor, and nothing ever re-zeroed.
- **Correct behaviour:** neutral is a KNOWN human constant (72° = how people hold phones), not whatever arrived first. Only accept a first-sample calibration if it is plausibly a hold (30–110°). Always ship an explicit recentre control. Clamp the gyro's contribution (±40°) so it can never pin the camera and the finger always has somewhere to go.
- **How to recognise:** any absolute-sensor input calibrated on first sample; symptom is "I have to hold the device in an unnatural position to use it."

## 2026-08-11 · A control that only exists in one mode is a control that doesn't exist
- **What went wrong:** the touch thumbstick was created and `.in`-classed only inside `setWalk(true)`. A phone visitor arrived in the room with no visible way to move until they guessed the WALK chip; and entering the truck (`WALK.enabled = false`) removed the stick, making the truck enterable but undrivable on the only device where it mattered.
- **Correct behaviour:** the primary movement control exists from the start on touch devices; touching it IS the request to move. Modes that suspend a system must not delete its UI — freeze the system (stop calling update) and let the other consumer read the same input.
- **How to recognise:** UI created inside a mode-enter branch; any `enabled = false` that also hides an input surface.

## 2026-08-11 · Ball games: three physics invariants that each looked like a different bug
- **What went wrong:** (1) a shot launched from the player's own position was re-picked-up on the next frame and hovered in front of them; (2) a solved parabola aimed AT a goal plane stops 0cm short of crossing it, and one aimed below a hoop crosses rim height 1.2m downrange; (3) the launch solve ignored the air drag the integrator applied, undershooting ~7% — invisible close in, a guaranteed miss at 20m.
- **Correct behaviour:** release cooldown after a shot; aim BEYOND a crossing plane and EXACTLY at a ring (with T forced past the apex so arrival is descending); and the solve must model whatever drag the step applies — `v₀ = dx·k/(1−e^(−kT))`.
- **How to recognise:** projectile that never leaves the hand, shots that visually pass through a target without scoring, or misses that scale with distance. Test by integrating the real step function, never a drag-free closed form.

## 2026-08-11 · Villa Savoye's ramp is straight; the SPIRAL is the separate stair
- **What went wrong:** an agent rewrote Savoye's straight 4-flight axial ramp as a single helix, describing it as "what Le Corbusier actually built," and deleted the working switchback geometry (11 floor patches → 3) plus its tests. Corbusier built a straight, centrally-aligned, double-flight ramp AND a tight spiral staircase beside it — the pairing (slow ceremonial vs fast utilitarian) is the argument of the building. Conflating them replaces a correct feature with a wrong one.
- **Correct behaviour:** check a named architectural claim against a source before rewriting geometry around it, especially when the rewrite deletes tested code. When an agent's usability complaint is fair but its diagnosis is wrong, keep the complaint and fix the real cause — here: restore the ramp, and add the spiral stair that was missing, which gives the fast route the complaint was actually asking for.
- **How to recognise:** a commit that justifies deleting a feature with "this is what X really is"; a large drop in test-covered surface (patches/colliders) framed as simplification.

## 2026-08-11 · A wrapper that drops an argument is invisible in a module test and total in the scene
- **What went wrong:** extending the floor-patch protocol to `heightAt(x, z, curY)` let a helical stair answer for the lap the walker is on. It passed its module test perfectly and stalled after exactly one turn in the live scene: the per-building origin-offset wrapper was `(x, z) => f.heightAt(x - o.x, z - o.z)` — the third argument never arrived, so the helix always answered for lap 0.
- **Correct behaviour:** when widening a callback protocol, grep every wrapper/adapter for the old arity and forward the new parameter. Module tests call the patch directly and therefore cannot see a lossy wrapper — the check has to run in the assembled scene.
- **How to recognise:** behaviour that is correct in isolation and wrong in situ; any `(a, b) => f(a', b')` forwarding layer near a protocol you just extended.

## 2026-11-30 · A service worker's fetch() obeys the CSP served with sw.js
- **What went wrong:** the worker intercepted Google Fonts and jsDelivr and re-fetched them with `mode: 'no-cors'`. The sw.js CSP's `connect-src` did not name those hosts, so every such fetch failed; and a forced no-cors reply to a CORS request (font files, a script with `integrity`) is refused anyway. First visits (no worker yet) were perfect; every returning visitor lost all webfonts and the contact card's QR. Green suites, green spatial gate, for months.
- **Correct behaviour:** a worker only intercepts hosts its own `connect-src` allows, and never overrides a request's mode. Everything else is left to the browser. `test-sw.mjs` now checks every `url.hostname === '…'` the worker names against `connect-src`.
- **How to recognise:** a defect that only appears on the second load. Probe first visit AND two reloads in a real browser over HTTPS (the page skips the worker on localhost, so a local run cannot see it — deploy to a Pages preview branch).

## 2026-11-30 · A network-first worker that falls back on !ok turns every 404 into the homepage
- **What went wrong:** with no 404.html, Pages served the homepage with 200 for any unknown path (robots.txt, a missing .js). After adding 404.html, the worker still returned the cached shell because it treated `!fresh.ok` like being offline.
- **Correct behaviour:** if the server answered (< 500), its answer stands; only a thrown fetch falls back to cache.
- **How to recognise:** `curl` shows 404 but a returning browser shows the homepage.

## 2026-11-30 · Two buttons sharing a class share every later override
- **What went wrong:** IOC is `.view-toggle.ioc-toggle`; the phone rule `.view-toggle { bottom: 80px }` came later in the cascade than `.ioc-toggle { bottom: 134px }` and dropped IOC exactly on top of PLAN. PLAN was unreachable on phones. Three earlier fixes to the links beside MENU each shrank a gap by pixels and failed at the next width.
- **Correct behaviour:** place siblings on explicit, fixed offsets in the layout block that owns them; give a text row a column bounded by its neighbour's edge, not a tuned gap. Check with a pairwise control-overlap probe at 360, 390 and 1440, not one width.
- **How to recognise:** two interactive elements with identical rects; a fix whose commit message says "N px still let it cross".

## 2026-12-01 · A Latin-only font stack sends Thai to the looped system face
- **What went wrong:** 75 stacks were `'JetBrains Mono', monospace` or `'Josefin Sans', sans-serif`. Neither has Thai glyphs, so eight Thai labels (WALK, ONLINE, the sky exit, the brief title…) fell to the phone's system font — on iOS the looped Thonburi — while IBM Plex Sans Thai sat loaded and unused. Thai was also letter-spaced at the Latin labels' 0.32em, splitting words into loose letters.
- **Correct behaviour:** every Latin stack carries `'IBM Plex Sans Thai', 'Noto Sans SC'` before the generic (each only downloads when its script renders); Thai mode turns tracking off. `test-type.mjs` guards both.
- **How to recognise:** switch to ไทย and list every element with Thai text whose computed font-family lacks the Thai face, or whose letter-spacing is > 0.

## 2026-12-13 · Parking the room loop froze the IOC wall
- **What went wrong:** v4.68 stopped the 3D loop outside the room view to save power. The IOC wall's TV signal was drawn from inside that loop, so it froze. All 45 suites passed; none of them looked at the IOC.
- **Correct behaviour:** before parking a shared loop, list everything drawn from it. Anything another view shows gets its own loop, tied to that view (`syncCrt` in app.js). `scripts/msh/astra-preview.mjs --ioc-only` now checks that the signal moves while the room's frame count stays at 0.
- **How to recognise:** a `requestAnimationFrame` function that draws to more than one surface, and a change that makes it conditional on one of them.

## 2026-12-13 · fetch `redirect: 'error'` passes in Node and throws in the Workers runtime
- **What went wrong:** every signal reader passed its Node tests and would have failed in production, because workerd rejects `redirect: 'error'`.
- **Correct behaviour:** use `redirect: 'manual'` and refuse non-2xx. Run any new Worker cron once with `wrangler dev --test-scheduled` before deploying.
- **How to recognise:** Worker code tested only in Node.

## 2026-12-13 · Ground slabs that cast shadows stripe themselves
- **What went wrong:** paving lay a few centimetres under the shadow receiver and also cast into the shadow map, which drew stripes when the sun was low. Tuning the bias only moved the stripes to another hour.
- **Correct behaviour:** meshes whose top is at or below the receiver do not cast (`enableShadowCasters` in world-lighting.js). Check at 12:00, 16:00 and 17:00, not only noon.

## 2026-12-13 · A capped list cannot answer "worst in 24 hours"
- **What went wrong:** `/api/alerts` returns the newest 100 rows. In a real flood that is less than a day, so an older level 5 would drop out and a level 4 would be called the highest.
- **Correct behaviour:** ask for enough rows, and when every row returned is recent, say "recent alert" instead of "highest in 24 h".

## 2026-12-13 · Twenty systems wore eight pictures
- **What went wrong:** the IOC wall gave each family of systems one shared photograph. Four cities showed the same one and seven tiles were blank white. `test-ioc.mjs` enforced it: it required ten pictures or fewer, and only checked that each file existed.
- **Correct behaviour:** one capture per system, from its own address (`scripts/msh/ioc-captures.mjs`), with the date on the wall. The test fails on shared or blank files. Look at every picture: a page can answer 200 and show a loading screen, a welcome window, or somebody's name in the footer.
- **How to recognise:** a test that limits how many images are used, or a comment explaining why a wrong picture is honest.

## 2026-12-27 · A tolerance wider than one round chains separate events
- **What went wrong:** grouping outages with a six-minute tolerance, on data stamped every five minutes, joined neighbouring rounds. The 29-hour outage of five systems was merged with shorter ones and vanished from the sentence. My made-up test data passed; the real log did not.
- **Correct behaviour:** the tolerance must be smaller than the sampling interval. Run any reader of data over a saved copy of the real feed before believing its test.
- **How to recognise:** a grouped result whose biggest item is smaller than one you can see in the raw rows.

## 2026-12-27 · A rounded 100 is not "every"
- **What went wrong:** uptime rounded to one decimal turned four missed checks in a month into 100, and the desk was about to say "passed every check".
- **Correct behaviour:** 100 and 0 are claims. Give them only when they are exact (`uptimeFor` in the Worker).
