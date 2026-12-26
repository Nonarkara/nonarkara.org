// Self-check for the fleet state machine. `node worker/test-fold.mjs`
// Covers the one thing that must not be wrong: when an alert fires.
import assert from "node:assert";
import { dayChange, emptyFleet, foldRound, uptimeFor, isUp, PARKED } from "./src/index.js";

const at = m => new Date(Date.UTC(2026, 7, 5, 0, m * 5));  // cron ticks, 5 min apart
const round = (fleet, code, tick, domain = "nonarkara.org") =>
  foldRound(fleet, { [domain]: { code, ms: 120 } }, at(tick));

// ── code semantics ────────────────────────────────────────────
assert(isUp(200) && isUp(307) && isUp(399), "2xx/3xx are up");
assert(!isUp(404) && !isUp(530) && !isUp(0), "4xx/5xx/timeout are down");

// ── flap suppression: one bad probe never alerts ──────────────
let f = emptyFleet();
assert.equal(round(f, 200, 0).length, 0, "healthy probe is silent");
assert.equal(round(f, 502, 1).length, 0, "first failure is silent");
const down = round(f, 502, 2);
assert.equal(down.length, 1, "second consecutive failure alerts");
assert.equal(down[0].kind, "down");
assert.equal(round(f, 502, 3).length, 0, "staying down does not re-alert");
assert.equal(f.incidents.length, 1, "one incident opened");

// ── recovery closes the incident, exactly once ────────────────
const up = round(f, 200, 4);
assert.equal(up.length, 1, "recovery alerts");
assert.equal(up[0].kind, "up");
assert.equal(f.incidents[0].upAt, at(4).toISOString(), "incident closed");
assert.equal(round(f, 200, 5).length, 0, "staying up is silent");

// ── a single blip between healthy probes stays silent ─────────
let g = emptyFleet();
round(g, 200, 0); round(g, 503, 1); round(g, 200, 2);
assert.equal(g.incidents.length, 0, "isolated blip opens no incident");

// ── parked domains never alert ────────────────────────────────
let p = emptyFleet();
for (let i = 0; i < 5; i++) round(p, 404, i, PARKED[0]);
assert.equal(p.incidents.length, 0, "parked host is silent");
assert(p.history[PARKED[0]].length === 5, "parked host is still recorded");

// ── uptime arithmetic: 3 up of 4 probes = 75% ─────────────────
let u = emptyFleet();
round(u, 200, 0); round(u, 200, 1); round(u, 200, 2); round(u, 500, 3);
assert.equal(uptimeFor(u, "nonarkara.org", at(3)).d1, 75, "24h uptime from history");
assert.equal(uptimeFor(u, "nonarkara.org", at(3)).d7, 75, "7d uptime from rollups");

// ── ring buffer caps at 24h ───────────────────────────────────
let r = emptyFleet();
for (let i = 0; i < 300; i++) round(r, 200, i);
assert.equal(r.history["nonarkara.org"].length, 288, "history capped at 288");

// ── a full log keeps the outage that is still open ────────────
{
  const g = emptyFleet();
  g.incidents = [...Array(199)].map(() => ({ domain: "x", downAt: "2026-01-02", upAt: "2026-01-03" }));
  g.incidents.push({ domain: "still-down", downAt: "2026-01-01", upAt: null });
  round(g, 502, 0); round(g, 502, 1);
  assert.equal(g.incidents.length, 200);
  assert.equal(g.incidents.at(-1).domain, "still-down");
}

// ── 100 means every check, 0 means none ──────────────────────
{
  const d = "nonarkara.org", now = at(0), day = now.toISOString().slice(0, 10);
  const of = (n, ok) => uptimeFor({ history: {}, rollups: { [day]: { [d]: [n, ok] } } }, d, now).d30;
  assert.deepEqual([of(8640, 8640), of(8640, 8636), of(8640, 4), of(8640, 0), of(0, 0)], [100, 99.9, 0.1, 0, null]);
}

// ── a closed market keeps its day's move ──────────────────────
assert.equal(dayChange(3646.7, 3646.7, 0.777), 0.777, "a price that became its own previous close");
assert.equal(dayChange(99, 100, 5), -1, "otherwise our own arithmetic");
assert.equal(dayChange(null, 100, 5), null);

console.log("fleet state machine: all checks passed");
