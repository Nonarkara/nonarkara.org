import assert from 'node:assert';
import * as THREE from './vendor-three-0.160.0.js';
import { buildWorldLighting, shadowMapSizeFor, sunVector } from './world-lighting.js';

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

console.log('world-lighting: all checks passed · phone/desktop maps · real sun axes');
