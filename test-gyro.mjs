// The device's tilt: what it may do, and whether it points at the right star.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SkyView, anglesOf, deviceQuat } from './skyview.js';
import { altAz, planetPosition, sunPosition } from './astronomy.js';

const DEG = 180 / Math.PI;
const near = (a, b, tol, why) => {
  const d = Math.abs(((a - b) % 360 + 540) % 360 - 180);
  assert(d <= tol, `${why}: wanted ${b}, got ${a.toFixed(2)}`);
};
// Where the back of the device points: compass bearing, height, lean.
const aim = (a, b, g, s = 0) => {
  const v = anglesOf(deviceQuat(a, b, g, s));
  return { az: (-v.yaw * DEG + 360) % 360, alt: v.pitch * DEG, roll: v.roll * DEG };
};

// Portrait. Upright looks at the horizon; tipping the top back toward you
// raises the view. This is the sign the site had upside down.
near(aim(0, 90, 0).alt, 0, 0.01, 'upright is the horizon');
near(aim(0, 90, 0).az, 0, 0.01, 'facing north');
near(aim(270, 90, 0).az, 90, 0.01, 'turned to the east');
near(aim(0, 135, 0).alt, 45, 0.01, 'tipped back looks up');
near(aim(0, 135, 0).az, 0, 0.01, 'and still north');
near(aim(0, 180, 0).alt, 90, 0.01, 'overhead, glass down, is the zenith');
near(aim(0, 0, 0).alt, -90, 0.01, 'flat on a table looks at the table');
near(aim(0, 90, 0).roll, 0, 0.01, 'upright is level');

// Landscape, both ways round: the picture stays level and still rises.
// Turned a quarter anticlockwise the glass faces gamma -90; 45 past it is up.
for (const [g, s] of [[-90, 90], [90, -90], [90, 270]]) {
  near(aim(0, 0, g, s).alt, 0, 0.01, `landscape ${s} upright is the horizon`);
  near(aim(0, 0, g, s).roll, 0, 0.01, `landscape ${s} is level`);
}
for (const v of [[0, 0, -135, 90], [180, 180, 45, 90]]) {      // the same pose, spelled both ways browsers do
  near(aim(...v).alt, 45, 0.01, 'landscape tipped back looks up');
  near(aim(...v).roll, 0, 0.01, 'landscape tipped back is level');
}

const settle = (v) => { let a; for (let i = 0; i < 400; i++) a = v.tick(1 / 60); return { az: (-a.yaw * DEG + 720) % 360, alt: a.pitch * DEG }; };
const ios = (alpha, beta, heading, gamma = 0) => ({ alpha, beta, gamma, webkitCompassHeading: heading, webkitCompassAccuracy: 10 });

// An iPad's alpha starts anywhere; its compass says where north is.
{
  const v = new SkyView();
  v.start(0, 1);
  v.read(ios(200, 45, 90));            // held low, top edge toward the east
  v.read(ios(200, 140, 270));          // raised overhead: the compass now flips
  const a = settle(v);
  near(a.az, 90, 0.5, 'north survives a flipped compass overhead');
  near(a.alt, 50, 0.5, 'fifty degrees up');
  v.nudge(-10 / DEG);
  near(settle(v).az, 100, 0.5, 'a finger can line a star up');
}
{ // Switched on already held overhead: no guess, ask, then get it right.
  const v = new SkyView();
  v.start(-30 / DEG, 1);
  v.read(ios(200, 140, 270), 0, -30 / DEG);
  assert(v.lost, 'an overhead compass reading is not believed');
  near(settle(v).az, 30, 0.5, 'the view stays where it was meanwhile');
  v.read(ios(200, 40, 90));
  assert(!v.lost);
  v.read(ios(200, 140, 270));
  near(settle(v).az, 90, 0.5, 'and north is found when it is lowered');
}
{ // The compass is not awake for the first readings: say so, do not pretend.
  const v = new SkyView();
  v.start(-30 / DEG, 1);
  v.read({ ...ios(200, 140, 0), webkitCompassAccuracy: -1 }, 0, -30 / DEG);
  v.read(ios(200, 140, 270));
  assert(v.lost, 'a sleeping compass is a guess, and is called one');
  v.read(ios(200, 40, 90));
  assert(!v.lost);
}
{ // Android: the absolute stream wins and the relative one is ignored.
  const v = new SkyView();
  v.start(0, 0);
  v.read({ alpha: 270, beta: 120, gamma: 0, absolute: true });
  v.read({ alpha: 10, beta: 120, gamma: 0, absolute: false });
  near(settle(v).az, 90, 0.5, 'absolute alpha is north already');
}
{ // No compass: begin where the visitor was looking.
  const v = new SkyView();
  v.start(-75 / DEG, 1);
  v.read({ alpha: 33, beta: 130, gamma: 0 }, 0, -75 / DEG);
  near(settle(v).az, 75, 0.5, 'no compass, no jump');
  assert.equal(new SkyView().read({ alpha: null, beta: null, gamma: null }), false, 'a desktop\'s empty event is not a sensor');
}
{ // Off, it owns nothing, and a lean eases away rather than snapping.
  const v = new SkyView();
  assert.equal(v.tick(1 / 60), null);
  v.roll = 1; v.tick(1 / 60);
  assert(v.roll < 1 && v.roll > 0.8);
}

// The planets, against days everybody watched.
const apart = (p, q) => {
  const [a, d, b, e] = [p.raHours * 15 / DEG, p.decDeg / DEG, q.raHours * 15 / DEG, q.decDeg / DEG];
  return Math.acos(Math.min(1, Math.sin(d) * Math.sin(e) + Math.cos(d) * Math.cos(e) * Math.cos(a - b))) * DEG;
};
const on = (iso) => new Date(iso);
let t = on('2020-12-21T18:20Z');
assert(apart(planetPosition('Jupiter', t), planetPosition('Saturn', t)) < 0.2, 'the great conjunction of 2020');
t = on('2012-06-06T01:30Z');
assert(apart(planetPosition('Venus', t), sunPosition(t)) < 0.5, 'the transit of Venus');
t = on('2019-11-11T15:20Z');
assert(apart(planetPosition('Mercury', t), sunPosition(t)) < 0.6, 'the transit of Mercury');
t = on('2018-07-27T05:00Z');
assert(apart(planetPosition('Mars', t), sunPosition(t)) > 172, 'Mars opposite the Sun');
assert(planetPosition('Mars', t).mag < -2, 'and as bright as it was that summer');
for (let d = 0; d < 700; d += 7) assert(planetPosition('Venus', new Date(+t + d * 864e5)).mag > -5, 'Venus is never brighter than it is');
assert(Number.isFinite(altAz(planetPosition('Saturn', t).raHours, 0, 13.7, 100.5, t).alt));

// Motion is wired in one place, behind the switch, and asked for in the press.
const app = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
assert.equal((app.match(/addEventListener\(m, onAttitude/g) || []).length, 1);
assert(!/addEventListener\(['"]deviceorientation/.test(app), 'nothing else may listen to the tilt');
assert.equal((app.match(/DeviceOrientationEvent\.requestPermission\(\)/g) || []).length, 1);
const start = app.slice(app.indexOf('async function startSkyView'), app.indexOf('requestPermission()'));
assert(!/await(?! DeviceOrientationEvent)/.test(start), 'Safari refuses a request that waited for anything first');

console.log('tilt: portrait, landscape, overhead, compass flip, no compass, planets — all point where they should');
