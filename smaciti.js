// ════════════════════════════════════════════════════════
// SMACITI · สมาธิ — one control that puts the whole screen down
//
// Early speech-to-text always heard "smart city" as สมาธิ, samādhi. This is
// that mistake, taken at its word. The desk, or the room, flattens to a
// single line; the line becomes the horizon of one picture; nothing else is
// left. Doing anything brings the words back. Doing nothing removes them, and
// then the line returns and breathes: out to its full width and in again,
// eleven seconds, and whatever water the painter painted moves with it.
//
// One work a weekday, chosen because it is quiet, not because it is Zen.
// All seven are public domain at the Art Institute of Chicago and are served
// from here, so the calm does not depend on somebody else's server.
//
// It imports no room code: the light desk uses it too.
// ════════════════════════════════════════════════════════
import { LANG } from './common.js';

// `line` is where the picture's own horizon sits, `x` what must survive a
// phone's crop (`y` a wide screen's); fractions of the picture. `moves` is
// what in it would, if it were there. Sunday first.
export const WORKS = [
  { file: 'zen/chardin.webp',  w: 1686, h: 1303, line: 0.29, x: 0.45, title: 'The White Tablecloth', by: 'Jean Siméon Chardin', year: 'c. 1731–32' },
  { file: 'zen/whistler.webp', w: 1686, h: 1114, line: 0.318, x: 0.32, moves: 'water', title: 'Nocturne: Blue and Gold—Southampton Water', by: 'James McNeill Whistler', year: '1872' },
  { file: 'zen/wave.webp',     w: 1686, h: 1374, line: 0.44, x: 0.38, moves: 'water', title: 'The Great Wave, Sète', by: 'Gustave Le Gray', year: '1857' },
  { file: 'zen/mist.webp',     w: 1686, h: 1636, line: 0.52, x: 0.50, moves: 'water', title: 'Branch of the Seine near Giverny (Mist)', by: 'Claude Monet', year: '1897' },
  { file: 'zen/trees.webp',    w: 1300, h: 1689, line: 0.47, x: 0.60, moves: 'leaves', ink: '#1a1a1a', title: 'Trees (study for La Grande Jatte)', by: 'Georges Seurat', year: '1884' },
  { file: 'zen/heron.webp',    w: 1686, h: 1103, line: 0.58, x: 0.33, title: 'The Home of the Heron', by: 'George Inness', year: '1893' },
  { file: 'zen/munch.webp',    w: 1285, h: 1900, line: 0.277, x: 0.50, y: 0.2, title: 'The Girl by the Window', by: 'Edvard Munch', year: '1893' },
];
export const workFor = (date = new Date()) => WORKS[date.getDay()];

/** Where the picture's horizon lands on a screen it covers, 0 to 1. */
export function horizonOn(work, width, height) {
  const drawn = Math.max(height, width * work.h / work.w);
  return (work.line * drawn - (drawn - height) * (work.y ?? 0.5)) / height;
}

const COPY = {
  en: { pun: 'I said smart city. The machine heard samādhi.',
    down: (n) => `${n} things set down. They will keep.`,
    put: 'put the whole screen down', only: 'Today, only this:', back: 'Back to the mess',
    sat: (m) => `You sat for ${m} minute${m === 1 ? '' : 's'}. Everything is where you left it.`, sound: ['Sound: off', 'Sound: on'] },
  th: { pun: 'ผมพูดว่า smart city เครื่องได้ยินเป็นสมาธิ',
    down: (n) => `วางลงแล้ว ${n} อย่าง มันรอได้`,
    put: 'วางทั้งหน้าจอลง', only: 'วันนี้มีแค่เรื่องนี้:', back: 'กลับไปรกต่อ',
    sat: (m) => `นั่งไป ${m} นาทีแล้ว ทุกอย่างยังอยู่ที่เดิม`, sound: ['เสียง: ปิด', 'เสียง: เปิด'] },
  zh: { pun: '我说的是 smart city，机器听成了“三摩地”。',
    down: (n) => `放下了 ${n} 件事。它们等得起。`,
    put: '放下整个屏幕', only: '今天只有这一件：', back: '回到杂乱里',
    sat: (m) => `你坐了 ${m} 分钟。一切都在原处。`, sound: ['声音：关', '声音：开'] },
};

// Anything already open over the desk or the room.
export const BUSY = '.modal.in, .drawer.in, .pomodoro.in, .frame.in, .pga.in, .cmd-palette.in, .sun-panel.in, .konami.in, #offboard.in';

const STILL_AFTER = 7000;
export const BREATH = 11;   // seconds, in and out; the CSS line keeps the same time
/** 0 at the bottom of a breath, 1 at the top of it. */
export const breathAt = (seconds) => 0.5 - 0.5 * Math.cos(seconds / BREATH * Math.PI * 2);
/** Whole minutes sat, or 0: under a minute is a pause, and nobody is counting. */
export const minutesSat = (ms) => Math.floor(ms / 60000);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let dialog = null, stage, img, work, folded = null, title = '', stillTimer = 0, stillSince = 0, wokeAt = -1e9, lock = null;
// `run` changes whenever the dialog closes, however it closed, so nothing that
// was waiting on the old opening can touch the page afterwards.
let run = 0, leaving = false, hurry = null;

// ── The picture, alive ────────────────────────────────────
// The same picture on a canvas over itself, pixel for pixel until you are
// still. Then the light in it rises and falls with the line, and what would
// move, moves: a few thousandths of its width. No WebGL, no loss: the
// painting underneath was never taken away.
const LIVE = `#version 300 es
precision highp float;
uniform sampler2D art; uniform vec2 view, size, keep; uniform float line, t, life, breath, water, leaves;
out vec4 ink;
void main() {
  // object-fit: cover, as the browser does it.
  float k = max(view.x / size.x, view.y / size.y);
  vec2 at = vec2(gl_FragCoord.x, view.y - gl_FragCoord.y), over = size * k - view;
  vec2 uv = (at + over * keep) / (size * k);
  float under = smoothstep(line, line + 0.10, uv.y), depth = clamp((uv.y - line) / (1.0 - line), 0.0, 1.0);
  // Nearer water has longer, slower waves; at the horizon there are none.
  float f = mix(190.0, 46.0, sqrt(depth));
  vec2 sea = vec2(sin(uv.y * f + t * 0.75 + sin(uv.x * 9.0 + t * 0.21) * 1.7), 0.45 * sin(uv.y * f * 0.7 - t * 0.52 + uv.x * 14.0));
  vec2 air = vec2(sin(t * 0.55 + uv.x * 7.0 + uv.y * 4.0), 0.5 * sin(t * 0.43 + uv.x * 11.0));
  uv += life * (water * under * sea * (0.0012 + 0.0042 * depth) * (0.65 + 0.35 * breath)
    + leaves * (1.0 - smoothstep(line - 0.35, line, uv.y)) * air * 0.0024);
  ink = vec4(texture(art, uv).rgb * (1.0 + life * (breath - 0.5) * 0.09), 1.0);
}`;

let live = null;
/** Put the canvas over the picture. Returns what stops it, or null. */
function enliven() {
  if (calm() || !img.naturalWidth) return null;
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0); }`], [gl.FRAGMENT_SHADER, LIVE]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { gl.getExtension('WEBGL_lose_context')?.loseContext(); return null; }
  gl.useProgram(program);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, wrap, gl.CLAMP_TO_EDGE);
  const at = (name) => gl.getUniformLocation(program, name);
  const u = Object.fromEntries(['view', 'size', 'keep', 'line', 't', 'life', 'breath', 'water', 'leaves'].map((n) => [n, at(n)]));
  gl.uniform2f(u.size, work.w, work.h);
  gl.uniform2f(u.keep, work.x, work.y ?? 0.5);
  gl.uniform1f(u.line, work.line);
  gl.uniform1f(u.water, work.moves === 'water' ? 1 : 0);
  gl.uniform1f(u.leaves, work.moves === 'leaves' ? 1 : 0);
  canvas.setAttribute('aria-hidden', 'true');
  const began = performance.now();
  let frame = 0, last = 0, life = 0, stopped = false;
  const draw = (now) => {
    if (stopped) return;
    frame = requestAnimationFrame(draw);
    if (now - last < 31) return;                 // thirty a second is plenty for water
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    // As sharp as the screen, or half again as fine as the picture is.
    const k = Math.max(stage.clientWidth / work.w, stage.clientHeight / work.h);
    const dpr = Math.min(3, devicePixelRatio || 1, Math.max(1, 1.5 / k));
    const w = Math.round(stage.clientWidth * dpr), h = Math.round(stage.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    const still = stage.classList.contains('still');
    life += ((still ? 1 : 0) - life) * (1 - Math.exp(-dt * (still ? 0.45 : 1.6)));
    gl.uniform2f(u.view, w, h);
    gl.uniform1f(u.t, (now - began) / 1000);
    gl.uniform1f(u.life, life);
    gl.uniform1f(u.breath, still ? breathAt((now - stillSince) / 1000) : 0.5);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!canvas.isConnected) img.after(canvas);  // only once there is something on it
  };
  const stop = () => { stopped = true; cancelAnimationFrame(frame); canvas.remove(); gl.getExtension('WEBGL_lose_context')?.loseContext(); };
  // The machine took the picture back: show the one underneath.
  canvas.addEventListener('webglcontextlost', () => { stopped = true; cancelAnimationFrame(frame); canvas.remove(); });
  frame = requestAnimationFrame(draw);
  return stop;
}

// ── Sound ─────────────────────────────────────────────────
// Off until asked for, then remembered. A bowl at the start and every ten
// minutes, and under it air or water that swells with the line. Nothing is
// downloaded: it is made here, from noise and a few sine waves.
const SOUND_KEY = 'nonarkara.smaciti.sound';
const soundWanted = () => { try { return localStorage.getItem(SOUND_KEY) === '1'; } catch { return false; } };
let hush = null, inhale = null;
function bowl(ctx, out) {
  // The partials of a struck bowl are not a chord; that is why it is a bowl.
  for (const [ratio, level, ring] of [[1, 0.20, 9], [1.006, 0.12, 9], [2.71, 0.09, 5.5], [5.15, 0.035, 2.6]]) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = 174 * ratio;
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(level, ctx.currentTime + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + ring);
    o.connect(g).connect(out); o.start(); o.stop(ctx.currentTime + ring);
  }
}
function sing() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio || hush) return;
  const ctx = new Audio(), out = ctx.createGain();
  out.gain.value = 1; out.connect(ctx.destination);
  ctx.resume?.().catch(() => {});
  const noise = ctx.createBuffer(1, ctx.sampleRate * 8, ctx.sampleRate), d = noise.getChannelData(0);
  let brown = 0;
  for (let i = 0; i < d.length; i++) { brown = (brown + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = brown * 3.2; }
  // The loop's two ends are folded into each other, so it has no seam to hear.
  const fold = ctx.sampleRate >> 1;
  for (let i = 0; i < fold; i++) { const k = i / fold; d[i] = d[i] * k + d[d.length - fold + i] * (1 - k); }
  const src = ctx.createBufferSource(), tone = ctx.createBiquadFilter(), swell = ctx.createGain(), rise = ctx.createGain();
  src.buffer = noise; src.loop = true; src.loopEnd = noise.duration - 0.5;
  tone.type = 'lowpass'; tone.frequency.value = work.moves === 'water' ? 720 : 300;
  swell.gain.value = 0.11;
  rise.gain.setValueAtTime(0, ctx.currentTime);
  rise.gain.linearRampToValueAtTime(1, ctx.currentTime + 6);
  // Each stillness starts a new breath, so the old one hands over softly.
  inhale = () => {
    const lfo = ctx.createOscillator(), depth = ctx.createGain(), old = letGo;
    lfo.setPeriodicWave(ctx.createPeriodicWave(new Float32Array([0, -1]), new Float32Array([0, 0])));
    lfo.frequency.value = 1 / BREATH;
    depth.gain.setValueAtTime(0, ctx.currentTime);
    depth.gain.linearRampToValueAtTime(0.07, ctx.currentTime + 1);
    lfo.connect(depth).connect(swell.gain); lfo.start();
    letGo = () => { depth.gain.setTargetAtTime(0, ctx.currentTime, 0.3); lfo.stop(ctx.currentTime + 2); };
    old?.();
  };
  let letGo = null;
  inhale();
  src.connect(tone).connect(swell).connect(rise).connect(out);
  src.start(); bowl(ctx, out);
  const every = setInterval(() => bowl(ctx, out), 600_000);
  hush = () => {
    hush = inhale = null; clearInterval(every);
    out.gain.setTargetAtTime(0, ctx.currentTime, 0.18);
    setTimeout(() => ctx.close().catch(() => {}), 900);
  };
}
function nameSound() {
  dialog.querySelector('.smaciti-sound').textContent = (COPY[LANG] || COPY.en).sound[+!!hush];
}

function build() {
  dialog = document.createElement('dialog');
  dialog.className = 'smaciti';
  dialog.setAttribute('aria-labelledby', 'smaciti-word');
  dialog.innerHTML = `<div class="smaciti-stage" tabindex="-1">
    <img alt="" draggable="false"><i class="smaciti-line"></i>
    <div class="smaciti-words">
      <h2 id="smaciti-word"><span lang="th">สมาธิ</span></h2>
      <p class="smaciti-pun"></p><p class="smaciti-one" role="status"></p>
      <p class="smaciti-credit" lang="en"></p>
      <div class="smaciti-keys"><button type="button" class="smaciti-back"></button><button type="button" class="smaciti-sound"></button></div>
    </div></div>`;
  document.body.append(dialog);
  stage = dialog.firstElementChild;
  img = dialog.querySelector('img');
  dialog.querySelector('.smaciti-back').addEventListener('click', leave);
  dialog.querySelector('.smaciti-sound').addEventListener('click', () => {
    if (hush) hush(); else sing();
    try { localStorage.setItem(SOUND_KEY, hush ? '1' : '0'); } catch { /* it works for this visit */ }
    nameSound();
  });
  dialog.addEventListener('cancel', (e) => { e.preventDefault(); leave(); });
  // A browser may close it without asking (a second Escape does). Whatever
  // closed it, this is the one place the page is put back.
  dialog.addEventListener('close', restore);
  img.addEventListener('load', () => stage.classList.remove('bare'));
  // A press on the bare painting only wakes the words. Until they can be
  // read, nothing under it is pressed, however quick the second tap.
  let blind = false;
  dialog.addEventListener('pointerdown', () => { blind = stage.classList.contains('still') || performance.now() - wokeAt < 500 || +getComputedStyle(dialog.querySelector('.smaciti-words')).opacity < 0.5; }, true);
  dialog.addEventListener('click', (e) => { if (blind && e.detail) { e.preventDefault(); e.stopPropagation(); } blind = false; }, true);
  for (const type of ['pointermove', 'pointerdown', 'focusin']) dialog.addEventListener(type, stir);
  // Escape leaves full screen before the page hears about it.
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) leave(); });
  addEventListener('resize', aim);
}

function aim() {
  if (!work) return;
  const y = Math.min(0.92, Math.max(0.08, horizonOn(work, innerWidth, innerHeight)));
  dialog.style.setProperty('--ink', work.ink || '#f5f5f0');
  dialog.style.setProperty('--y', `${(y * 100).toFixed(2)}%`);
  dialog.style.setProperty('--x', `${work.x * 100}%`);
  dialog.style.setProperty('--crop', `${(work.y ?? 0.5) * 100}%`);
}

function stir() {
  if (stage.classList.contains('still')) {
    const m = minutesSat(performance.now() - stillSince);
    if (m) dialog.querySelector('.smaciti-one').textContent = (COPY[LANG] || COPY.en).sat(m);
  }
  if (stage.classList.contains('still')) { stage.classList.add('woken'); wokeAt = performance.now(); }
  stage.classList.remove('still');
  clearTimeout(stillTimer);
  stillTimer = setTimeout(() => { stillSince = performance.now(); stage.classList.add('still'); inhale?.(); }, STILL_AFTER);
}

// The page itself is what flattens: a dialog in the top layer does not
// inherit the transform of the body it was opened from.
function fold() {
  document.body.style.transformOrigin = `50% ${dialog.style.getPropertyValue('--y')}`;
  // Rare, deliberate, and the whole point of the control: it may take longer
  // than a menu does.
  folded = document.body.animate(
    calm() ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: 'none' }, { transform: 'scaleY(0.0012)' }],
    { duration: calm() ? 200 : 620, easing: 'cubic-bezier(.65,0,.15,1)', fill: 'both' });
  return folded.finished.catch(() => {});
}

function restore() {
  run++;
  leaving = false;
  hurry?.();
  clearTimeout(stillTimer);
  live?.(); live = null;
  hush?.();
  folded?.cancel(); folded = null;
  document.body.style.transformOrigin = '';
  stage.className = 'smaciti-stage';
  if (title) document.title = title;
  delete document.body.dataset.smaciti;
  lock?.release().catch(() => {}); lock = null;
  if (document.fullscreenElement === stage) document.exitFullscreen().catch(() => {});
}

// Yesterday's intention is not today's one thing.
function todaysIntent() {
  try {
    const today = new Date().toLocaleDateString('sv-SE');     // YYYY-MM-DD, local
    return localStorage.getItem('nonarkara.intent.date') === today ? localStorage.getItem('nonarkara.intent') : '';
  } catch { return ''; }
}

export async function openSmaciti() {
  if (!dialog) build();
  if (dialog.open) return;
  const mine = ++run;
  const say = COPY[LANG] || COPY.en;
  const n = [...document.querySelectorAll('a[href], button')].filter((el) =>
    el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true })).length;
  const intent = todaysIntent();
  work = workFor();
  dialog.lang = LANG === 'zh' ? 'zh-Hans' : LANG;
  dialog.querySelector('.smaciti-pun').textContent = say.pun;
  dialog.querySelector('.smaciti-one').textContent = intent ? `${say.only} ${intent}` : say.down(n);
  dialog.querySelector('.smaciti-credit').textContent =
    `${work.title}, ${work.by}, ${work.year} · Art Institute of Chicago`;
  dialog.querySelector('.smaciti-back').textContent = say.back;
  if (soundWanted()) sing();               // still inside the press that opened it
  nameSound();
  img.alt = `${work.title}, ${work.by}`;
  img.src = work.file;
  aim();
  stage.className = 'smaciti-stage';
  document.exitPointerLock?.();
  document.body.dataset.smaciti = '1';        // the room parks its render loop
  dialog.showModal();
  stage.focus({ preventScroll: true });
  title = document.title;
  document.title = 'สมาธิ';
  stage.requestFullscreen?.({ navigationUI: 'hide' })
    .then(() => { if (mine !== run) return document.exitFullscreen(); }).catch(() => {});
  navigator.wakeLock?.request('screen').then((l) => { if (mine === run) lock = l; else l.release(); }).catch(() => {});
  document.dispatchEvent(new CustomEvent('smaciti:open'));
  stage.classList.add('fold');
  await fold();
  if (mine !== run || leaving) return;
  stage.classList.add('line');
  // The line holds until the picture has arrived; there is no spinner. If it
  // never does, the line is the picture.
  await Promise.race([img.decode().catch(() => {}), wait(12000), new Promise((go) => { hurry = go; })]);
  if (mine !== run || leaving) return;
  stage.classList.toggle('bare', !img.naturalWidth);
  stage.classList.add('open');
  stir();
  // After the picture has finished opening, so the two are never both moving.
  await wait(1700);
  if (mine === run && !leaving) live = enliven();
}

export async function leave() {
  if (!dialog?.open || leaving) return;
  leaving = true;
  const mine = run;
  const opened = stage.classList.contains('open');
  hurry?.();
  clearTimeout(stillTimer);
  live?.(); live = null;
  hush?.();
  stage.classList.remove('open', 'still', 'woken');
  if (opened && !calm()) await wait(420);
  if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
  if (mine !== run) return;
  stage.classList.remove('line', 'fold');
  folded.reverse();                       // from wherever it had got to
  await folded.finished.catch(() => {});
  if (mine === run) dialog.close();
}

// Z, from anywhere that is not a text field, a dialog or the front door.
if (typeof document !== 'undefined') {
  const key = document.getElementById('hud-smaciti');
  const name = () => key?.setAttribute('aria-label', `สมาธิ SMACITI, ${(COPY[LANG] || COPY.en).put}`);
  name();
  new MutationObserver(name).observe(document.body, { attributes: true, attributeFilter: ['data-lang'] });
  key?.addEventListener('click', openSmaciti);
  // First on the window: while the screen is down, the desk's and the room's
  // shortcuts have nothing to act on, wherever focus has wandered to.
  addEventListener('keydown', (e) => {
    if (dialog?.open) { stir(); e.stopImmediatePropagation(); return; }
    if (e.key.toLowerCase() !== 'z' || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    if (document.body.dataset.door || document.querySelector(BUSY)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    openSmaciti();
  }, true);
}
