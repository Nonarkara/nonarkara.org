import assert from 'node:assert';
import {
  moonPhase, solarEvents, sunHorizontal,
} from './astronomy.js';
import { visibilityFor } from './sky.js';
import * as THREE from './vendor-three-0.160.0.js';
import { buildDaySky, hazeFor, KHAO_YAI_BEARING, khaoYaiHeight, ridgeHeight } from './world.js';
import { paletteFor } from './daylight.js';
import { sunVector } from './world-lighting.js';

const BANGKOK = { lat: 13.7563, lon: 100.5018 };

// Bangkok has an easterly sunrise and westerly sunset on an ordinary day.
// Local noon is intentional: the host zone used to move the search window,
// and GitHub's UTC runner then paired sunset with the next sunrise.
{
  const d = new Date(2026, 7, 11, 12);
  const e = solarEvents(d, BANGKOK.lat, BANGKOK.lon);
  assert(e.sunrise && e.sunset, 'Bangkok must have sunrise and sunset');
  assert(e.sunrise.date < e.sunset.date, 'sunrise precedes sunset');
  assert(e.sunrise.az > 50 && e.sunrise.az < 115, `rise azimuth ${e.sunrise.az}`);
  assert(e.sunset.az > 245 && e.sunset.az < 310, `set azimuth ${e.sunset.az}`);
  for (const event of [e.sunrise, e.sunset]) {
    const alt = sunHorizontal(event.date, BANGKOK.lat, BANGKOK.lon).alt;
    assert(Math.abs(alt + 0.833) < 0.01, `solar crossing must be -0.833°, got ${alt}`);
  }
}

// The known January 2000 lunation anchors new and full moon rendering.
{
  const fresh = moonPhase(new Date('2000-01-06T18:14:00Z'));
  assert(fresh.illumination < 0.001 && fresh.label === 'NEW MOON');
  const full = moonPhase(new Date('2000-01-21T12:36:00Z'));
  assert(full.illumination > 0.999 && full.label === 'FULL MOON');
}

// Daylight and starlight are mutually honest; the daytime Moon may remain.
assert.equal(visibilityFor(35, 25, 0.7).stars, 0, 'no stars in blue daylight');
assert.equal(visibilityFor(-18, 20, 0.7).stars, 1, 'full stars after astronomical dusk');
assert(visibilityFor(35, 25, 0.7).moon > 0, 'a real daytime Moon remains visible');
assert.equal(visibilityFor(-18, -5, 1).moon, 0, 'the Moon below the horizon is hidden');

// Procedural horizon is deterministic, bounded, varied, and phone-light.
{
  const ridge = Array.from({ length: 144 }, (_, i) => ridgeHeight(i, 144, 1));
  assert.deepEqual(ridge, Array.from({ length: 144 }, (_, i) => ridgeHeight(i, 144, 1)));
  assert(Math.min(...ridge) >= 0.14 && Math.max(...ridge) <= 0.92);
  assert(Math.max(...ridge) - Math.min(...ridge) > 0.25, 'mountains need a readable silhouette');
}

// Khao Yai is a broad north-east table, not another random triangle.
assert(KHAO_YAI_BEARING > 40 && KHAO_YAI_BEARING < 65, 'Khao Yai sits north-east of Bangkok');
assert(khaoYaiHeight(-10) > khaoYaiHeight(-35), 'the west shoulder rises from the horizon');
assert(khaoYaiHeight(9) > khaoYaiHeight(0), 'the eastern shoulder stands above the saddle');
assert.equal(khaoYaiHeight(80), khaoYaiHeight(40), 'the profile is bounded');

// The day sky is drawn first and solid. A transparent dome is sorted after
// the houses and paints over every one of them.
{
  const scene = new THREE.Scene();
  const sky = buildDaySky(THREE, scene);
  assert.equal(sky.dome.material.transparent, false, 'the sky is behind the houses');
  assert(sky.dome.renderOrder < -20, 'and behind the mountains');
  sky.set(paletteFor(30, true), { alt: 30, az: 140 }, 0xffffff);
  const v = sunVector(30, 140, 1);
  assert(sky.uniforms.sunDir.value.distanceTo(new THREE.Vector3(v.x, v.y, v.z)) < 1e-6,
    'the sun you see is the sun that throws the shadow');
  const luma = (h) => 0.3 * (h >> 16) + 0.59 * ((h >> 8) & 255) + 0.11 * (h & 255);
  const noon = paletteFor(50, true), night = paletteFor(-30, false);
  assert(luma(hazeFor(noon, 50)) > luma(noon.bg), 'the horizon is paler than the zenith by day');
  assert(luma(hazeFor(night, -30)) < 40, 'and stays dark at night');
}

console.log('world: all checks passed · real rise/set · phased moon · night stars · mountain horizon');
