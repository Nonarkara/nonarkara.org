// What the desk says about the numbers, checked against numbers made up here.
//   node test-desk-read.mjs
import assert from 'node:assert/strict';
import { episodes, readFleet, healthLine, fleetSentence, fleetFigure, readMarkets, marketFigure, daylightPath, inDaylight, lasted, when } from './desk-read.js';

const now = Date.parse('2026-12-27T00:00:00Z');
const inc = (domain, downAt, upAt, lastCode = 530) => ({ domain: `${domain}.nonarkara.org`, downAt, upAt, lastCode });
const incidents = [
  inc('tkc', '2026-12-25T05:50:00Z', '2026-12-25T08:25:00Z'),
  inc('cdp', '2026-12-23T01:40:00Z', '2026-12-24T06:40:00Z'),
  inc('rag', '2026-12-23T01:40:00Z', '2026-12-24T06:40:00Z'),
  inc('news', '2026-12-23T00:40:00Z', '2026-12-24T06:40:00Z'),   // an hour earlier, back in the same round
  // Back one round after the others. A six-minute tolerance once chained this
  // on and cut "together" from 29 hours to nothing.
  inc('tkc', '2026-12-24T06:10:00Z', '2026-12-24T06:45:00Z'),
  inc('blog', '2026-12-23T10:00:00Z', '2026-12-23T10:30:00Z'),    // during it, but not of it
];
const site = (code) => ({ code, ms: 90 });
const ids = ['tkc', 'cdp', 'rag', 'news', 'blog', 'dead', 'fine', 'oil'].map((x) => `${x}.nonarkara.org`);
const sites = Object.fromEntries(ids.map((d) => [d, site(200)]));
sites['dead.nonarkara.org'] = site(530); sites['oil.nonarkara.org'] = site(404); sites['tkc.nonarkara.org'] = site(307);
const uptime = Object.fromEntries(ids.map((d) => [d, { d1: 100, d7: 90, d30: 95 }]));
uptime['dead.nonarkara.org'] = { d1: 0, d7: 0, d30: 42.5 };
uptime['fine.nonarkara.org'] = { d1: 100, d7: 100, d30: 100 };
const fleet = { sites, parked: ['oil.nonarkara.org'], uptime, incidents };

// Conservation: every logged outage is in exactly one event.
const ev = episodes(incidents, now);
assert.equal(ev.reduce((n, e) => n + e.parts.length, 0), incidents.length);
assert.deepEqual(ev.map((e) => e.doms.length).sort(), [1, 1, 1, 3], 'three fell together');

const r = readFleet(fleet, now);
assert.equal(r.up + r.down.length, r.total, 'up + down = all');
assert.equal(r.total, 7, 'a parked platform is not counted');
assert.equal(r.steady + r.weak.length, r.measured, 'steady + slipped = measured');
assert.equal(r.wide.shared, 29 * 3600e3, 'together means while all of them were down');
assert.equal(healthLine(r, 'en'), 'DEAD down · over 7 days');
assert.equal(healthLine(readFleet({ ...fleet, uptime: { ...uptime, 'dead.nonarkara.org': { d1: 0, d7: 0, d30: 0 } } }, now), 'en'), 'DEAD down · over 24 h', 'never up is not a month down');
const s = fleetSentence(r, 'en');
assert.match(s, /1 of 7 systems passed every check/);
assert.match(s, /CDP, NEWS and RAG down together for 29 h, from 23 Dec 08:40/, 'Bangkok time');
assert(!/undefined|NaN/.test(['en', 'th', 'zh'].map((l) => fleetSentence(r, l) + fleetFigure(r, l) + healthLine(r, l)).join('')));
const fig = fleetFigure(r, 'en');
assert.equal((fig.match(/class="wide"/g) || []).length, 3);
assert.match(fig, /data-down[\s\S]*?class="now"[^>]*left:0\.00%;width:100\.00%/, 'down all week is a full bar');
for (const [, l, w] of fig.matchAll(/left:([\d.]+)%;width:([\d.]+)%/g)) assert(+l >= 0 && +l + +w <= 100.02, 'a bar left its track');
assert.equal(fleetFigure(readFleet({ sites, uptime }, now), 'en'), '', 'no log, no chart');
assert.equal(readFleet({}, now).total, 0);
assert.equal(lasted(155 * 60e3, 'en'), '2 h 35 min');
assert.equal(when(Date.parse('2026-12-25T17:30:00Z'), 'en'), '26 Dec 00:30');

{ // Five down are five, and a system that is down did not pass every check.
  const five = Object.fromEntries(['a', 'b', 'c', 'd', 'e', 'f'].map((x) => [`${x}.nonarkara.org`, site(x === 'f' ? 200 : 502)]));
  const f = readFleet({ sites: { ...five, 'n.nonarkara.org': null }, uptime: Object.fromEntries(Object.keys(five).map((d) => [d, { d30: 100 }])) }, now);
  assert.equal(healthLine(f, 'en'), 'A, B, C + 3 down');
  assert.match(fleetSentence(f, 'en'), /^Down now: A; B; C \+ 3\. 1 of 6 systems passed/);
}
assert.equal(readMarkets({ btc: { price: 1, change: null } }, 'en').line, '', 'unknown is not "no change"');
const m = readMarkets({ sol: { price: 60, change: -2.1 }, dji: { price: 50539.2, change: 0.86, at: now - 60 * 3600e3 }, gold: { price: 3646.7, change: 0 }, btc: { price: 1, change: null }, ptt: null }, 'en');
assert.deepEqual(m.rows.map((q) => q.id), ['dji', 'gold', 'sol', 'btc'], 'best to worst, unknown last');
assert.equal(m.line, '1 up, 1 down · biggest move SOL −2.10%');
const mf = marketFigure(m, 'en', now);
assert.match(mf, /data-top[\s\S]*SOL[\s\S]*right:50%;width:50\.0%/, 'the biggest move fills its side');
assert.match(mf, /50,539<small>24 Dec<\/small>/, 'an old price says its day');
assert.equal(readMarkets(null, 'en').line, '');

// The sun: noon at Greenwich on the solstices. Sydney's evening, Oslo's dark.
const dec = new Date('2026-12-21T12:00:00Z'), jun = new Date('2026-06-21T12:00:00Z');
const a = daylightPath(dec), b = daylightPath(jun);
assert(Math.abs(a.lon) < 2 && Math.abs(a.lat + 23.4) < 0.1 && Math.abs(b.lat - 23.4) < 0.1);
assert(a.d.startsWith('M-180 72') && b.d.startsWith('M-180 -72'), 'the lit pole is the summer one');
assert(inDaylight({ lat: 51.5, lon: 0 }, dec) && !inDaylight({ lat: 35.7, lon: 139.7 }, dec));
// The drawn edge and the counted cities must agree.
for (const date of [dec, jun, new Date('2026-12-26T17:35:00Z')]) {
  const pts = daylightPath(date).d.match(/-?[\d.]+ -?[\d.]+/g).slice(1, -1).map((p) => p.split(' ').map(Number));
  const lat0 = daylightPath(date).lat;
  for (const c of [[13.75, 100.5], [51.5, -0.13], [35.7, 139.7], [-33.9, 151.2], [40.7, -74], [25.2, 55.3]]) {
    const edge = -pts.reduce((n, p) => (Math.abs(p[0] - c[1]) < Math.abs(n[0] - c[1]) ? p : n))[1];
    if (Math.abs(edge - c[0]) < 4) continue;     // twilight: too close to call at 3° steps
    assert.equal(lat0 > 0 ? c[0] > edge : c[0] < edge, inDaylight({ lat: c[0], lon: c[1] }, date), `${c} ${date.toISOString()}`);
  }
}
console.log('desk-read: events grouped · sentences true · bars inside · daylight agrees');
