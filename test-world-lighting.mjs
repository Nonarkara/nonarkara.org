import assert from 'node:assert';
import * as THREE from './vendor-three-0.160.0.js';
import { buildWorldLighting, faceLight, GRAIN, LAMPS, lampsAt, shadowMapSizeFor, sunVector } from './world-lighting.js';

assert.equal(shadowMapSizeFor({ width: 390, height: 844, deviceMemory: 4, coarsePointer: true }), 1024,
  'phones use a stable 1024px shadow map');
assert.equal(shadowMapSizeFor({ width: 1440, height: 900, deviceMemory: 8, coarsePointer: false }), 2048,
  'desktop gets the crisp map');

assert.equal(shadowMapSizeFor({ deviceMemory: 8, coarsePointer: false, width: 1920, height: 1080 }), 2048,
  'a large monitor is not a phone');
assert.equal(shadowMapSizeFor({ deviceMemory: 8, detailPreview: true }), 4096, 'Detail sharpens the shadow edge');
assert.equal(shadowMapSizeFor({ deviceMemory: 4, coarsePointer: true, detailPreview: true }), 1024,
  'Detail never hands a phone the large map');

// Ground in the shadow plane can only shade itself. It must not cast; what
// stands on it must.
const slab = new THREE.Mesh(new THREE.BoxGeometry(30, 0.2, 30), new THREE.MeshBasicMaterial());
slab.position.y = -0.05;
const column = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3, 0.3), new THREE.MeshBasicMaterial());
column.position.y = 1.5;
const estate = new THREE.Group();
estate.add(slab, column);
const lit = buildWorldLighting(THREE, { shadowMap: {} }, new THREE.Scene(), { roots: [estate] });
assert.equal(slab.castShadow, false, 'the ground does not stripe itself');
assert.equal(column.castShadow, true, 'a column keeps its shadow');
assert.equal(lit.casterCount, 1);

const east = sunVector(0, 90, 100);
assert(Math.abs(east.x - 100) < 1e-6 && Math.abs(east.z) < 1e-6, 'east is +X');
const north = sunVector(0, 0, 100);
assert(Math.abs(north.z + 100) < 1e-6 && Math.abs(north.x) < 1e-6, 'north is -Z');
const noon = sunVector(90, 180, 100);
assert(Math.abs(noon.y - 100) < 1e-6, 'zenith is +Y');

// The surfaces read the sun's own map, so its camera must cover the estate
// from the first frame. Three refreshes it only when it makes the map itself.
assert(Math.abs(lit.sun.shadow.camera.projectionMatrix.elements[0] - 1 / 115) < 1e-9,
  'the sun lights the whole estate, not ten metres of it');

// The sun may only take light away: never brighter than the palette, and
// exactly the palette on a face that looks at it.
const up = { x: 0, y: 1, z: 0 }, down = { x: 0, y: -1, z: 0 };
for (const alt of [2, 15, 40, 75]) for (const az of [0, 110, 240]) {
  const s = sunVector(alt, az, 1);
  assert(Math.abs(faceLight(s, s) - 1) < 1e-9, 'full sun is the palette colour');
  for (const n of [up, down, { x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: -1 }]) for (const day of [0, 0.5, 1]) {
    const open = faceLight(n, s, 1, day), shut = faceLight(n, s, 0, day);
    assert(open <= 1 && shut <= open && shut > 0.3, 'shade is darker, never black, never a boost');
  }
}
assert(faceLight(down, sunVector(50, 180, 1)) < 0.5, 'a soffit is in shade');
assert.equal(faceLight(up, up, 1, 0), 1, 'at night a level surface keeps its colour');

// Which materials learn it: solid flat ones. Not lamps, pictures or glass.
const paint = (extra = {}) => new THREE.MeshBasicMaterial(extra);
const glass = paint({ transparent: true, opacity: 0.2 }), photo = paint({ map: new THREE.Texture() });
const lampMat = paint(), stone = paint();
lampMat.userData.selfLit = true;
const mixed = new THREE.Group();
for (const m of [glass, photo, lampMat, stone, stone]) mixed.add(new THREE.Mesh(new THREE.BoxGeometry(), m));
const room = buildWorldLighting(THREE, { shadowMap: {} }, new THREE.Scene(), { roots: [mixed] });
assert.equal(room.surfaceCount, 1, 'one stone, taught once');
const shader = { uniforms: {}, ...THREE.ShaderLib.basic };
shader.uniforms = {};
stone.onBeforeCompile(shader);
assert(shader.vertexShader.includes('vSunNormal = ') && shader.fragmentShader.includes('sunVisible(vSunPos') &&
  shader.fragmentShader.includes('outgoingLight *='), 'the vendored shader still has the places we write into');
assert.equal(shader.uniforms.sunMap.value, room.sun.shadow.map.texture, 'walls and ground read one map');
room.setSun({ alt: -5, az: 250 });
assert.equal(room.uniforms.sunDay.value, 0, 'a sun that has set shades nothing');

// Lamps: off by day, all the way on in the dark, and inside something.
assert.equal(lampsAt(4), 0); assert.equal(lampsAt(-5), 1);
assert(lampsAt(0) > 0 && lampsAt(0) < 1, 'dusk is a change, not a switch');
assert(LAMPS.every((l) => l.length === 4 && l[1] > 0 && l[3] <= 12), 'a lamp lights its room, not the plain');
assert.equal(room.uniforms.lampOn.value, 1, 'setSun turns them on');
assert(shader.fragmentShader.includes(`#define LAMP_COUNT ${LAMPS.length}`) && shader.fragmentShader.includes('#define GRAIN 0'));
// Two grains are two programs. Sharing one would dress the marble as grass.
const keys = Object.keys(GRAIN).map((grain) => {
  const m = paint(); m.userData.grain = grain;
  const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(), m));
  buildWorldLighting(THREE, { shadowMap: {} }, new THREE.Scene(), { roots: [g] });
  return m.customProgramCacheKey();
});
assert.equal(new Set(keys).size, keys.length, 'each grain compiles its own shader');

console.log('world-lighting: all checks passed · phone/desktop maps · real sun axes · shade never brightens');
