/**
 * WATER — the Pavilion's two pools give the building back.
 *
 * Mies lined the large pool with black glass so that it would be a mirror,
 * not a swimming pool; the building is drawn twice, once in stone and once
 * in the water. Both pools lie in one plane, so one mirrored picture serves
 * both.
 *
 * What is mirrored is chosen, not everything: the building and the horizon,
 * on their own layer. Mirroring the whole estate would double the cost of
 * every frame to show things no one can see from the water's edge.
 */

export const MIRROR_LAYER = 3;
const REACH = 46;   // metres; beyond this the pool is a sliver, and flat

export function buildWater(THREE, { renderer, scene, camera, pools, level, material, mirrored = [], size = 512 }) {
  const target = new THREE.WebGLRenderTarget(size, size, { samples: 0 });
  const eye = new THREE.PerspectiveCamera();
  eye.layers.set(MIRROR_LAYER);
  for (const root of mirrored.filter(Boolean)) {
    root.traverse((o) => { if (o.isMesh && o.material !== material) o.layers.enable(MIRROR_LAYER); });
  }

  const uniforms = {
    mirrorMap: { value: target.texture },
    mirrorMatrix: { value: new THREE.Matrix4() },
    mirrorOn: { value: 0 },
    mirrorTime: { value: 0 },
    mirrorCalm: { value: 1 },            // 1 a breeze, 0 a mirror
    mirrorDrops: { value: Array.from({ length: 4 }, () => new THREE.Vector3(0, 0, -99)) }, // x, z, when
  };
  // The pool keeps its palette colour and its place in the ground-to-glass
  // fade; the reflection is laid into that material rather than over it.
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
uniform mat4 mirrorMatrix;
varying vec4 vMirror; varying vec3 vMirrorPos;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
vMirrorPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
vMirror = mirrorMatrix * vec4(vMirrorPos, 1.0);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D mirrorMap;
uniform float mirrorOn, mirrorTime, mirrorCalm;
uniform vec3 mirrorDrops[4];
varying vec4 vMirror; varying vec3 vMirrorPos;`)
      .replace('#include <opaque_fragment>', `{
  vec3 toEye = normalize(cameraPosition - vMirrorPos);
  // A still pool, not a sea: two slow swells, a few millimetres tall.
  vec2 swell = vec2(
    sin(vMirrorPos.x * 2.1 + vMirrorPos.z * 1.3 + mirrorTime * 0.9),
    sin(vMirrorPos.z * 2.7 - vMirrorPos.x * 0.8 + mirrorTime * 0.7)) * 0.0006 * mirrorCalm;
  // A touch: three rings walking outward, spent in about four seconds.
  float crest = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 off = vMirrorPos.xz - mirrorDrops[i].xy;
    float age = mirrorTime - mirrorDrops[i].z, d = length(off), r = d - age * 0.85;
    float a = step(0.0, age) * exp(-age * 0.8) * exp(-r * r * 9.0) * sin(r * 21.0);
    swell += off / max(d, 0.05) * a * 0.03;
    crest += a;
  }
  vec3 seen = texture2D(mirrorMap, vMirror.xy / vMirror.w + swell).rgb;
  // Fresnel: straight down you see the water, along it you see the wall.
  float k = 0.10 + 0.72 * pow(1.0 - clamp(toEye.y, 0.0, 1.0), 2.2);
  outgoingLight = mix(outgoingLight, seen, k * mirrorOn) + vec3(max(crest, 0.0) * 0.3 * mirrorOn);
}
#include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'mirror-water';
  material.needsUpdate = true;

  const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const boxes = pools.map((p) => new THREE.Box3(
    new THREE.Vector3(p.x0, level - 0.05, p.z0), new THREE.Vector3(p.x1, level + 0.05, p.z1)));
  const frustum = new THREE.Frustum();
  const vp = new THREE.Matrix4();
  const flip = new THREE.Matrix4().makeScale(1, -1, 1).setPosition(0, 2 * level, 0);
  const plane = new THREE.Plane();
  const clip = new THREE.Vector4();
  const q = new THREE.Vector4();
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** Is any pool worth mirroring from where the camera stands? */
  const inView = () => {
    if (camera.position.y <= level + 0.05) return false;
    vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(vp);
    return boxes.some((b) => b.distanceToPoint(camera.position) < REACH && frustum.intersectsBox(b));
  };

  let nextDrop = 0;
  return {
    uniforms, target, inView,
    /** Touch the water. With reduced motion the pool stays as it is. */
    drop(x, z) {
      if (still) return;
      uniforms.mirrorDrops.value[nextDrop].set(x, z, uniforms.mirrorTime.value);
      nextDrop = (nextDrop + 1) % 4;
    },
    /** @param room 1 when the room is whole, 0 when it has gone to glass */
    render(now, room = 1) {
      camera.updateMatrixWorld();
      if (room < 0.02 || !inView()) { uniforms.mirrorOn.value = 0; return false; }
      uniforms.mirrorOn.value = room;           // leaves with the room, never in one frame
      if (!still) uniforms.mirrorTime.value = now / 1000;

      // The mirrored eye: the same camera on the far side of the water. The
      // world matrix is flipped twice (world, then the eye's own x) so the
      // triangles keep their winding and the picture comes back reversed in x.
      eye.matrixAutoUpdate = false;
      eye.matrixWorldAutoUpdate = false;
      eye.matrixWorld.copy(flip).multiply(camera.matrixWorld).multiply(FLIP_X(THREE));
      eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
      eye.projectionMatrix.copy(camera.projectionMatrix);

      // Lean the near plane onto the water, so what is under it — the podium
      // the pool is cut into — never appears in its own reflection.
      plane.normal.set(0, 1, 0); plane.constant = -level;
      plane.applyMatrix4(eye.matrixWorldInverse);
      clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
      const e = eye.projectionMatrix.elements;
      q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
      clip.multiplyScalar(2 / clip.dot(q));
      e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1; e[14] = clip.w;
      eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();

      uniforms.mirrorMatrix.value.copy(bias).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);

      const shadows = renderer.shadowMap.autoUpdate;
      renderer.shadowMap.autoUpdate = false;     // the sun has not moved since
      renderer.setRenderTarget(target);
      renderer.render(scene, eye);
      renderer.setRenderTarget(null);
      renderer.shadowMap.autoUpdate = shadows;
      return true;
    },
  };
}

let _flipX = null;
const FLIP_X = (THREE) => (_flipX ??= new THREE.Matrix4().makeScale(-1, 1, 1));
