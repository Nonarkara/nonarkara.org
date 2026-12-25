// ════════════════════════════════════════════════════════
// QUIET — what the estate does when nobody is asking it to
//
//   The sign.    It says SMART CITY. Look away and it has misheard you.
//   The picture. Today's one work, hung over the court pool, so the water
//                holds it too. It is the way into สมาธิ.
//   The water.   Touch it once.
//   The rest.    Stop, and after half a minute the instruments leave and the
//                pools go flat. Move, and everything is back at once.
// ════════════════════════════════════════════════════════
import { MIRROR_LAYER } from './water.js';

export const SIGN = { x: 11.5, z: -8.6, words: ['SMART CITY', 'SMACITI', 'สมาธิ'] };
export const HANG = { x: -24.83, y: 1.62, z: -1.7, w: 5.2, h: 2.35 };
export const REST_AFTER = 30;   // seconds

/**
 * What the sign says next. It only ever changes behind your back: it must
 * have been read, and then been out of sight, before it says something else.
 */
export function mishear(s, inView, dt, last = SIGN.words.length - 1) {
  if (inView) return { ...s, seen: s.seen + dt, away: 0 };
  const away = s.away + dt;
  if (s.seen > 0.6 && away > 0.5 && s.at < last) return { at: s.at + 1, seen: 0, away: 0 };
  return { ...s, away };
}

/** The room at rest. Whatever wakes it only wakes it: nothing that was
 *  hidden can be pressed by the same finger or the same key. */
export function buildRest(found) {
  let quietFor = 0, resting = false, timer = 0;
  const { dataset } = document.body;
  const release = () => {
    clearTimeout(timer);
    timer = setTimeout(() => { if (!resting) delete dataset.rest; }, 400);
  };
  const wake = (e) => {
    quietFor = 0;
    if (!resting) return;
    resting = false;
    dataset.rest = '0';                 // seen at once, not yet touchable
    if (e?.type === 'keydown' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopImmediatePropagation(); }
    // A finger still down holds it until it lifts, however long that takes.
    if (e?.type !== 'pointerdown') release();
    found('still');
  };
  for (const type of ['pointerdown', 'pointermove', 'wheel', 'keydown']) addEventListener(type, wake, { capture: true, passive: type !== 'keydown' });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => { if (dataset.rest === '0') release(); }, true);
  document.addEventListener('smaciti:open', wake);
  return {
    get resting() { return resting; },
    tick(dt, idle) {
      if (!idle) { wake(); return; }
      quietFor += dt;
      if (!resting && quietFor > REST_AFTER) { resting = true; dataset.rest = '1'; }
    },
  };
}

export function buildQuiet(THREE, { scene, parent, camera, work, colliders, found }) {
  // ── The sign ──────────────────────────────────────────
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 288;
  const face = new THREE.CanvasTexture(canvas);
  face.colorSpace = THREE.SRGBColorSpace;
  face.anisotropy = 4;
  let state = { at: 0, seen: 0, away: 0 };
  const paint = () => {
    const g = canvas.getContext('2d'), word = SIGN.words[state.at];
    const thai = /[฀-๿]/.test(word);
    const font = thai ? "600 128px 'IBM Plex Sans Thai'" : "600 118px 'Josefin Sans'";
    const draw = () => {
      if (word !== SIGN.words[state.at]) return;
      g.fillStyle = '#0a0a0a'; g.fillRect(0, 0, 1024, 288);
      g.fillStyle = '#f5f5f0'; g.fillRect(0, 26, 1024, 6);
      g.font = `${font}, sans-serif`; g.textBaseline = 'middle';
      g.fillText(word, 48, thai ? 164 : 172);
      // Straight on. It is telling the truth about that much.
      g.strokeStyle = '#f59e0b'; g.lineWidth = 14; g.beginPath();
      g.moveTo(930, 226); g.lineTo(930, 104); g.moveTo(886, 148); g.lineTo(930, 104); g.lineTo(974, 148); g.stroke();
      face.needsUpdate = true;
    };
    draw();
    document.fonts?.load(font, word).then(draw).catch(() => {});
  };
  paint();
  // The webfonts are asked for late (fonts.js); redraw when they land.
  document.fonts?.addEventListener?.('loadingdone', paint);
  const sign = new THREE.Group();
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.45, 1.6), new THREE.MeshBasicMaterial({ color: 0x0a0a0a }));
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.45), new THREE.MeshBasicMaterial({ map: face }));
  plate.rotation.y = Math.PI / 2; plate.position.x = 0.022;
  sign.add(board, plate);
  for (const z of [-0.66, 0.66]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.2, 0.04), new THREE.MeshBasicMaterial({ color: 0x8e9aa6 }));
    post.position.set(-0.03, -0.77, z);
    sign.add(post);
  }
  sign.position.set(SIGN.x, 1.37, SIGN.z);
  scene.add(sign);
  colliders.push({ minX: SIGN.x - 0.05, maxX: SIGN.x + 0.05, minZ: SIGN.z - 0.8, maxZ: SIGN.z + 0.8 });

  // ── The picture ───────────────────────────────────────
  const picture = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ color: 0x000000 }));
  picture.rotation.y = Math.PI / 2;
  picture.position.set(HANG.x, HANG.y, HANG.z);
  picture.visible = false;
  picture.layers.enable(MIRROR_LAYER);
  parent.add(picture);
  let hung = null;                      // after midnight it is another day's
  const hang = (today) => {
    hung = today;
    new THREE.TextureLoader().load(today.file, (map) => {
      if (hung !== today) { map.dispose(); return; }
      const k = Math.min(HANG.w / today.w, HANG.h / today.h);
      picture.scale.set(today.w * k, today.h * k, 1);
      reach.scale.set(1, today.h * k, today.w * k);
      picture.material.map?.dispose();
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 4;
      picture.material.map = map;
      picture.material.color.setHex(0xffffff);
      picture.material.needsUpdate = true;
      picture.visible = true;
    }, undefined, () => {});            // no picture, no frame: a bare wall is honest
  };

  // The hit mesh reports its parent, so each target carries its own group.
  const target = (mesh, key, to) => {
    const g = new THREE.Group();
    g.userData = { kind: 'quiet', key, hit: mesh };
    g.add(mesh); to.add(g);
    return g;
  };
  // Its own hit box, so it only answers to somebody who can see it.
  const reach = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1, 1), new THREE.MeshBasicMaterial({ visible: false }));
  reach.position.copy(picture.position);
  const targets = [target(reach, 'picture', parent), Object.assign(sign, { userData: { kind: 'quiet', key: 'sign', hit: board } })];

  const box = new THREE.Box3(), frustum = new THREE.Frustum(), vp = new THREE.Matrix4();
  sign.updateMatrixWorld(true);
  box.setFromObject(sign);

  const rest = buildRest(found);

  return {
    targets,
    word: () => SIGN.words[state.at],
    get resting() { return rest.resting; },
    /** @param idle false while something other than the visitor is moving */
    tick(dt, idle) {
      const p = camera.position;
      const today = work();
      if (hung !== today && Math.hypot(p.x - HANG.x, p.z - HANG.z) < 48) hang(today);
      reach.layers.set(picture.visible && p.x < -12.5 && p.y < 4 ? 0 : 31);
      const near = Math.hypot(p.x - SIGN.x, p.z - SIGN.z) < 24;
      vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      const next = mishear(state, near && frustum.setFromProjectionMatrix(vp).intersectsBox(box), dt);
      const turned = next.at !== state.at;
      state = next;
      if (turned) paint();
      rest.tick(dt, idle);
    },
  };
}
