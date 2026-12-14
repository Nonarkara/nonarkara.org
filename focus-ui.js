// Shared Focus controls. The desk imports this directly; the room imports
// only the same open action and the exit ritual shared with the gallery.
import { createFocusSession, focusDay, focusRemaining, FOCUS_STATE_KEY } from './focus-session.js';

// ════════════════════════════════════════════════════════
// Pomodoro mode — full-screen timer with hold-to-exit
// ════════════════════════════════════════════════════════
const focusSession = createFocusSession({
  read: () => localStorage.getItem(FOCUS_STATE_KEY),
  write: (value) => localStorage.setItem(FOCUS_STATE_KEY, value),
  lock: navigator.locks ? (fn) => navigator.locks.request(FOCUS_STATE_KEY, fn) : null,
});
let focusInterval = null;
let focusSyncPending = false;
const PHASE_LABEL = { work: 'FOCUS', shortBreak: 'BREAK', longBreak: 'LONG BREAK' };

function pomoFmt(s) {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}
function pomoUpdate() {
  const POMO = focusSession.peek();
  const running = POMO.deadline !== null;
  const el = (id) => document.getElementById(id);
  el('pomo-time').textContent = pomoFmt(Math.ceil(focusRemaining(POMO, Date.now()) / 1000));
  el('pomo-phase').textContent = PHASE_LABEL[POMO.phase];
  el('pomo-cycle').textContent = POMO.phase === 'work'
    ? `round ${POMO.cycle} of 4`
    : (POMO.phase === 'longBreak' ? 'long rest' : `after round ${POMO.cycle}`);
  el('pomo-toggle').textContent = running ? 'PAUSE' : 'START';
  el('pomo-toggle').classList.toggle('primary', !running);
  const root = document.getElementById('pomodoro');
  root.classList.toggle('break', POMO.phase !== 'work');
  root.classList.toggle('work', POMO.phase === 'work');
  el('pomo-time').classList.toggle('pomo-pulse', running);
}
async function syncFocus(action = 'sync', { ritual = true } = {}) {
  if (action === 'sync' && (focusSyncPending || document.hidden)) return;
  if (action === 'sync') focusSyncPending = true;
  try {
    const before = focusSession.peek();
    const { state, completed } = await focusSession.update(action);
    if (state.deadline !== null && !document.hidden) {
      if (focusInterval === null) focusInterval = setInterval(syncFocus, 1000);
    } else {
      clearInterval(focusInterval);
      focusInterval = null;
    }
    pomoUpdate();
    if (state.rev !== before.rev || action === 'sync' && focusDay(Date.now()) !== lastFocusDay) {
      renderFocusToday();
    }
    if (ritual && completed === 'work' && !document.hidden && document.hasFocus()
        && document.getElementById('pomodoro').classList.contains('in')) openOffboard();
    return state;
  } finally {
    if (action === 'sync') focusSyncPending = false;
  }
}
function pomoToggle() { void syncFocus('toggle'); }
function pomoReset() { void syncFocus('reset'); }
function pomoSkip() { void syncFocus('skip'); }

export function openPomodoro() {
  const root = document.getElementById('pomodoro');
  if (root.classList.contains('in')) return;
  pomoUpdate();
  root.classList.add('in');
  pomoQuoteStart();
  void syncFocus();
}
function closePomodoro() {
  document.getElementById('pomodoro').classList.remove('in');
  pomoQuoteStop();
  // Timer keeps running in the background — re-entering shows continued state.
}

// ─── Pomodoro quote rotator ────────────────────────────────
// Aphorisms in Dr Non's voice — short, dry, philosophical. The
// point is to give the eye somewhere quiet to land that isn't a
// phone. Rotates every 40s, randomly, no repeat in a window of 5.
// Drawn from §12.1 (Six Mantras), §12.4 (Forbidden Phrases — what
// these are NOT) and the Soul/Voice-Anchor + Working-Philosophy
// notes. Voice rules: mundane → philosophy, no conclusion, dry
// humour permitted, no business-school clichés.
const POMO_QUOTES = [
  // Attention / time
  ['The most expensive thing you spend today is attention. Spend it here.', 'attention'],
  ['Twenty-five minutes is a lot of time. Use this one.', 'time'],
  ['The clock will not pause if you check your phone. You will just be behind.', 'time'],
  ['The phone holds what is on it. The work does not.', 'attention'],
  ['Time is the only asset you cannot print more of.', 'time'],

  // Boredom / discomfort as the floor of work
  ['Boredom is the floor of creativity. Stay on it.', 'boredom'],
  ['If you can sit through the urge to check, you can do almost anything.', 'discipline'],
  ['Tedium is the tax. Pay it once and move on.', 'discipline'],
  ['Your brain is asking for a hit of novelty. Tell it later.', 'attention'],

  // Nonism / Stoic / Buddhist substrate
  ['It is all happening. It will all be okay.', 'nonism'],
  ['Suspend the verdict. The wheel has not arrived yet.', 'nonism'],
  ['Reality may be a simulation. Work the symbols anyway.', 'nonism'],
  ['Help others first. Help yourself second. The work is help.', 'nonism'],
  ['It would be okay if I die today. So I might as well finish this.', 'mantra'],

  // Subtraction / focus
  ['Whatever else you could be doing, this is the one you chose. Do it.', 'choice'],
  ['What you keep choosing not to do becomes who you are.', 'choice'],
  ['Subtract distraction first, then add focus.', 'subtract'],
  ['The simplest move is the next move.', 'subtract'],

  // Dry / self-deprecating
  ['Eight tabs open. The work is in this one.', 'dry'],
  ['You will check Twitter again. Just not now.', 'dry'],
  ['If the world ends in twenty-five minutes, this still mattered.', 'dry'],
];
let pomoQuoteTimer = null;
let pomoQuoteRecent = []; // avoid immediate repeats

function pomoPickQuote() {
  let i, tries = 0;
  do {
    i = Math.floor(Math.random() * POMO_QUOTES.length);
    tries++;
  } while (pomoQuoteRecent.includes(i) && tries < 8);
  pomoQuoteRecent.push(i);
  if (pomoQuoteRecent.length > 5) pomoQuoteRecent.shift();
  return POMO_QUOTES[i];
}

function pomoShowQuote() {
  const el = document.getElementById('pomo-quote');
  if (!el) return;
  const [text, src] = pomoPickQuote();
  // No fade. The CSS transition AND the Web Animations API path
  // both get stuck at currentTime=0 in some Chrome states when the
  // parent .pomodoro flipped from display:none to flex (the
  // animation registered against a paused timeline somehow). The
  // pragmatic fix: render the quote directly. The overlay itself
  // already fades in via its own .pomodoro.in mechanism.
  el.style.opacity = '1';
  el.innerHTML = `${text}<span class="src">— ${src}</span>`;
}

function pomoQuoteStart() {
  pomoShowQuote();                          // immediate
  clearInterval(pomoQuoteTimer);
  pomoQuoteTimer = setInterval(pomoShowQuote, 40_000);
}
function pomoQuoteStop() {
  clearInterval(pomoQuoteTimer);
  pomoQuoteTimer = null;
  const el = document.getElementById('pomo-quote');
  if (el) {
    el.innerHTML = '';
    el.style.opacity = '0';
  }
}

// Hold-to-exit (3 seconds)
const HOLD_MS = 3000;
let holdStart = null, holdRAF = null;
const holdRoot = () => document.querySelector('.pomo-exit-bar');
const holdLabel = () => document.getElementById('pomo-exit-label');
function holdTick() {
  if (holdStart === null) return;
  const pct = Math.min(100, ((Date.now() - holdStart) / HOLD_MS) * 100);
  holdRoot().style.setProperty('--hold', pct + '%');
  if (pct >= 100) {
    holdEnd();
    if (focusSession.peek().phase === 'work') {
      void syncFocus('pause', { ritual: false }).then(() => openOffboard(closePomodoro));
    } else {
      closePomodoro();
    }
    return;
  }
  holdRAF = requestAnimationFrame(holdTick);
}
function holdBegin(e) {
  e?.preventDefault?.();
  if (holdStart !== null) return;
  holdStart = Date.now();
  holdLabel().classList.add('in');
  holdRAF = requestAnimationFrame(holdTick);
}
function holdEnd() {
  holdStart = null;
  if (holdRAF) cancelAnimationFrame(holdRAF);
  holdRAF = null;
  holdRoot().style.setProperty('--hold', '0%');
  holdLabel().classList.remove('in');
}

document.getElementById('pomo-toggle').addEventListener('click', pomoToggle);
document.getElementById('pomo-skip').addEventListener('click', pomoSkip);
document.getElementById('pomo-reset').addEventListener('click', pomoReset);
const exitBtn = document.getElementById('pomo-exit');
exitBtn.addEventListener('mousedown', holdBegin);
exitBtn.addEventListener('mouseup', holdEnd);
exitBtn.addEventListener('mouseleave', holdEnd);
exitBtn.addEventListener('touchstart', holdBegin, { passive: false });
exitBtn.addEventListener('touchend', holdEnd);
exitBtn.addEventListener('touchcancel', holdEnd);
window.addEventListener('blur', holdEnd);
window.addEventListener('pageshow', () => { void syncFocus(); });
window.addEventListener('storage', (event) => {
  if (event.key === FOCUS_STATE_KEY || event.key === null) void syncFocus();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    holdEnd();
    clearInterval(focusInterval);
    focusInterval = null;
  } else {
    void syncFocus();
  }
});
// Click alone shouldn't close — but show feedback hint
exitBtn.addEventListener('click', () => {
  // If user just clicks (no hold), nothing happens — that's the point.
  // Visual feedback: briefly flash the label.
  holdLabel().classList.add('in');
  setTimeout(() => holdLabel().classList.remove('in'), 1500);
});

// ════════════════════════════════════════════════════════
// OFFBOARD RITUAL
// Deliberate exit ceremony after every focus block.
// Breath animation (3.6s) → optional binary question → onComplete.
// No storage, no tracking. Auto-dismisses after 8s if untouched.
// ════════════════════════════════════════════════════════
let _offboardCleanup = null;

export function openOffboard(onComplete) {
  const el = document.getElementById('offboard');
  if (!el) { if (onComplete) onComplete(); return; }
  if (_offboardCleanup) { _offboardCleanup(); _offboardCleanup = null; }

  const qEl   = document.getElementById('offboard-q');
  const still  = document.getElementById('offboard-still');
  const moving = document.getElementById('offboard-moving');
  const cont   = document.getElementById('offboard-dismiss');

  if (qEl) qEl.style.opacity = '0';
  el.classList.add('in');

  let done = false;
  let questionTimer = null, autoTimer = null;

  function dismiss() {
    if (done) return;
    done = true;
    clearTimeout(questionTimer);
    clearTimeout(autoTimer);
    el.classList.remove('in');
    if (qEl) qEl.style.opacity = '0';
    if (onComplete) setTimeout(onComplete, 80);
    _offboardCleanup = null;
  }

  // Question appears after one full breath cycle (3.6s).
  // Inline style set directly — CSS transition unreliable with
  // Chrome's frozen-timeline bug (same as pomoShowQuote path).
  questionTimer = setTimeout(() => {
    if (qEl) qEl.style.opacity = '1';
  }, 3600);

  if (still)  still.onclick  = dismiss;
  if (moving) moving.onclick = dismiss;
  if (cont)   cont.onclick   = dismiss;

  autoTimer = setTimeout(dismiss, 8000);

  _offboardCleanup = () => {
    done = true;
    clearTimeout(questionTimer);
    clearTimeout(autoTimer);
    el.classList.remove('in');
    if (qEl) qEl.style.opacity = '0';
  };
}

// Focus owns its readouts in both views, independent of other OS tiles.
let lastFocusDay = '';
function renderFocusToday() {
  const day = lastFocusDay = focusDay(Date.now());
  let prior = 0;
  try {
    if (localStorage.getItem('nonarkara.focusMinutes.date') === day) {
      prior = Math.max(0, parseInt(localStorage.getItem('nonarkara.focusMinutes') || '0', 10) || 0);
    }
  } catch {}
  const state = focusSession.peek();
  const m = prior + (state.creditDay === day ? state.minutes : 0);
  const duration = m >= 60 ? `${Math.floor(m / 60)}H${String(m % 60).padStart(2, '0')}M` : `${m}M`;
  const total = m > 0 ? `+${duration} FOCUS` : '';
  const tile = document.getElementById('os-r-focus');
  if (tile) tile.textContent = m > 0 ? (m >= 60 ? `${duration} TODAY` : `${m} MIN TODAY`) : '25 MIN';
  const desk = document.getElementById('os-focus-today');
  if (desk) desk.textContent = total;

  let hud = document.getElementById('hud-today');
  if (!hud) {
    const cluster = document.querySelector('.room-hud-cluster.top-left');
    if (!cluster) return;
    const sep = document.createElement('span');
    sep.className = 'hud-sep';
    sep.textContent = '·';
    sep.id = 'hud-today-sep';
    hud = document.createElement('span');
    hud.className = 'hud-today empty';
    hud.id = 'hud-today';
    cluster.append(sep, hud);
  }
  hud.classList.toggle('empty', !total);
  hud.textContent = total;
  const sep = document.getElementById('hud-today-sep');
  if (sep) sep.style.display = total ? '' : 'none';
}

for (const id of ['hud-focus', 'room-hud-focus']) {
  document.getElementById(id)?.addEventListener('click', openPomodoro);
}
document.addEventListener('keydown', (e) => {
  const tag = e.target?.tagName;
  if (e.defaultPrevented || e.repeat || tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable
      || e.metaKey || e.ctrlKey || e.altKey) return;
  const key = e.key.toLowerCase();
  if (key === 'escape') {
    if (document.getElementById('pomodoro').classList.contains('in')) closePomodoro();
  } else if (key === 'f' || (key === '1' && document.body.dataset.view === 'plan'
      && document.getElementById('hud-focus')?.getClientRects().length)) {
    e.preventDefault();
    openPomodoro();
  }
});
renderFocusToday();
void syncFocus();
