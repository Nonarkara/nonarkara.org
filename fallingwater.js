/**
 * FALLINGWATER — Frank Lloyd Wright, Bear Run, Pennsylvania, 1935–39.
 *
 * Rebuilt 2026-08-11 after the owner's verdict on v1: "looks nothing
 * like the Falling Water." He was right. V1 buried two parallel trays
 * behind a khaki ziggurat of rock, and ran the water down a staircase
 * of boxes IN FRONT of the house. Every one of those choices misses
 * what the building is. The four moves that ARE Fallingwater, from the
 * canonical downstream view:
 *
 *   1. CROSSED TRAYS. The living tray runs broad, PARALLEL to the
 *      falls; the master tray above runs PERPENDICULAR, cantilevered
 *      past the living tray's front edge. The cross is the icon —
 *      two parallel trays are just shelves.
 *   2. THE WATER COMES OUT FROM UNDER THE HOUSE. Wright put the house
 *      ON the falls, not facing them. The stream slides beneath the
 *      living tray and drops twice — a short fall, a ledge, then the
 *      big fall into the plunge pool. You never see where it starts;
 *      that shadow under the cantilever is the whole drama.
 *   3. THE CHIMNEY CLUSTER OUT-CLIMBS EVERYTHING. Rough vertical stone
 *      rising past the top tray — the one vertical in a composition of
 *      horizontals. One amber hearth opening at living level.
 *   4. ROCK SUPPORTS, NEVER DOMINATES. Dark ledges grip the trays from
 *      below and behind; the pale bands own the silhouette. When the
 *      rock is the composition you have built a quarry.
 *
 * Walk: approach climbs from the SE to the +X door; the living terrace
 * is the floor you stand on. Same return shape as buildPavilion.
 */

export const PLAN = {
  name: 'FALLINGWATER',
  // SE of the Pavilion — denser estate, hill clear of Farnsworth south.
  origin: { x: 48, z: -28 },

  livingY: 3.2,
  upperY: 5.9,
  roofY: 8.6,
  slabT: 0.8,               // trays are THICK pale bands, not wafers

  // Living tray — broad in X, parallel to the falls edge.
  living: { w: 15.0, d: 7.0, x: 0.2, z: 1.6 },
  // Master tray — CROSSED: narrow in X, deep in Z, shooting past the
  // living tray's front edge and over the first fall.
  upper:  { w: 6.2, d: 9.0, x: -1.6, z: 1.8 },
  // Study tray — the third, smallest, top west.
  study:  { w: 4.6, d: 4.0, x: -3.6, z: -1.6, y: 8.3 },
  // Rear service mass tying into the hill.
  rear:   { w: 6.0, d: 3.8, x: 0.6, z: -5.2 },

  // Stone chimney cluster — h must clear every tray (test contract).
  core: { x: -2.0, z: -3.6, w: 2.6, d: 3.2, h: 11.0 },
  core2: { x: 0.9, z: -4.3, w: 1.8, d: 2.4, h: 8.8 },

  // Glass band height on living level (ribbon, not full height).
  glassH: 1.7,
  glassT: 0.08,
  door: { x: 2.2, half: 0.85 },

  // Hill — crest behind (−Z), falls toward the stream (+Z). The WALKED
  // hill keeps its height (the approach must climb); the DRAWN rock is
  // now narrow and dark so the trays own the silhouette.
  hill: {
    x0: -18, x1: 18,
    z0: -20, z1: 14,
    crestZ: -10,
    crestY: 5.4,
  },

  // The falls. zTop is the FIRST drop — under the living tray's front
  // edge, in its shadow. zBot is the base of the SECOND, big drop.
  // tiers = upper ledge, fall 1, mid ledge, fall 2.
  stream: {
    halfW: 2.8,
    zTop: 4.9,
    zBot: 6.9,
    yTop: 1.9,
    yBot: 0.05,
    tiers: 4,
    bands: 6,
  },

  // The hatch stair — Wright's suspended steps from the living level
  // down toward the stream. The second exit; a terrace with one door
  // is a dead end, and the real house solved it the same way.
  stair: { x: -3.6, halfW: 0.65, z0: 5.05, z1: 8.65, yTop: 3.2, yBot: 0.15 },

  // Approach from the SE, looking into the shadow under the trays.
  spawn: { x: 9.5, y: 1.65, z: 16, lookAt: { x: 0, y: 3.4, z: 3 } },

  // Half-width of the walked approach corridor (spawn → +X door). The
  // ramp patch and the drawn ramp slab both read this, so the stone you
  // see is exactly as wide as the path you can walk.
  approachHalfW: 1.6,

  // Shadow void under the master tray — the near-black volume that makes
  // the tray read as floating. One object, two consumers: the draw site
  // and colliderBoxes. It is 92%-opaque; letting the camera stand inside
  // it blacks out the screen, so it must collide.
  voidBox: { x: -1.2, z: -0.4, w: 5.4, d: 3.4 },
};

/** Hill height at local (x,z). Null outside the hill footprint. */
export function hillHeight(x, z, plan = PLAN) {
  const H = plan.hill;
  if (x < H.x0 || x > H.x1 || z < H.z0 || z > H.z1) return null;
  // Peak at crestZ (behind the house); fall toward the stream (+Z).
  // The profile is TRIANGULAR in z — zero at both z edges of the
  // footprint. The old ramp bottomed out at 0.7 on the −Z side, which
  // left a 2.7m vertical cliff where the hill met the plain; ground
  // that meets the plain must reach the plain.
  const t = z <= H.crestZ
    ? (z - H.z0) / (H.crestZ - H.z0)
    : 1 - (z - H.crestZ) / (H.z1 - H.crestZ);
  // Flank falloff 1 − u³: stays near full height across most of the
  // width (0.70 at two-thirds out, so the flanks still read off-axis)
  // yet reaches exactly zero at the ±x edge — no side cliffs. The old
  // form floored at half height on the flanks for the same cliff bug.
  // Cubic rather than a fractional power on purpose: a fractional
  // exponent has infinite slope at the rim, which the ~1m drawn mesh
  // cannot follow — walked and drawn would split exactly at the edge.
  const hw = (H.x1 - H.x0) / 2;
  const u = Math.min(1, Math.abs(x - (H.x0 + H.x1) / 2) / hw);
  const edge = 1 - u * u * u;
  const y = H.crestY * t * t * edge;
  // Carve the stream channel: under the house, over both falls, and
  // through the plunge pool, the ground is streambed, not hillside.
  const S = plan.stream;
  if (z > -2 && z < S.zBot + 6 && Math.abs(x) < S.halfW + 0.6) {
    return Math.min(y, 0.15);
  }
  return y;
}

export function colliderBoxes(plan = PLAN) {
  const out = [];
  const c = plan.core;
  // Core is FIRST — test contract.
  out.push({
    minX: c.x - c.w / 2, maxX: c.x + c.w / 2,
    minZ: c.z - c.d / 2, maxZ: c.z + c.d / 2,
  });
  const c2 = plan.core2;
  out.push({
    minX: c2.x - c2.w / 2, maxX: c2.x + c2.w / 2,
    minZ: c2.z - c2.d / 2, maxZ: c2.z + c2.d / 2,
  });

  // Living perimeter — parapet edges + glass runs with door gap.
  // Height-scoped so the streambed under the cantilever stays walkable.
  const L = plan.living;
  const ly0 = plan.livingY - 0.1;
  const ly1 = plan.livingY + plan.glassH + 0.2;
  const hw = L.w / 2, hd = L.d / 2;
  const lx = L.x, lz = L.z;
  const T = plan.glassT;
  const d = plan.door;

  // +Z front parapet — you feel the edge over the falls. Split around
  // the hatch-stair gap so the stair is enterable.
  const st = plan.stair;
  out.push({
    minX: lx - hw, maxX: st.x - st.halfW,
    minZ: lz + hd - 0.14, maxZ: lz + hd + 0.06,
    minY: ly0, maxY: plan.livingY + 0.6,
  });
  out.push({
    minX: st.x + st.halfW, maxX: lx + hw,
    minZ: lz + hd - 0.14, maxZ: lz + hd + 0.06,
    minY: ly0, maxY: plan.livingY + 0.6,
  });
  // −Z rear glass wall of living (against core/hill)
  out.push({
    minX: lx - hw, maxX: lx + hw,
    minZ: lz - hd - T, maxZ: lz - hd + T,
    minY: ly0, maxY: ly1,
  });
  // −X parapet
  out.push({
    minX: lx - hw - T, maxX: lx - hw + T,
    minZ: lz - hd, maxZ: lz + hd,
    minY: ly0, maxY: ly1,
  });
  // +X side — door gap at door.x along z
  out.push({
    minX: lx + hw - T, maxX: lx + hw + T,
    minZ: lz - hd, maxZ: lz + d.x - d.half,
    minY: ly0, maxY: ly1,
  });
  out.push({
    minX: lx + hw - T, maxX: lx + hw + T,
    minZ: lz + d.x + d.half, maxZ: lz + hd,
    minY: ly0, maxY: ly1,
  });

  // Rear mass
  const R = plan.rear;
  out.push({
    minX: R.x - R.w / 2, maxX: R.x + R.w / 2,
    minZ: R.z - R.d / 2, maxZ: R.z + R.d / 2,
    minY: plan.livingY - 0.2, maxY: plan.roofY,
  });

  // The shadow void under the master tray is drawn at 92% opacity on
  // the walkable living terrace; a camera inside it sees near-black.
  // Collide the exact drawn volume so the darkness stays scenery.
  const V = plan.voidBox;
  out.push({
    minX: V.x - V.w / 2, maxX: V.x + V.w / 2,
    minZ: V.z - V.d / 2, maxZ: V.z + V.d / 2,
    minY: plan.livingY - 0.1, maxY: plan.upperY,
  });

  // The rock lip the water pours over — solid up to the upper ledge,
  // so nobody walks through the waterfall into stone.
  const S = plan.stream;
  out.push({
    minX: -S.halfW - 1.6, maxX: S.halfW + 1.6,
    minZ: -1.5, maxZ: S.zTop,
    minY: 0, maxY: S.yTop,
  });

  return out;
}

/**
 * Floor patches: hill approach, living terrace, SE approach ramp.
 */
export function floorPatches(plan = PLAN) {
  const L = plan.living;
  const hw = L.w / 2, hd = L.d / 2;
  const out = [];

  out.push({
    kind: 'hill',
    heightAt(x, z) {
      // Don't own the living footprint — the terrace patch does.
      if (Math.abs(x - L.x) <= hw + 0.05 && Math.abs(z - L.z) <= hd + 0.05) {
        return null;
      }
      return hillHeight(x, z, plan);
    },
  });

  out.push({
    kind: 'living',
    heightAt(x, z) {
      if (Math.abs(x - L.x) > hw + 0.05) return null;
      if (Math.abs(z - L.z) > hd + 0.05) return null;
      return plan.livingY;
    },
  });

  // The hatch stair — a steep continuous descent (Wright's real stair
  // is nearly this steep). Continuous slope keeps every frame's floor
  // change under FLOOR_STEP in both directions.
  out.push({
    kind: 'stair',
    heightAt(x, z) {
      const st = plan.stair;
      if (Math.abs(x - st.x) > st.halfW + 0.05) return null;
      if (z < st.z0 - 0.05 || z > st.z1 + 0.05) return null;
      const t = Math.max(0, Math.min(1, (z - st.z0) / (st.z1 - st.z0)));
      return st.yTop + (st.yBot - st.yTop) * t;
    },
  });

  // Approach ramp: SE spawn → +X living door. Continuous rise so each
  // frame stays under FLOOR_STEP (0.55). Path is a 3.2m-wide corridor.
  out.push({
    kind: 'approach',
    heightAt(x, z) {
      const doorX = L.x + hw;
      const doorZ = L.z + plan.door.x;
      const spawnX = plan.spawn.x;
      const spawnZ = plan.spawn.z;
      // Parametrize by how far we are from spawn toward the door (0..1).
      const alongZ = (spawnZ - z) / (spawnZ - doorZ);
      if (alongZ < -0.05 || alongZ > 1.05) return null;
      const along = Math.max(0, Math.min(1, alongZ));
      const xCenter = spawnX + (doorX - spawnX) * along;
      if (Math.abs(x - xCenter) > plan.approachHalfW) return null;
      return along * plan.livingY;
    },
  });

  return out;
}

export function paint(M, p) {
  // The trays STAY pale — they are the building. Bright ochre concrete,
  // lightly tuned by daylight travertine.
  M.terrace.color.setHex(mix(0xebdcae, p.travertine, 0.20));
  M.stone.color.setHex(mix(0x7a6e5a, p.bg, 0.15));
  M.glass.color.setHex(p.water);
  M.water.color.setHex(mix(p.water, 0x3a6a7a, 0.4));
  // The rock recedes: dark slate-moss, barely touched by the palette.
  M.hill.color.setHex(mix(0x272e26, p.podium, 0.12));
  M.foam.color.setHex(mix(0xc8d4da, p.travertine, 0.25));
  // The cascade is part of the estate's light.
  for (const c of M.cascadeSheets) c.color.setHex(mix(p.water, 0x3a6a7a, 0.4));
  for (const c of M.cascadeBands)  c.color.setHex(mix(0xc8d4da, p.travertine, 0.25));
}

const mix = (a, b, t) => {
  const m = (s) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t);
  return (m(16) << 16) | (m(8) << 8) | m(0);
};

export function buildFallingwater(THREE, scene, opts = {}) {
  const dark = opts.dark !== false;
  const G = new THREE.Group();
  G.position.set(PLAN.origin.x, 0, PLAN.origin.z);
  scene.add(G);

  const mat = (c, o = 1) => new THREE.MeshBasicMaterial({
    color: c, side: THREE.DoubleSide,
    transparent: o < 1, opacity: o, depthWrite: o > 0.55,
  });
  const line = new THREE.LineBasicMaterial({
    color: dark ? 0x8b98a6 : 0x4a5058, transparent: true, opacity: 0.45,
  });
  const amberLine = new THREE.LineBasicMaterial({
    color: 0xf59e0b, transparent: true, opacity: 0.5,
  });

  const MATS = {
    stone:   mat(dark ? 0x605646 : 0x8a7e6b),
    terrace: mat(dark ? 0xd0c090 : 0xebdcae),
    glass:   mat(dark ? 0x080d12 : 0xa8bcc8, 0.22),
    water:   mat(dark ? 0x1a3848 : 0x3a7080, 0.6),
    hill:    mat(dark ? 0x1b201a : 0x323a33),
    foam:    mat(dark ? 0xbfd8e5 : 0xe4f0f6, 0.8),
    // Cascade materials live here so paint() can recolour them when the
    // sun moves. Each sheet/band has its own material (the run animates
    // opacity per-entity), but the colour is set together by the palette.
    cascadeSheets: [],
    cascadeBands:  [],
  };
  for (const [m, g] of Object.entries({ stone: 'rubble', terrace: 'plaster', hill: 'grass' })) MATS[m].userData.grain = g;

  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const edges = (w, h, d, m = line) =>
    new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)), m);
  const at = (o, x, y, z) => { o.position.set(x, y, z); G.add(o); return o; };

  // ── The hill itself — the SAME ground the walker climbs ──
  // hillHeight() is the walked terrain; drawing anything else means the
  // feet and the eyes disagree (they did: visitors rose metres on
  // invisible ground). One displaced plane sampled straight from the
  // function, in the rock material, makes walked == drawn by
  // construction.
  {
    const H = PLAN.hill;
    const hillW = H.x1 - H.x0, hillD = H.z1 - H.z0;
    const cx = (H.x0 + H.x1) / 2, cz = (H.z0 + H.z1) / 2;
    // ~1m grid — enough to follow the crest curve and the stream notch.
    const geo = new THREE.PlaneGeometry(
      hillW, hillD, Math.round(hillW), Math.round(hillD));
    const pos = geo.attributes.position;
    // The plane is authored in XY and the mesh rotated flat (−90° about
    // X), which maps local (x, y, z) → world (x, z, −y): so displace
    // local z with the sampled height. The +0.02 keeps the zero-height
    // rim from z-fighting the estate's grass plane.
    for (let i = 0; i < pos.count; i++) {
      const wx = cx + pos.getX(i);
      const wz = cz - pos.getY(i);
      pos.setZ(i, (hillHeight(wx, wz, PLAN) ?? 0) + 0.02);
    }
    geo.computeVertexNormals();
    const hillMesh = new THREE.Mesh(geo, MATS.hill);
    hillMesh.rotation.x = -Math.PI / 2;
    at(hillMesh, cx, 0, cz);
  }

  // ── Rock — behind and BELOW, never in front ──────────────
  // Dark strata gripping the house. Half v1's footprint, a third of
  // its visual weight; ledges poke through the drawn hill as strata.
  const ledges = [
    // Crest behind the house.
    { w: 20, d: 9,  h: 2.2, x: 0,    y: 1.1, z: -13 },
    { w: 15, d: 7,  h: 2.0, x: -1,   y: 2.6, z: -10 },
    { w: 11, d: 5,  h: 1.8, x: -1.5, y: 3.9, z: -7.6 },
    // Side flanks, low and dark.
    { w: 4,  d: 10, h: 1.8, x: -12,  y: 1.0, z: -5 },
    { w: 3.5,d: 8,  h: 1.4, x: 11.5, y: 0.8, z: -4 },
  ];
  for (const l of ledges) {
    at(box(l.w, l.h, l.d, MATS.hill), l.x, l.y, l.z);
    at(edges(l.w, l.h, l.d), l.x, l.y, l.z);
  }

  // The ledge the falls pour over — two strata directly under the
  // living tray. This is the rock the house actually grips.
  const strata = [
    { w: 9.5, d: 6.0, h: 1.9, x: 0,   y: 0.95, z: 1.6 },
    { w: 7.5, d: 3.2, h: 0.9, x: 0.5, y: 0.45, z: 4.4 },
  ];
  for (const s of strata) {
    at(box(s.w, s.h, s.d, MATS.hill), s.x, s.y, s.z);
    at(edges(s.w, s.h, s.d), s.x, s.y, s.z);
  }

  // Approach ramp — ONE inclined slab whose top surface is the same
  // plane the 'approach' floor patch walks (spawn → +X door, rising
  // 0 → livingY). The old four shelves topped out half a metre to a
  // metre BELOW the walked corridor, so the climb happened on air.
  {
    const doorX = PLAN.living.x + PLAN.living.w / 2;
    const doorZ = PLAN.living.z + PLAN.door.x;
    const sx = PLAN.spawn.x, sz = PLAN.spawn.z;
    const dx = doorX - sx, dz = doorZ - sz, run = Math.hypot(dx, dz);
    const ramp = box(PLAN.approachHalfW * 2, 0.5,
      Math.hypot(run, PLAN.livingY), MATS.hill);
    // Centre the 0.5m slab so its TOP face carries the walked plane:
    // mid-climb the walk height is livingY/2, hence centre 0.25 lower.
    ramp.position.set((sx + doorX) / 2, PLAN.livingY / 2 - 0.25, (sz + doorZ) / 2);
    ramp.rotation.order = 'YXZ';
    ramp.rotation.y = Math.atan2(dx, dz);
    ramp.rotation.x = -Math.atan2(PLAN.livingY, run);
    G.add(ramp);
  }

  // ── Chimney cluster — the one vertical ───────────────────
  const c = PLAN.core;
  at(box(c.w, c.h, c.d, MATS.stone), c.x, c.h / 2, c.z);
  at(edges(c.w, c.h, c.d), c.x, c.h / 2, c.z);
  const c2 = PLAN.core2;
  at(box(c2.w, c2.h, c2.d, MATS.stone), c2.x, c2.h / 2, c2.z);
  at(edges(c2.w, c2.h, c2.d), c2.x, c2.h / 2, c2.z);

  // Stone COURSING — Wright's Pottsville sandstone is laid in long
  // rough strata, and those horizontal lines are half of what the eye
  // recognises as "that chimney". Hairline loops every course.
  {
    const coursePts = [];
    const loop = (m, y) => {
      const hx = m.w / 2 + 0.012, hz = m.d / 2 + 0.012;
      const corners = [
        [m.x - hx, m.z - hz], [m.x + hx, m.z - hz],
        [m.x + hx, m.z + hz], [m.x - hx, m.z + hz],
      ];
      for (let i = 0; i < 4; i++) {
        const a = corners[i], b = corners[(i + 1) % 4];
        coursePts.push(new THREE.Vector3(a[0], y, a[1]), new THREE.Vector3(b[0], y, b[1]));
      }
    };
    for (let y = 0.55; y < c.h; y += 0.55) loop(c, y);
    for (let y = 0.55; y < c2.h; y += 0.55) loop(c2, y);
    const courseMat = new THREE.LineBasicMaterial({
      color: dark ? 0x5c5346 : 0x8a8070, transparent: true, opacity: 0.35,
    });
    G.add(new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(coursePts), courseMat));
  }

  // Shadow voids — the near-black glass volumes between the trays.
  // The trays read as floating precisely because what carries them
  // reads as nothing. One dark box under each upper tray.
  const voidMat = mat(dark ? 0x05080b : 0x14181c, 0.92);
  // Master-tray void reads its footprint from PLAN.voidBox — the same
  // rectangle colliderBoxes solidifies, so drawn dark == blocked dark.
  const V = PLAN.voidBox;
  at(box(V.w, PLAN.upperY - PLAN.slabT - PLAN.livingY - 0.02, V.d, voidMat),
    V.x, (PLAN.livingY + PLAN.upperY - PLAN.slabT) / 2, V.z);
  at(box(3.6, PLAN.study.y - PLAN.slabT - PLAN.upperY - 0.02, 2.8, voidMat),
    PLAN.study.x + 0.3, (PLAN.upperY + PLAN.study.y - PLAN.slabT) / 2, PLAN.study.z + 0.3);
  // Amber hearth — the one accent.
  // Thin in X, not Z: it sits on the chimney's +X face, so a Z-thin box had
  // half of itself buried in the stone and half floating free.
  const hearth = box(0.12, 1.1, 1.4, mat(0xf59e0b, 0.35));
  at(hearth, c.x + c.w / 2 + 0.06, PLAN.livingY + 0.7, c.z + 0.4);
  at(edges(0.12, 1.1, 1.4, amberLine), c.x + c.w / 2 + 0.06, PLAN.livingY + 0.7, c.z + 0.4);

  // ── The trays — thick pale bands, crossed ─────────────────
  const trayBand = (w, d, x, topY, z) => {
    const t = PLAN.slabT;
    at(box(w, t, d, MATS.terrace), x, topY - t / 2, z);
    at(edges(w, t, d), x, topY - t / 2, z);
  };
  const parapet = (w, d, x, y, z) => {
    at(box(w, 0.45, d, MATS.terrace), x, y + 0.225, z);
    at(edges(w, 0.45, d), x, y + 0.225, z);
  };

  // Living tray: walk level = PLAN.livingY = top of the band.
  const L = PLAN.living;
  const hw = L.w / 2, hd = L.d / 2;
  trayBand(L.w, L.d, L.x, PLAN.livingY, L.z);
  const lTop = new THREE.Mesh(new THREE.PlaneGeometry(L.w - 0.1, L.d - 0.1), MATS.terrace);
  lTop.rotation.x = -Math.PI / 2;
  at(lTop, L.x, PLAN.livingY + 0.004, L.z);
  // Parapets: front and both sides (rear is glass to the hill). The
  // front band is split at the hatch-stair gap.
  const st = PLAN.stair;
  {
    const x0 = L.x - hw, gapA = st.x - st.halfW, gapB = st.x + st.halfW, x1 = L.x + hw;
    parapet(gapA - x0, 0.16, (x0 + gapA) / 2, PLAN.livingY, L.z + hd - 0.08);
    parapet(x1 - gapB, 0.16, (gapB + x1) / 2, PLAN.livingY, L.z + hd - 0.08);
  }
  parapet(0.16, L.d, L.x - hw + 0.08, PLAN.livingY, L.z);
  // +X parapet: two segments framing the SAME opening the collider and
  // glass leave at door.x ± door.half. The old single run put visible
  // parapet across walkable doorway and left walkable-looking gap over
  // invisible wall — drawn opening and real opening must be one thing.
  {
    const pz0 = L.z - hd, pz1 = L.z + PLAN.door.x - PLAN.door.half;
    const pz2 = L.z + PLAN.door.x + PLAN.door.half, pz3 = L.z + hd;
    parapet(0.16, pz1 - pz0, L.x + hw - 0.08, PLAN.livingY, (pz0 + pz1) / 2);
    parapet(0.16, pz3 - pz2, L.x + hw - 0.08, PLAN.livingY, (pz2 + pz3) / 2);
  }

  // Master tray: CROSSED — deep in Z, its nose past the living edge,
  // hanging over the first fall.
  const U = PLAN.upper;
  trayBand(U.w, U.d, U.x, PLAN.upperY, U.z);
  parapet(U.w, 0.14, U.x, PLAN.upperY, U.z + U.d / 2 - 0.07);
  parapet(0.14, U.d, U.x - U.w / 2 + 0.07, PLAN.upperY, U.z);
  parapet(0.14, U.d, U.x + U.w / 2 - 0.07, PLAN.upperY, U.z);

  // Study tray: smallest, top, west.
  const Y = PLAN.study;
  trayBand(Y.w, Y.d, Y.x, Y.y, Y.z);
  parapet(Y.w, 0.13, Y.x, Y.y, Y.z + Y.d / 2 - 0.065);

  // ── Glass ribbons with mullion rhythm ─────────────────────
  // Wright's window walls read as thin vertical lines. Hairlines only;
  // amber stays with the hearth.
  const T = PLAN.glassT;
  const mullions = (w, h, x, y, z, alongX) => {
    const pts = [];
    const n = Math.max(2, Math.round(w / 0.9));
    for (let i = 0; i <= n; i++) {
      const o = -w / 2 + (w / n) * i;
      if (alongX) pts.push(new THREE.Vector3(x + o, y - h / 2, z), new THREE.Vector3(x + o, y + h / 2, z));
      else pts.push(new THREE.Vector3(x, y - h / 2, z + o), new THREE.Vector3(x, y + h / 2, z + o));
    }
    const seg = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(pts), line);
    G.add(seg);
  };

  // Living level: rear glass to the hill, and the +X door side runs.
  const gy = PLAN.livingY + PLAN.glassH / 2;
  at(box(L.w - 0.4, PLAN.glassH, T, MATS.glass), L.x, gy, L.z - hd);
  mullions(L.w - 0.4, PLAN.glassH, L.x, gy, L.z - hd, true);
  const d = PLAN.door;
  const zx0 = L.z - hd, zx1 = L.z + d.x - d.half, zx2 = L.z + d.x + d.half, zx3 = L.z + hd;
  if (zx1 > zx0) {
    at(box(T, PLAN.glassH, zx1 - zx0, MATS.glass), L.x + hw, gy, (zx0 + zx1) / 2);
    mullions(zx1 - zx0, PLAN.glassH, L.x + hw, gy, (zx0 + zx1) / 2, false);
  }
  if (zx3 > zx2) at(box(T, PLAN.glassH, zx3 - zx2, MATS.glass), L.x + hw, gy, (zx2 + zx3) / 2);

  // Master level: glass band under the study/roof on the rear half.
  const ugy = PLAN.upperY + 0.65;
  at(box(U.w - 0.3, 1.3, T, MATS.glass), U.x, ugy, U.z - U.d / 2 + 0.4);
  mullions(U.w - 0.3, 1.3, U.x, ugy, U.z - U.d / 2 + 0.4, true);

  // The hatch stair — treads suspended from the tray edge, dropping
  // beside the falls to the streambank. THE interior move of the house.
  {
    const n = 7;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const y = st.yTop + (st.yBot - st.yTop) * t;
      const z = st.z0 + (st.z1 - st.z0) * t;
      at(box(st.halfW * 2, 0.07, 0.46, MATS.terrace), st.x, y, z);
      at(edges(st.halfW * 2, 0.07, 0.46), st.x, y, z);
    }
    // Hanger rods from the tray edge, hairlines.
    const rods = [];
    for (const sx of [st.x - st.halfW + 0.06, st.x + st.halfW - 0.06]) {
      rods.push(
        new THREE.Vector3(sx, PLAN.livingY, st.z0 + 0.2),
        new THREE.Vector3(sx, st.yTop - (st.yTop - st.yBot) * 0.35, st.z0 + 1.4),
      );
    }
    G.add(new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(rods), line));
  }

  // Trellis beams over the living rear — Wright's horizontal shadow
  // lines, four cheap boxes.
  for (let i = 0; i < 4; i++) {
    const bx = L.x - 3.6 + i * 2.0;
    at(box(0.16, 0.2, 4.6, MATS.terrace), bx, PLAN.upperY - 0.42, L.z - hd - 1.2);
    at(edges(0.16, 0.2, 4.6), bx, PLAN.upperY - 0.42, L.z - hd - 1.2);
  }

  // ── The falls — from UNDER the house, twice, into the pool ──
  const S = PLAN.stream;
  const W2 = S.halfW * 2;

  // Upstream channel sliding beneath the tray (mostly in shadow).
  at(box(W2, 0.06, 6.0, MATS.water), 0, S.yTop + 0.03, S.zTop - 3.1);
  // Upper ledge sheet — emerges from the tray's shadow.
  const upperLedge = at(box(W2, 0.07, 1.4, MATS.water), 0, S.yTop, S.zTop - 0.7);
  // FALL 1 — short drop, under the cantilever nose.
  const fall1H = S.yTop - 0.88;
  const fall1 = at(box(W2 - 0.3, fall1H, 0.14, MATS.water), 0, 0.88 + fall1H / 2, S.zTop);
  // Mid ledge.
  const midLedge = at(box(W2 + 0.3, 0.07, S.zBot - S.zTop - 0.2, MATS.water),
    0, 0.88, (S.zTop + S.zBot) / 2);
  // FALL 2 — the big one.
  const fall2H = 0.88 - S.yBot;
  const fall2 = at(box(W2 + 0.5, fall2H, 0.16, MATS.water), 0, S.yBot + fall2H / 2, S.zBot);
  // Plunge pool.
  at(box(W2 + 4.2, 0.07, 5.6, MATS.water), 0, S.yBot, S.zBot + 3.2);
  // Foam lines at each fall base.
  at(box(W2 + 0.2, 0.06, 0.28, MATS.foam), 0, 0.9, S.zTop + 0.12);
  at(box(W2 + 0.7, 0.07, 0.34, MATS.foam), 0, S.yBot + 0.03, S.zBot + 0.16);

  const cascadeSheets = [
    { mesh: upperLedge, base: 0.5, phase: 0.0 },
    { mesh: fall1,      base: 0.55, phase: 0.3 },
    { mesh: midLedge,   base: 0.5, phase: 0.55 },
    { mesh: fall2,      base: 0.6, phase: 0.8 },
  ];
  // Each sheet gets its own material so the shimmer is per-sheet. The
  // colour starts at the dark/light default and is overwritten by
  // paint() the moment the daylight palette refreshes.
  for (const s of cascadeSheets) {
    s.mesh.material = mat(dark ? 0x1a3040 : 0x5a8a9a, s.base);
    MATS.cascadeSheets.push(s.mesh.material);
  }

  // Moving bands — thin pale streaks falling DOWN each fall face.
  // Water falls; it does not march toward you (v1's mistake).
  const cascadeBands = [];
  const faces = [
    { z: S.zTop + 0.09, yTop: S.yTop, yBot: 0.9, w: W2 - 0.5 },
    { z: S.zBot + 0.11, yTop: 0.88, yBot: S.yBot + 0.05, w: W2 + 0.1 },
  ];
  for (let i = 0; i < S.bands; i++) {
    const f = faces[i % faces.length];
    const bMat = mat(dark ? 0x88a8b8 : 0xcfe2ea, 0.4);
    const band = box(f.w, 0.1, 0.05, bMat);
    const t0 = (i / S.bands) % 1;
    at(band, 0, f.yTop - (f.yTop - f.yBot) * t0, f.z);
    cascadeBands.push({ mesh: band, t0, face: f });
    MATS.cascadeBands.push(bMat);
  }

  let waterT = 0;
  function tick(dt) {
    // Reduced motion: keep the water's body, freeze the run.
    if (typeof matchMedia === 'function' &&
        matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    waterT += dt;
    for (const s of cascadeSheets) {
      const w = 0.5 + 0.5 * Math.sin(waterT * 3.1 + s.phase * Math.PI * 2);
      s.mesh.material.opacity = s.base * (0.75 + 0.35 * w);
    }
    for (const b of cascadeBands) {
      const f = b.face;
      const t = (b.t0 + waterT * 0.9) % 1;
      b.mesh.position.y = f.yTop - (f.yTop - f.yBot) * t;
      // Fade at the wrap so the loop is invisible.
      const edge = Math.min(t, 1 - t);
      b.mesh.material.opacity = 0.12 + 0.4 * Math.min(1, edge * 7);
    }
  }

  const o = PLAN.origin;
  const colliders = colliderBoxes(PLAN).map(b => ({
    minX: b.minX + o.x, maxX: b.maxX + o.x,
    minZ: b.minZ + o.z, maxZ: b.maxZ + o.z,
    minY: b.minY, maxY: b.maxY,
  }));

  const surfaces = {
    core:    { center: { x: o.x + c.x, y: c.h / 2, z: o.z + c.z }, kind: 'stone' },
    living:  { center: { x: o.x + L.x, y: PLAN.livingY, z: o.z + L.z }, kind: 'terrace' },
    cascade: { center: { x: o.x, y: 1.0, z: o.z + (S.zTop + S.zBot) / 2 }, kind: 'water' },
    hill:    { center: { x: o.x, y: PLAN.hill.crestY * 0.5, z: o.z + PLAN.hill.crestZ }, kind: 'hill' },
  };

  const floors = floorPatches(PLAN).map(f => ({
    ...f,
    // curY must pass THROUGH: a patch that answers differently at
    // different heights (a helical stair) sees undefined otherwise and
    // always answers for the ground lap. The wrapper dropping an
    // argument is invisible in a module test and total in the scene.
    heightAt: (x, z, curY) => f.heightAt(x - o.x, z - o.z, curY),
  }));

  return {
    group: G, colliders, floors, surfaces, materials: MATS, plan: PLAN,
    tick,
    // Test / verify hooks — cascade is alive if bands exist.
    water: { sheets: cascadeSheets, bands: cascadeBands, tick },
  };
}
