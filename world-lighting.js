/**
 * WORLD LIGHTING — one real sun, one restrained shadow layer.
 *
 * The estate deliberately uses MeshBasicMaterial so its architectural
 * colours remain exact through dawn, noon and night. Converting every house
 * to a lit material would make the palette and the physical sun compete.
 * Three.js can still cast those meshes into a ShadowMaterial, however, which
 * gives feet, columns, trees and the truck contact with the ground while the
 * colour system remains the single source of daylight.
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
  if (deviceMemory <= 4 || coarsePointer) return 1024;
  return detailPreview && deviceMemory >= 8 ? 4096 : 2048;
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
    return { daylight, position: v, lit };
  };

  return { sun, receiver, receiverMaterial, mapSize, casterCount, setSun, groundY };
}
