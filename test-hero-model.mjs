// The Blender prop is allowed to improve the picture only while it remains a
// small, static visual skin. These gates stop an innocent re-export from
// becoming a first-load regression or a second source of vehicle mechanics.
//   node test-hero-model.mjs
import assert from 'node:assert';
import { readFileSync, statSync } from 'node:fs';
import * as THREE from './vendor-three-0.160.0.js';
import { parseGlb } from './glb-lite.js';
import { buildCybertruck } from './drive.js';

const FILE = new URL('./models/cybertruck.glb', import.meta.url);
const BUDGET = 160 * 1024;
const TRIANGLE_BUDGET = 3000;
const bytes = statSync(FILE).size;
assert(bytes <= BUDGET, `Cybertruck GLB is ${bytes} bytes; the budget is ${BUDGET}`);

const source = readFileSync(FILE);
const buffer = source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength);
const header = new DataView(buffer);
assert.equal(header.getUint32(0, true), 0x46546c67, 'asset must be a binary glTF');
assert.equal(header.getUint32(4, true), 2, 'asset must be glTF 2');

// Read the JSON chunk independently so the poly count is a format-level gate,
// not whatever a renderer happens to report after loading.
const jsonLength = header.getUint32(12, true);
const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, jsonLength)));
assert(!json.images && !json.textures, 'the hero prop must stay texture-free');
assert(!json.animations, 'the static exterior must not acquire animation data');
let triangles = 0;
for (const mesh of json.meshes || []) {
  for (const primitive of mesh.primitives || []) {
    assert(primitive.indices != null, 'every mesh primitive must be indexed');
    triangles += json.accessors[primitive.indices].count / 3;
  }
}
assert(triangles <= TRIANGLE_BUDGET,
  `Cybertruck has ${triangles} triangles; the budget is ${TRIANGLE_BUDGET}`);

const hero = parseGlb(THREE, buffer);
let meshes = 0;
hero.traverse((object) => { if (object.isMesh) meshes++; });
assert(meshes >= 20 && meshes <= 30, `expected a compact assembled prop, got ${meshes} meshes`);
const size = new THREE.Box3().setFromObject(hero).getSize(new THREE.Vector3());
// The 2.0 m body wears 0.12 m of tire outside each side.
assert(size.x > 2.1 && size.x < 2.3, `width drifted to ${size.x.toFixed(2)}m`);
assert(size.y > 1.7 && size.y < 2.0, `height drifted to ${size.y.toFixed(2)}m`);
assert(size.z > 5.1 && size.z < 5.4, `length drifted to ${size.z.toFixed(2)}m`);

// Window vertices must follow the body planes. The previous constant-X
// side panels passed the overall size gate but protruded like fins.
const glassPoint = new THREE.Vector3();
for (const name of ['left side glass', 'right side glass', 'roof glass', 'windshield']) {
  const pane = hero.getObjectByName(name);
  const positions = pane.geometry.getAttribute('position');
  for (let i = 0; i < positions.count; i++) {
    pane.localToWorld(glassPoint.fromBufferAttribute(positions, i));
    const { x, y, z } = glassPoint;
    let gap;
    if (name.endsWith('side glass')) gap = Math.abs(x) - (1 - (y - 0.45) * 0.42 / 1.37);
    else if (name === 'roof glass') gap = y - (1.82 - (z + 0.25) * 0.64 / 2.85);
    else gap = y - (0.92 + (2.60 + z) * 0.90 / 2.35);
    assert(gap > 0.003 && gap < 0.007, `${name} floats or intersects the body: ${gap}m`);
  }
}

const truck = buildCybertruck(THREE, { dark: true });
assert(truck.fallbackParts.every((part) => part.visible), 'procedural fallback starts visible');
assert(!truck.useHeroExterior(new THREE.Group()), 'an unrigged asset cannot hide the fallback');
truck.group.poseWheels(0.4, -1.8);
assert(truck.wheels[1].steer.rotation.y < truck.wheels[0].steer.rotation.y, 'inside front wheel turns tighter');
assert.equal(truck.wheels[2].roll.rotation.x, -1.8);
assert(truck.useHeroExterior(hero), 'valid hero model is accepted');
assert(truck.fallbackParts.every((part) => !part.visible), 'fallback hides only after parse succeeds');
assert(truck.shell.getObjectByName('cybertruck-hero') === hero, 'hero lives in the exterior shell');
for (const key of ['front-left', 'front-right', 'rear-left', 'rear-right']) {
  const pivot = hero.getObjectByName('wheel-steer-' + key);
  const roll = pivot.getObjectByName('wheel-roll-' + key);
  assert.equal(roll.parent, pivot);
  assert.equal(roll.rotation.x, -1.8, 'idle model arrival must preserve the current wheel pose');
  assert.equal(pivot.rotation.y < 0, key.startsWith('front'));
}
assert(!truck.useHeroExterior(new THREE.Group()), 'a second model cannot replace the verified hero');

const app = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
assert(app.includes("import('./glb-lite.js')"), 'hero loader must remain lazy');
assert(app.includes('navigator.deviceMemory <= 2'), 'low-memory phones must keep the cheap fallback');
assert(!readFileSync(new URL('./sw.js', import.meta.url), 'utf8').includes("'/models/cybertruck.glb'"),
  'the model must not be precached during service-worker install');

console.log(`hero model: ${(bytes / 1024).toFixed(0)} KB · ${triangles} triangles · ${meshes} meshes · mechanics stay procedural`);
