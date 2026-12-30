/**
 * WORLD LIGHTING — one real sun, one restrained shadow layer.
 *
 * The estate deliberately uses MeshBasicMaterial so its architectural
 * colours remain exact through dawn, noon and night. Converting every house
 * to a lit material would make the palette and the physical sun compete.
 *
 * So the sun may only take light away. A face that looks at the sun is the
 * palette's own colour, to the digit; a face turned from it, or standing in
 * something's shadow, is that same colour in shade. The palette still says
 * what the stone is. The sun says which side of it you are looking at.
 *
 * The ground keeps its own layer: a ShadowMaterial over the estate plain.
 *
 * After sunset the lamps come on (LAMPS). They are the one thing that may
 * add light, and only ever back toward the stone's own hue: a wall beside a
 * lamp is that wall seen, not that wall painted.
 *
 * And stone has a grain (GRAIN). It is drawn in the world's own metres, so
 * a slab is figured the same from ten metres as from one, and it fades out
 * before it is finer than a pixel.
 */

/**
 * A phone gets a useful shadow map without spending four desktop maps.
 *
 * The map covers 230 m whatever the window is, so window size says nothing
 * about how many texels the ground needs. A 1080p monitor used to be handed
 * the phone's map (22 cm per texel) for having too many pixels.
 */
export function shadowMapSizeFor({
  deviceMemory = 8,
  coarsePointer = false,
  detailPreview = false,
} = {}) {
  if (deviceMemory <= 4) return 1024;
  return detailPreview && !coarsePointer && deviceMemory >= 8 ? 4096 : 2048;
}

/**
 * Horizontal coordinates to the site's world convention:
 * north = -Z, east = +X, up = +Y.
 */
export function sunVector(altDeg, azDeg, radius = 180) {
  const alt = altDeg * Math.PI / 180;
  const az = azDeg * Math.PI / 180;
  const flat = Math.cos(alt) * radius;
  return {
    x: Math.sin(az) * flat,
    y: Math.sin(alt) * radius,
    z: -Math.cos(az) * flat,
  };
}

/**
 * Where the lamps are: x, y, z in the world and how far each one reaches, in
 * metres. Every one stands inside something that has a lamp, a hearth or a
 * lit wall in it; an open field at night stays an open field.
 */
export const LAMPS = [
  [-1, 1.7, 0.5, 9],        // Pavilion: the front of the onyx
  [-1, 1.7, -3.0, 8],       //           and the back of it
  [-5.6, 1.92, 0.4, 8],     //           the Barcelona lamp
  [5.2, 2.5, 1.2, 9],       //           the east end, toward the pool
  [-19.5, 2.4, 0, 9],       //           the water court
  [40, 2.0, 46.5, 12],      // Glass House
  [-40, 4.9, 45, 11],       // Savoye, the living floor
  [-40, 1.8, 50, 9],        //         under the pilotis
  [0, 3.4, -52, 12],        // Farnsworth
  [48, 4.6, -28, 11],       // Fallingwater
];

/** 0 while the sun does the work, 1 once it has gone; the switch is dusk. */
export const lampsAt = (alt) => {
  const t = Math.max(0, Math.min(1, (3 - alt) / 7));
  return t * t * (3 - 2 * t);
};

/** Which figure each stone carries. The number is the shader's name for it. */
export const GRAIN = { travertine: 1, marble: 2, plaster: 3, grass: 4, timber: 5, rubble: 6 };

/** How high a mesh reaches in the world, in metres. */
function worldTop(THREE, obj) {
  if (obj.isInstancedMesh) obj.computeBoundingBox();
  else if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
  const box = obj.isInstancedMesh ? obj.boundingBox : obj.geometry.boundingBox;
  return new THREE.Box3().copy(box).applyMatrix4(obj.matrixWorld).max.y;
}

/**
 * Opaque visible meshes cast; glass and invisible interaction solids do not.
 *
 * Neither does the ground. Shadows land on one plane, and a slab lying in
 * that plane can only shade itself: that is the striped paving, at every
 * hour and worst on a phone's coarse map. No bias cures it at a low sun
 * without lifting real shadows off their feet, so the slab stays out.
 */
export function enableShadowCasters(THREE, roots = [], floor = -Infinity) {
  let count = 0;
  for (const root of roots.filter(Boolean)) {
    root.updateWorldMatrix?.(true, true);
    root.traverse?.((obj) => {
      if (!obj?.isMesh || obj.visible === false) return;
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
      const opaque = materials.some((m) => m && m.visible !== false &&
        (!m.transparent || (m.opacity ?? 1) >= 0.85));
      if (!opaque || worldTop(THREE, obj) <= floor) return;
      obj.castShadow = true;
      count += 1;
    });
  }
  return count;
}

/**
 * How much of its palette colour a face keeps, in linear light.
 *
 * The same arithmetic runs in the shader below; this copy exists so a test
 * can hold it to its one promise — never brighter than the palette, and
 * exactly the palette in full sun.
 *
 * @param n   unit normal {x,y,z}
 * @param sun unit vector toward the sun
 * @param vis 1 in the open, 0 in shadow
 * @param day 0 with no sun, 1 with a full one
 */
export function faceLight(n, sun, vis = 1, day = 1) {
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const dot = n.x * sun.x + n.y * sun.y + n.z * sun.z;
  const facing = clamp(dot / 0.35);
  // Past the edge of shade a slope still tells how squarely it is lit; level
  // ground at any decent sun counts as square, because the palette has
  // already been told how high the sun is.
  const square = 0.78 + 0.22 * clamp(dot / Math.max(sun.y, 0.35));
  const lit = facing * facing * (3 - 2 * facing) * square * vis;
  // Sky from above, a little bounce from the floor: the light in the shade.
  const sky = 0.5 + 0.5 * n.y;
  const shade = 0.36 + 0.12 * sky;
  const night = 0.72 + 0.28 * sky;
  return night + ((shade + (1 - shade) * lit) - night) * day;
}

const SURFACE_VERTEX = /* glsl */`
#include <project_vertex>
{
  vec4 sunP = vec4(transformed, 1.0);
  vec3 sunN = normal;
  #ifdef USE_INSTANCING
    sunP = instanceMatrix * sunP;
    sunN = mat3(instanceMatrix) * sunN;
  #endif
  sunP = modelMatrix * sunP;
  vSunNormal = mat3(modelMatrix) * sunN;
  vSunPos = sunP.xyz;
}`;

const SURFACE_PARS = /* glsl */`
#include <common>
#include <packing>
uniform sampler2D sunMap;
uniform mat4 sunMatrix;
uniform vec3 sunDir;
uniform float sunDay, sunTexel, sunMetres, sunGround;
uniform vec4 lampAt[LAMP_COUNT];
uniform float lampOn;
varying vec3 vSunNormal, vSunPos;
#if GRAIN > 0
float gHash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float gNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(gHash(i), gHash(i + vec3(1,0,0)), f.x), mix(gHash(i + vec3(0,1,0)), gHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(gHash(i + vec3(0,0,1)), gHash(i + vec3(1,0,1)), f.x), mix(gHash(i + vec3(0,1,1)), gHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
// A layer of figure, gone (to its own average) before it is finer than a pixel.
float gLayer(vec3 p) {
  vec3 w = fwidth(p);
  return mix(gNoise(p), 0.5, smoothstep(0.35, 1.0, max(w.x, max(w.y, w.z))));
}
float stoneFigure(vec3 p, vec3 n) {
  float up = step(0.7, abs(n.y));
  #if GRAIN == 1
    // Travertine is sawn across its beds: long bands, and the pits in them.
    vec3 q = mix(vec3(p.xz * 0.5, p.y * 7.0).xzy, vec3(p.x * 0.45, 0.0, p.z * 5.0), up);
    float bed = gLayer(q + gLayer(p * 0.8) * 1.6);
    float pit = gLayer(mix(vec3(p.x * 14.0, p.y * 60.0, p.z * 14.0), vec3(p.x * 14.0, 0.0, p.z * 60.0), up));
    float slab = gHash(floor(mix(vec3(p.xz / 2.2, p.y / 1.03).xzy, vec3(p.x / 1.1, 0.0, p.z / 1.1), up) + 0.013));
    return 1.0 - 0.17 * bed - 0.11 * smoothstep(0.55, 0.90, pit) - 0.07 * mix(slab, 0.5, clamp(max(fwidth(p.x), max(fwidth(p.y), fwidth(p.z))) * 1.5, 0.0, 1.0));
  #elif GRAIN == 2
    // Green marble: dark ground, a few pale veins folded through it.
    vec3 q = p * 1.1 + (gLayer(p * 1.7) - 0.5) * 2.6 + (gLayer(p * 5.0) - 0.5) * 0.7;
    float vein = 1.0 - smoothstep(0.0, 0.085, abs(gLayer(q) - 0.5));
    return 0.66 + 0.24 * gLayer(p * 3.1) + 0.42 * vein * gLayer(p * 0.9 + 7.0);
  #elif GRAIN == 3
    return 1.0 - 0.09 * gLayer(p * vec3(0.7, 0.35, 0.7)) - 0.05 * gLayer(p * vec3(5.0, 1.2, 5.0));
  #elif GRAIN == 4
    // Grass: the wide patches weather makes, and blades close to your feet.
    vec3 q = vec3(p.x, 0.0, p.z);
    return 1.04 - 0.20 * gLayer(q * 0.055) - 0.13 * gLayer(q * 0.6 + 9.0) - 0.20 * gLayer(q * vec3(17.0, 1.0, 11.0));
  #elif GRAIN == 5
    vec3 q = vec3((p.x + p.z) * 11.0, p.y * 0.7, 0.0);
    return 1.05 - 0.24 * gLayer(q + gLayer(p * 0.9) * 2.0) - 0.10 * gLayer(q * vec3(4.0, 1.4, 1.0));
  #else
    // Laid stone: courses of uneven length, each its own shade.
    float row = floor(p.y / 0.17), cut = floor((p.x + p.z) / 0.7 + gHash(vec3(row, 2.0, 5.0)) * 3.0);
    return 1.05 - 0.30 * mix(gHash(vec3(cut, row, 1.0)), 0.5, smoothstep(0.35, 1.0, fwidth(p.y) / 0.17 + fwidth(p.x + p.z) / 0.7)) - 0.14 * gLayer(p * 4.0);
  #endif
}
#endif
float sunTap(vec2 uv, float z) {
  return step(z, unpackRGBAToDepth(texture2D(sunMap, uv)));
}
// Four texels, weighted by where the point falls between them; nine of those
// (four on a phone) make the edge soft without the shimmer of single taps.
float sunSoft(vec2 uv, float z) {
  vec2 t = uv / sunTexel - 0.5, f = fract(t), b = (floor(t) + 0.5) * sunTexel;
  return mix(
    mix(sunTap(b, z), sunTap(b + vec2(sunTexel, 0.0), z), f.x),
    mix(sunTap(b + vec2(0.0, sunTexel), z), sunTap(b + vec2(sunTexel), z), f.x), f.y);
}
float sunVisible(vec3 p, vec3 n) {
  // Step off the wall by about a texel, or the wall shades itself in stripes.
  float off = sunMetres * (0.6 + 1.6 * (1.0 - clamp(dot(n, sunDir), 0.0, 1.0)));
  vec3 c = (sunMatrix * vec4(p + n * off, 1.0)).xyz;
  if (any(lessThan(c, vec3(0.002))) || any(greaterThan(c, vec3(0.998)))) return 1.0;
  float z = c.z - 0.0002, sum = 0.0;
  for (int y = 0; y < SUN_TAPS; y++) for (int x = 0; x < SUN_TAPS; x++)
    sum += sunSoft(c.xy + (vec2(float(x), float(y)) - float(SUN_TAPS - 1) * 0.5) * sunTexel * 0.8, z);
  return sum / float(SUN_TAPS * SUN_TAPS);
}
`;

const SURFACE_LIGHT = /* glsl */`
{
  vec3 n = dot(vSunNormal, vSunNormal) > 0.0001
    ? normalize(vSunNormal) * (gl_FrontFacing ? 1.0 : -1.0)
    : normalize(cross(dFdx(vSunPos), dFdy(vSunPos)));
  float toSun = dot(n, sunDir);
  float facing = clamp(toSun / 0.35, 0.0, 1.0);
  float square = 0.78 + 0.22 * clamp(toSun / max(sunDir.y, 0.35), 0.0, 1.0);
  float lit = facing * facing * (3.0 - 2.0 * facing) * square;
  // Paving and paths lie under the ground's own shadow layer. Shading them
  // here as well would charge them for the same shadow twice.
  float paving = step(0.9, n.y) * step(vSunPos.y, sunGround);
  if (paving < 0.5 && lit * sunDay > 0.001) lit *= sunVisible(vSunPos, n);
  float sky = 0.5 + 0.5 * n.y;
  float shade = 0.36 + 0.12 * sky;
  float night = 0.72 + 0.28 * sky;
  outgoingLight *= mix(mix(night, mix(shade, 1.0, lit), sunDay), 1.0, paving);
  #if GRAIN > 0
    outgoingLight *= stoneFigure(vSunPos, n);
  #endif
  if (lampOn > 0.001) {
    float glow = 0.0;
    for (int i = 0; i < LAMP_COUNT; i++) {
      vec3 to = lampAt[i].xyz - vSunPos;
      float far = dot(to, to), reach = max(0.0, 1.0 - far / (lampAt[i].w * lampAt[i].w));
      // A lamp behind a face does not light it; one beside it still grazes.
      float meets = max(0.0, (dot(n, to) / sqrt(far + 0.01) + 0.15) / 1.15);
      glow += reach * reach * meets / (1.0 + far * 0.10);
    }
    // Lift the stone toward its own hue, and stop short of white.
    vec3 lamp = vec3(1.0, 0.70, 0.42) * glow * 95.0 * lampOn;
    float top = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
    outgoingLight *= max(vec3(1.0), (1.0 + lamp) / (1.0 + lamp.r * top * 1.45));
  }
}
#include <opaque_fragment>`;

/**
 * Teach the estate's flat materials which way they face. Glass, line work
 * and anything carrying a picture stay as they are: a screen is a light, and
 * a photograph already has its own sun in it. `userData.selfLit` marks the
 * rest of what glows: lamps, and the onyx.
 */
export function lightSurfaces(roots, uniforms, taps = 3) {
  let count = 0;
  const seen = new Set();
  for (const root of roots.filter(Boolean)) {
    root.updateWorldMatrix?.(true, true);
    root.traverse?.((obj) => {
      const m = obj.material;
      if (!obj.isMesh || !m?.isMeshBasicMaterial || m.map || m.visible === false) return;
      if (m.transparent || m.userData.selfLit || seen.has(m)) return;
      if (m.userData.sunlit) return;
      seen.add(m);
      m.userData.sunlit = true;
      const grain = GRAIN[m.userData.grain] ?? 0;
      m.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vSunNormal, vSunPos;')
          .replace('#include <project_vertex>', SURFACE_VERTEX);
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', `#define SUN_TAPS ${taps}\n#define LAMP_COUNT ${LAMPS.length}\n#define GRAIN ${grain}\n${SURFACE_PARS}`)
          .replace('#include <opaque_fragment>', SURFACE_LIGHT);
      };
      m.customProgramCacheKey = () => `sunlit-${taps}-${grain}`;
      m.needsUpdate = true;
      count += 1;
    });
  }
  return count;
}

export function buildWorldLighting(THREE, renderer, scene, {
  roots = [],
  deviceMemory = 8,
  coarsePointer = false,
  detailPreview = false,
  groundY = 0.06,
} = {}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.name = 'real-sun-shadow';
  sun.castShadow = true;
  const mapSize = Math.min(renderer.capabilities?.maxTextureSize ?? 4096,
    shadowMapSizeFor({ deviceMemory, coarsePointer, detailPreview }));
  sun.shadow.mapSize.set(mapSize, mapSize);
  sun.shadow.camera.left = -115;
  sun.shadow.camera.right = 115;
  sun.shadow.camera.top = 115;
  sun.shadow.camera.bottom = -115;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 430;
  sun.shadow.bias = -0.00015;
  sun.shadow.normalBias = 0.025;
  sun.target.position.set(0, 0, 0);
  scene.add(sun, sun.target);

  const receiverMaterial = new THREE.ShadowMaterial({
    color: 0x06101a,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const receiver = new THREE.Mesh(new THREE.PlaneGeometry(230, 230), receiverMaterial);
  receiver.name = 'estate-shadow-receiver';
  receiver.rotation.x = -Math.PI / 2;
  // The shadow has to land on the ground you can SEE. The estate's ground
  // is the map plate, and the plate lies at its own level — a few
  // centimetres above the world origin. The receiver used to sit at
  // 0.008, which is UNDER the plate: the shadow was computed, cast,
  // and then buried in the map it was supposed to darken. Nobody could
  // see it because there was nothing to see.
  receiver.position.y = groundY + 0.004;
  receiver.receiveShadow = true;
  receiver.renderOrder = 4;
  scene.add(receiver);

  const casterCount = enableShadowCasters(THREE, roots, receiver.position.y + 0.1);

  // The surfaces read the very map the ground reads. Built here rather than
  // on the first frame, so there is never a frame with a sampler and no map.
  sun.shadow.map = new THREE.WebGLRenderTarget(mapSize, mapSize, {
    minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
  });
  // Three only refreshes the shadow camera when it makes the map itself.
  // Without this line the sun lights ten metres of a 230 m estate.
  sun.shadow.camera.updateProjectionMatrix();
  const uniforms = {
    sunMap: { value: sun.shadow.map.texture },
    sunMatrix: { value: sun.shadow.matrix },
    sunDir: { value: new THREE.Vector3(0, 1, 0) },
    sunDay: { value: 0 },
    sunTexel: { value: 1 / mapSize },
    sunMetres: { value: 230 / mapSize },
    sunGround: { value: receiver.position.y },
    lampAt: { value: LAMPS.map((l) => new THREE.Vector4(...l)) },
    lampOn: { value: 0 },
  };
  const taps = mapSize <= 1024 ? 2 : 3;
  let surfaceCount = lightSurfaces(roots, uniforms, taps);
  /** A model that arrives late (the truck's shell) joins the same sun. */
  const addSurfaces = (root) => { surfaceCount += lightSurfaces([root], uniforms, taps); };

  const setSun = ({ alt = -18, az = 0 } = {}) => {
    const daylight = Math.max(0, Math.min(1, (alt + 1) / 18));
    // Below the horizon there is no sun, and therefore no shadow. The
    // light used to be parked at a fake two degrees all night, which
    // meant the estate kept a shadow from a sun that had set.
    const lit = alt > 0;
    // The direction is floored just above the horizon so the shadow
    // camera stays stable at grazing angles; the visibility is not.
    const v = sunVector(Math.max(alt, 1.5), az);
    sun.position.set(v.x, v.y, v.z);
    sun.visible = lit;
    sun.intensity = daylight;
    // Long low shadows are present but quieter; midday contact remains crisp.
    receiverMaterial.opacity = lit ? 0.42 * Math.pow(daylight, 0.6) : 0;
    receiver.visible = lit;
    uniforms.sunDir.value.copy(sun.position).normalize();
    uniforms.sunDay.value = lit ? Math.pow(daylight, 0.6) : 0;
    uniforms.lampOn.value = lampsAt(alt);
    return { daylight, position: v, lit };
  };

  return { sun, receiver, receiverMaterial, mapSize, casterCount, setSun, groundY,
    uniforms, addSurfaces, get surfaceCount() { return surfaceCount; } };
}
