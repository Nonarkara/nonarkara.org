/** Procedural horizon: quiet mountain rings plus Khao Yai to the north-east. */

const fract = (n) => n - Math.floor(n);
const noise = (n, seed) => fract(Math.sin(n * 91.17 + seed * 37.31) * 43758.5453);

/** Deterministic ridge height, exported so the horizon can be tested. */
export function ridgeHeight(i, count, layer = 0) {
  const a = (i / count) * Math.PI * 2;
  const broad = 0.48 + 0.22 * Math.sin(a * (3 + layer) + layer * 1.7) +
    0.13 * Math.sin(a * (7 + layer * 2) - 0.8);
  const detail = (noise(i, layer + 11) - 0.5) * 0.16;
  return Math.max(0.14, Math.min(0.92, broad + detail));
}

// Bangkok → Khao Yai is roughly north-east. The silhouette is intentionally
// a landmark profile rather than a claim to be a survey-grade terrain model:
// a long forested table with two shoulders, not a generic alpine triangle.
export const KHAO_YAI_BEARING = 51;

export function khaoYaiHeight(offsetDeg) {
  const off = Math.max(-40, Math.min(40, offsetDeg));
  const broad = 0.48 * Math.exp(-Math.pow(off / 31, 6));
  const west = 0.24 * Math.exp(-Math.pow((off + 10) / 7.5, 2));
  const east = 0.29 * Math.exp(-Math.pow((off - 9) / 6.5, 2));
  const saddle = 0.07 * Math.exp(-Math.pow(off / 4.2, 2));
  return Math.max(0.03, broad + west + east - saddle);
}

export function buildMountains(THREE, scene) {
  const group = new THREE.Group();
  group.name = 'mountain-horizon';
  const layers = [
    { radius: 270, base: -9, height: 37, color: 0x253442, opacity: 0.68, seed: 0 },
    { radius: 235, base: -7, height: 27, color: 0x304453, opacity: 0.62, seed: 1 },
    { radius: 205, base: -5, height: 18, color: 0x3a505c, opacity: 0.54, seed: 2 },
  ];
  const count = 144;
  const materials = [];

  for (const layer of layers) {
    const vertices = [];
    const indices = [];
    for (let i = 0; i <= count; i++) {
      const j = i % count;
      const a = (j / count) * Math.PI * 2;
      const x = Math.sin(a) * layer.radius;
      const z = -Math.cos(a) * layer.radius;
      const y = layer.base + ridgeHeight(j, count, layer.seed) * layer.height;
      vertices.push(x, layer.base, z, x, y, z);
      if (i < count) {
        const k = i * 2;
        indices.push(k, k + 1, k + 3, k, k + 3, k + 2);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(indices);
    const material = new THREE.MeshBasicMaterial({
      color: layer.color,
      transparent: true,
      opacity: layer.opacity,
      depthWrite: false,
      fog: true,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = -20 + layer.seed;
    group.add(mesh);
    materials.push({ material, layer });
  }

  // A directional landmark within the rings. It is only 81 vertices and
  // shares the same untextured language, so phones pay almost nothing for
  // a horizon that now has a place and an orientation.
  const landmarkMaterial = new THREE.MeshBasicMaterial({
    color: 0x263f3a,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    fog: true,
    side: THREE.DoubleSide,
  });
  {
    const radius = 218;
    const base = -4;
    const span = 40;
    const segments = 80;
    const vertices = [];
    const indices = [];
    for (let i = 0; i <= segments; i++) {
      const offset = -span + (i / segments) * span * 2;
      const bearing = (KHAO_YAI_BEARING + offset) * Math.PI / 180;
      const x = Math.sin(bearing) * radius;
      const z = -Math.cos(bearing) * radius;
      const y = base + khaoYaiHeight(offset) * 34;
      vertices.push(x, base, z, x, y, z);
      if (i < segments) {
        const k = i * 2;
        indices.push(k, k + 1, k + 3, k, k + 3, k + 2);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(indices);
    const landmark = new THREE.Mesh(geometry, landmarkMaterial);
    landmark.name = 'khao-yai-ridge';
    landmark.renderOrder = -16;
    landmark.userData = { landmark: 'KHAO YAI', bearing: KHAO_YAI_BEARING };
    group.add(landmark);
  }

  scene.add(group);

  const mixHex = (a, b, t) => {
    const m = (s) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t);
    return (m(16) << 16) | (m(8) << 8) | m(0);
  };

  return {
    group,
    materials,
    setPalette(palette, sunAlt) {
      const daylight = Math.max(0, Math.min(1, (sunAlt + 8) / 48));
      materials.forEach(({ material, layer }, i) => {
        const nightRidge = [0x172532, 0x1d3040, 0x284252][i];
        const dayRidge = mixHex(palette.bg, palette.podium, 0.52 + i * 0.10);
        const cool = mixHex(nightRidge, dayRidge, daylight);
        const dusk = mixHex(cool, 0x6d4435, Math.max(0, 1 - Math.abs(sunAlt) / 12) * 0.34);
        material.color.setHex(dusk);
        material.opacity = layer.opacity * (0.82 + daylight * 0.18);
      });
      const landmarkNight = 0x18312c;
      const landmarkDay = mixHex(palette.bg, 0x315a45, 0.58);
      landmarkMaterial.color.setHex(mixHex(landmarkNight, landmarkDay, daylight));
      landmarkMaterial.opacity = 0.60 + daylight * 0.16;
    },
  };
}

/**
 * THE DAY SKY — a real one is not one colour.
 *
 * Overhead it is the palette's own blue. Toward the horizon it thins to the
 * haze that the fog is made of, so the land and the air meet without a line.
 * And the sun is in it, where the astronomy says it is: the shadows on the
 * ground have always pointed away from something, and now it can be seen.
 *
 * It is drawn first and opaque: a transparent dome is sorted after the
 * houses and paints over them. When the floor goes to glass it gives way to
 * the scene's own background, because looking down is where the map lives.
 */
export function hazeFor(palette, sunAlt) {
  const ch = (h, s) => (h >> s) & 255;
  const mix = (a, b, t) => [16, 8, 0].reduce((o, s) =>
    o | (Math.round(ch(a, s) + (ch(b, s) - ch(a, s)) * t) << s), 0);
  const day = Math.max(0, Math.min(1, (sunAlt - 2) / 14));
  const low = Math.max(0, 1 - Math.abs(sunAlt - 2) / 10);
  return mix(mix(palette.bg, 0xe9eef0, 0.06 + 0.44 * day), 0xd08a55, low * 0.42);
}

export function buildDaySky(THREE, scene) {
  const uniforms = {
    zenith: { value: new THREE.Color() },
    haze: { value: new THREE.Color() },
    sunDir: { value: new THREE.Vector3(0, -1, 0) },
    sunUp: { value: 0 },
    behind: { value: new THREE.Color() },
    room: { value: 1 },
    cloud: { value: 0 },                 // the share of sky covered, as reported
    drift: { value: 0 },
  };
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(900, 48, 32),
    new THREE.ShaderMaterial({
      uniforms, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
      vertexShader: `varying vec3 vDir;
void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec3 zenith, haze, sunDir, behind; uniform float sunUp, room, cloud, drift; varying vec3 vDir;
float sHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float sNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(sHash(i), sHash(i + vec2(1,0)), f.x), mix(sHash(i + vec2(0,1)), sHash(i + vec2(1,1)), f.x), f.y); }
float sHeap(vec2 p) { float a = 0.0, k = 0.5; for (int i = 0; i < 5; i++) { a += k * sNoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.0; k *= 0.5; } return a; }
void main() {
  vec3 d = normalize(vDir);
  float up = max(d.y, 0.0);
  vec3 c = mix(haze, zenith, 1.0 - exp(-up * 5.5));
  float s = max(dot(d, sunDir), 0.0);
  vec3 warm = mix(vec3(1.0, 0.62, 0.34), vec3(1.0, 0.97, 0.90), smoothstep(0.03, 0.35, sunDir.y));
  c = mix(c, warm, sunUp * (0.34 * pow(s, 90.0) + 0.16 * pow(s, 10.0)));
  // Half a degree across, as it is, with an edge a pixel can hold.
  c = mix(c, vec3(1.0, 0.98, 0.93), sunUp * smoothstep(0.99992, 0.99997, s));
  // Cloud, as much of it as the weather report says and no more. A flat
  // deck seen from below, so it crowds together toward the horizon.
  if (cloud > 0.02 && d.y > 0.015) {
    vec2 p = d.xz / (d.y + 0.16) * 1.15 + vec2(drift, drift * 0.4);
    float heap = sHeap(p), edge = mix(0.74, 0.22, cloud);
    float body = smoothstep(edge, edge + 0.20, heap);
    // Lit from the sun's side: thinner toward the light is brighter.
    float lit = clamp(0.5 + (heap - sHeap(p + normalize(sunDir.xz + 0.001) * 0.22)) * 2.6, 0.0, 1.0);
    float level = dot(c, vec3(0.3, 0.6, 0.1));
    vec3 bright = mix(c * 1.5 + 0.004, mix(vec3(0.95), warm, 0.35), sunUp * smoothstep(0.02, 0.3, level));
    vec3 veil = mix(mix(haze, zenith, 0.35) * mix(1.0, 0.82, cloud), bright, lit * 0.75 + 0.1);
    c = mix(c, veil, body * 0.88 * smoothstep(0.015, 0.16, d.y));
  }
  gl_FragColor = vec4(mix(behind, c, room), 1.0);
  #include <colorspace_fragment>
  // Half a step of grain on the finished colour, or a gradient this wide
  // shows its 8-bit bands. Before the conversion it was six steps at night.
  gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
}`,
    }));
  dome.name = 'day-sky';
  dome.renderOrder = -100;
  dome.frustumCulled = false;
  scene.add(dome);
  return {
    dome, uniforms,
    set(palette, sun, hazeHex) {
      uniforms.zenith.value.setHex(palette.bg);
      uniforms.haze.value.setHex(hazeHex);
      const alt = sun.alt * Math.PI / 180, az = sun.az * Math.PI / 180;
      uniforms.sunDir.value.set(Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt));
      uniforms.sunUp.value = Math.max(0, Math.min(1, (sun.alt + 1) / 3));
    },
  };
}
