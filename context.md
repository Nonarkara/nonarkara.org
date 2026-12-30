# nonarkara.org — product law

Live: https://nonarkara.org · also https://www.nonarkara.org · Cloudflare Pages project `nonarkara-org` · ship via `./ship.sh`

## What this site is (the drawing board, 2026-08-06)

Two surfaces. One site. Do not collapse them into each other.

### 1. NON OS — host surface (keep open all day)

The personal operating system. Pristine, dense, only Non needs to understand it at a glance.

- Clock (Bangkok), today's intent, focus / steps
- Today's agenda and upcoming travel — this device only; the day itself stays on the desk machine
- Fleet console — health of every live system
- Signals — markets + weather
- Brain vitals (counts only; contents stay on the laptop)
- Morning brief
- Note capture → Worker KV → braind on the M5

Default for `data-mode="host"`. Phone-first. No WebGL required.

### 2. The Pavilion — guest / discovery surface (the escape room, rebuilt)

A walkable memory palace where strangers who want to can discover who Non is — by looking, not by reading a bio.

- 3D estate (Three.js, phone-safe — plan geometry, not SketchUp Warehouse meshes): Barcelona Pavilion at origin, Glass House NE, Savoye NW, Farnsworth south, Fallingwater SE — dense ~40–60m centres (v4.19). Spirit: 农博士爱的现代建筑世界之窗
- Screens that open real projects
- Furniture that opens CV / LinkedIn / contact
- Sky (real stars) and ground (where you stand)
- Aphorism wall (his voice)
- Easter eggs + a quiet discovery counter (gamified, never loud)

Default for `data-mode="guest"`. Must load fast on any phone. WebGL fallback → plan view.

## What previous agents did (so we stop repeating the miss)

v3.0–v3.1 shipped real backend organs (fleet history, braind, Worker capture queue, BRAIN tile). Those matter. They are mostly invisible on first glance. The room geometry was still the May 2026 wireframe CAD — that is why the site "looked the same." Visible surface work is the open debt. Backend is not thrown out.

**v3.2 scar (2026-08-06):** shipped dual-surface routing + discovery + "architectural mass" at `#0a0e14` on black. Deploy was real (`PAVILION` HUD label). Look was not. Dr Non could not tell the difference from May. Rule: if a visual change needs a hex debugger to prove, it did not ship. v3.3 lights the TV wall, paints charcoal fills, and puts the discovery chip where you cannot miss it.

**v4.4→4.5 scar (2026-08-06):** `S` both walked backwards and toggled the sky. WASD enabled walk without pointer-lock, so the mouse could not look. Keyboard felt broken; sky/ground felt "missing." Fix: U/J for sky/ground, setWalk on WASD (pointer-lock), turn on baseRotY, pitch-to-enter.

**v4.10 Savoye promenade (2026-08-07):** Villa Savoye is no longer a façade you walk up to. Traction Avant under the pilotis; central ramp is a floor (not a wall); walk.js lifts the eye via sticky floor patches so stacked flights do not teleport you to the roof. Living terrace (north) and roof garden are reachable — look up for sky.

**v4.19 Farnsworth + Fallingwater + dense estate (2026-08-11):** Farnsworth rebuilt to match the BIM massing (two floating white trays, H-section columns, mullioned full-height glass, primavera core) — the prior single-tray / square-post plan was wrong. Fallingwater added on a hill SE with cantilevered terraces, stone core, and a front cascade (five translucent tiers — phone-cheap, no glTF). Origins pulled in from ~120m cross to ~40–60m centres. Brand framing: 农博士爱的现代建筑世界之窗.

**Architizer / SketchUp icons (2026-08-07):** No local `.skp` files found on this machine. Estate icons are procedural plans from the same numbers the walk collides against — never Warehouse megabyte meshes. Candidates if asked next: Church of the Light, Ronchamp.

## สมาธิ (v4.73, 2026-12-26)

- **Design read:** the whole screen flattens to one line, and the line is the horizon of one quiet picture. Nothing else on it. Reference: a museum wall with one work and a small label.
- `smaciti.js` is the takeover (button on the desk, `Z`, the palette, the drawer). It must stay free of room imports: the light desk loads it. Whatever closes the dialog, only `restore()` puts the page back.
- `quiet.js` is its half of the estate: the sign that mishears "smart city" only while nobody is looking, the day's picture over the court pool, and the rest state after 30 s.
- One work a weekday, in `zen/`, credited in `zen/CREDITS.md`. Public domain, never AI-made, no lotus, no stacked stones.
- The Gallery was black for visitors: our image policy blocked the museums, and the Art Institute refuses cross-site requests anyway. The 47 CC0 works now live in `/gallery`, each with its museum page in `art-manifest.json`.

## Reading size (v4.75, 2026-12-26)

- Four sizes, as tokens at the top of `styles.css`: `--t-micro` 11, `--t-body` 14, `--t-title` 22, `--t-display` 32, plus the clock faces. Do not write a raw px size; `test-type.mjs` fails.
- `test-legible.mjs` reads the desk as drawn, in both themes at three widths: 11px, 4.5:1, nothing off the side, clock on the first screen of a wide desk.
- A wide host desk (1000px up) is two columns: work on the left, clock and world map on the right, the nine tools in one row under both.
- `?host&view=plan&open=<tile id>` opens a desk tool on arrival. Only `.os-tile` buttons answer.

## Night, weather, stillness (v4.78, 2026-12-28)

- Lamps are the `LAMPS` list in `world-lighting.js` (x, y, z, reach in metres). They only lift a surface toward its own hue. A new house needs one, inside it.
- A material gets its figure from `userData.grain` (`GRAIN` lists the kinds). It is worked out in the shader; no texture is downloaded.
- Cloud is Open-Meteo's `cloud_cover` for Bangkok. No report means a clear sky, never an invented one.
- The star catalogue loads after dark, once the room has settled, and not on a device with 2 GB or less.
- สมาธิ: a work's `moves` (`water`, `leaves`) says what may move. `BREATH` is 11 s and the CSS line must keep the same time. Sound is off until pressed, then remembered. Reduced motion stops the painting.
- No trees: he removed them in v4.35.

## Hands and tilt (v4.80, 2026-12-31)

- On a touch screen two sticks do everything: right walks, left looks (`attachStick` in `walk.js`). They show on `body.touch-room`, never by width. A finger on the picture only taps. Desktop is unchanged.
- The tilt sensor is listened to in one place, `startSkyView` in `app.js`, and only while the sky view is on. Never let it reach the room again; `test-gyro.mjs` and `test-thumbs.mjs` fail if it does.
- `skyview.js` turns the reading into a direction: the back of the device is where you look. A compass reading is believed only with the device held low or sideways; overhead it may be half a turn out. Sliding a finger lines a star up by hand.
- The sky view stands 14 m up, clear of the roofs, and is dark at noon: it is a chart, and it says so.
- Planets are worked out from JPL's mean elements in `astronomy.js`. The Milky Way's place is real; its mottling is drawn.
- Not yet tried on a real iPad.

## Conservation law

`visitor experience = host OS XOR guest Pavilion` on first entry; both remain reachable by toggle. Host never loses the all-day OS. Guest never lands in a private dashboard that isn't for them.

## Deploy

`./ship.sh` — stage with `.deployignore`, `wrangler pages deploy`, verify build hash on the live domain. GitHub Actions Cloudflare token is stale; OAuth on this machine is the path.

**Cache layers (do not call a deploy “visible” from one probe):** (1) SW cache-first — fixed network-first for CODE. (2) Version-number collision — fixed via `NON_BUILD` git hash. (3) Pages 4h edge cache ignoring query strings — `_headers` `no-cache` on code (honoured on `*.pages.dev`). (4) Custom-domain zone Browser Cache TTL rewrites JS/CSS to `max-age=14400` even when origin says `no-cache` — still open as of 2026-08-07. Zone `8809ee955a8edb681c34f45ed8f5b765` (`nonarkara.org`). Fix API: `PATCH /zones/{zone_id}/settings/browser_cache_ttl` with `{"value":0}` (= Respect Existing Headers). Wrangler OAuth has `zone (read)` only — PATCH returns `{"code":10000,"message":"Authentication error"}`. Needs an API token with **Zone Settings:Edit** on that zone (or broader Zone:Edit). Until then `/heal` + self-heal (`Clear-Site-Data`) is the client escape. Music/portraits keep long immutable cache on purpose.

**www custom domain (2026-08-07):** Apex was on Pages; `www` DNS was orange-cloud to CF but not a Pages project domain → intermittent/hard **522**. Added via `POST /accounts/.../pages/projects/nonarkara-org/domains` `{"name":"www.nonarkara.org"}`. Now `active` (Google CA, http validation). Domains: `nonarkara-org.pages.dev`, `nonarkara.org`, `www.nonarkara.org`.

## Do not

- Replace the room with a card grid or a LinkedIn-style bio page
- Ship photoreal / heavy GLTF that kills mid-range phones
- Announce Easter eggs; they whisper
- Collapse app.js by >30% in one edit
- Resurrect the dead Supabase project `rxalmylnjdvsbiowqari`

## What the numbers say (v4.77, 2026-12-27)

`desk-read.js` turns the feeds into sentences and draws the evidence under them; `test-desk-read.mjs` checks both against made-up numbers.

- The health line names the system that is down and for how long. Outages are "together" only when they start or end in the same round of checks. The desk never states a cause; it does not know one.
- Amber means attention: the system that is down, the biggest move, air over the Thai standard. A system that is fine has no mark.
- A figure that is missing is left out, and a report older than 48 hours is dated, not repeated as news.
- Projects live in six kinds (`kind` in `common.js`). A new project needs one.
