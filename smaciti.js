// ════════════════════════════════════════════════════════
// SMACITI · สมาธิ — one control that puts the whole screen down
//
// Early speech-to-text always heard "smart city" as สมาธิ, samādhi. This is
// that mistake, taken at its word. The desk, or the room, flattens to a
// single line; the line becomes the horizon of one picture; nothing else is
// left. Doing anything brings the words back. Doing nothing removes them.
//
// One work a weekday, chosen because it is quiet, not because it is Zen.
// All seven are public domain at the Art Institute of Chicago and are served
// from here, so the calm does not depend on somebody else's server.
//
// It imports no room code: the light desk uses it too.
// ════════════════════════════════════════════════════════
import { LANG } from './common.js';

// `line` is where the picture's own horizon sits, `x` what must survive a
// phone's crop (`y` a wide screen's); fractions of the picture. Sunday first.
export const WORKS = [
  { file: 'zen/chardin.webp',  w: 1686, h: 1303, line: 0.29, x: 0.45, title: 'The White Tablecloth', by: 'Jean Siméon Chardin', year: 'c. 1731–32' },
  { file: 'zen/whistler.webp', w: 1686, h: 1114, line: 0.29, x: 0.32, title: 'Nocturne: Blue and Gold—Southampton Water', by: 'James McNeill Whistler', year: '1872' },
  { file: 'zen/wave.webp',     w: 1686, h: 1374, line: 0.44, x: 0.38, title: 'The Great Wave, Sète', by: 'Gustave Le Gray', year: '1857' },
  { file: 'zen/mist.webp',     w: 1686, h: 1636, line: 0.52, x: 0.50, title: 'Branch of the Seine near Giverny (Mist)', by: 'Claude Monet', year: '1897' },
  { file: 'zen/trees.webp',    w: 1300, h: 1689, line: 0.47, x: 0.60, title: 'Trees (study for La Grande Jatte)', by: 'Georges Seurat', year: '1884' },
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
    put: 'put the whole screen down', only: 'Today, only this:', back: 'Back to the mess' },
  th: { pun: 'ผมพูดว่า smart city เครื่องได้ยินเป็นสมาธิ',
    down: (n) => `วางลงแล้ว ${n} อย่าง มันรอได้`,
    put: 'วางทั้งหน้าจอลง', only: 'วันนี้มีแค่เรื่องนี้:', back: 'กลับไปรกต่อ' },
  zh: { pun: '我说的是 smart city，机器听成了“三摩地”。',
    down: (n) => `放下了 ${n} 件事。它们等得起。`,
    put: '放下整个屏幕', only: '今天只有这一件：', back: '回到杂乱里' },
};

// Anything already open over the desk or the room.
export const BUSY = '.modal.in, .drawer.in, .pomodoro.in, .frame.in, .pga.in, .cmd-palette.in, .sun-panel.in, .konami.in, #offboard.in';

const STILL_AFTER = 7000;
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let dialog = null, stage, img, work, folded = null, title = '', stillTimer = 0, lock = null;
// `run` changes whenever the dialog closes, however it closed, so nothing that
// was waiting on the old opening can touch the page afterwards.
let run = 0, leaving = false, hurry = null;

function build() {
  dialog = document.createElement('dialog');
  dialog.className = 'smaciti';
  dialog.setAttribute('aria-labelledby', 'smaciti-word');
  dialog.innerHTML = `<div class="smaciti-stage" tabindex="-1">
    <img alt="" draggable="false"><i class="smaciti-line"></i>
    <div class="smaciti-words">
      <h2 id="smaciti-word"><span lang="th">สมาธิ</span></h2>
      <p class="smaciti-pun"></p><p class="smaciti-one"></p>
      <p class="smaciti-credit" lang="en"></p>
      <button type="button" class="smaciti-back"></button>
    </div></div>`;
  document.body.append(dialog);
  stage = dialog.firstElementChild;
  img = dialog.querySelector('img');
  dialog.querySelector('.smaciti-back').addEventListener('click', leave);
  dialog.addEventListener('cancel', (e) => { e.preventDefault(); leave(); });
  // A browser may close it without asking (a second Escape does). Whatever
  // closed it, this is the one place the page is put back.
  dialog.addEventListener('close', restore);
  img.addEventListener('load', () => stage.classList.remove('bare'));
  for (const type of ['pointermove', 'pointerdown', 'focusin']) dialog.addEventListener(type, stir);
  // Escape leaves full screen before the page hears about it.
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) leave(); });
  addEventListener('resize', aim);
}

function aim() {
  if (!work) return;
  const y = Math.min(0.92, Math.max(0.08, horizonOn(work, innerWidth, innerHeight)));
  dialog.style.setProperty('--y', `${(y * 100).toFixed(2)}%`);
  dialog.style.setProperty('--x', `${work.x * 100}%`);
  dialog.style.setProperty('--crop', `${(work.y ?? 0.5) * 100}%`);
}

function stir() {
  stage.classList.remove('still');
  clearTimeout(stillTimer);
  stillTimer = setTimeout(() => stage.classList.add('still'), STILL_AFTER);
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
}

export async function leave() {
  if (!dialog?.open || leaving) return;
  leaving = true;
  const mine = run;
  const opened = stage.classList.contains('open');
  hurry?.();
  clearTimeout(stillTimer);
  stage.classList.remove('open', 'still');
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
