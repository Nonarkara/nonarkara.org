// A deadline owns the clock; callbacks only reconcile and paint it.
export const FOCUS_STATE_KEY = 'nonarkara.focus-session.v1';
export const FOCUS_DURATIONS = Object.freeze({ work: 1500_000, shortBreak: 300_000, longBreak: 900_000 });
const EMPTY = { v: 1, rev: 0, phase: 'work', cycle: 1, remainingMs: FOCUS_DURATIONS.work,
  deadline: null, creditDay: '', minutes: 0 };

export function focusDay(time) {
  const d = new Date(time);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}

export function decodeFocus(raw, now) {
  try {
    const s = JSON.parse(raw);
    if (!s || s.v !== 1 || !Object.hasOwn(FOCUS_DURATIONS, s.phase)
        || !Number.isSafeInteger(s.rev) || s.rev < 0 || s.rev >= Number.MAX_SAFE_INTEGER
        || !Number.isInteger(s.cycle) || s.cycle < 1 || s.cycle > 4
        || !Number.isSafeInteger(s.remainingMs) || s.remainingMs <= 0 || s.remainingMs > FOCUS_DURATIONS[s.phase]
        || (s.deadline !== null && (!Number.isSafeInteger(s.deadline) || s.deadline <= 0
          || s.deadline > now + FOCUS_DURATIONS[s.phase] + 1000))
        || !Number.isInteger(s.minutes) || s.minutes < 0 || s.minutes > 1440
        || (s.creditDay !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(s.creditDay))) return { ...EMPTY };
    return s;
  } catch {
    return { ...EMPTY };
  }
}

export function focusRemaining(state, now) {
  return state.deadline === null ? state.remainingMs : Math.max(0, Math.min(state.remainingMs, state.deadline - now));
}

function nextPhase(s, remaining, time) {
  const phase = s.phase === 'work' ? (s.cycle === 4 ? 'longBreak' : 'shortBreak') : 'work';
  const cycle = s.phase === 'shortBreak' ? Math.min(4, s.cycle + 1) : s.phase === 'longBreak' ? 1 : s.cycle;
  const elapsed = FOCUS_DURATIONS.work - remaining;
  // Keep the existing behavior: a deliberate Skip credits elapsed work
  // only, and never a full preset the person didn't complete.
  const credit = s.phase === 'work' && elapsed >= 60_000 ? Math.round(elapsed / 60_000) : 0;
  const creditDay = credit ? focusDay(time) : s.creditDay;
  const minutes = Math.min(1440, (creditDay === s.creditDay ? s.minutes : 0) + credit);
  return { ...s, rev: s.rev + 1, phase, cycle, deadline: null, remainingMs: FOCUS_DURATIONS[phase], creditDay, minutes };
}

export function focusTransition(s, action, now) {
  const remaining = focusRemaining(s, now);
  if (s.deadline !== null && remaining === 0) {
    // One transition only. A night asleep is not a stack of sessions.
    return { state: nextPhase(s, 0, s.deadline), completed: s.phase };
  }
  switch (action) {
    case 'toggle':
      return { state: { ...s, rev: s.rev + 1, remainingMs: remaining,
        deadline: s.deadline === null ? now + remaining : null } };
    case 'pause':
      if (s.deadline !== null) return { state: { ...s, rev: s.rev + 1, remainingMs: remaining, deadline: null } };
      break;
    case 'reset':
      return { state: { ...s, rev: s.rev + 1, deadline: null, remainingMs: FOCUS_DURATIONS[s.phase] } };
    case 'skip':
      return { state: nextPhase(s, remaining, now) };
  }
  return { state: s };
}

export function createFocusSession({ read, write, lock, now = () => Date.now() } = {}) {
  let current = { ...EMPTY };
  let storageOK = Boolean(read && write);
  let queue = Promise.resolve();
  const peek = () => current;

  function update(action = 'sync') {
    // A queued second tap from stale UI must not Skip the next phase.
    const expected = current.rev;
    function commit() {
      const t = now();
      if (storageOK) {
        try { current = decodeFocus(read(), t); }
        catch { storageOK = false; }
      }
      const result = focusTransition(current, expected === current.rev ? action : 'sync', t);
      if (result.state !== current && storageOK) {
        // Phase and credit are one record: no partial two-key write and no
        // additive second write when two tabs see the same expiry.
        try { write(JSON.stringify(result.state)); }
        catch { storageOK = false; }
      }
      current = result.state;
      return result;
    }
    const task = queue.then(() => {
      if (!lock) return commit();
      let entered = false;
      return Promise.resolve().then(() => lock(() => {
        entered = true;
        return commit();
      })).catch((err) => {
        if (entered) throw err;
        return commit();
      });
    });
    queue = task.catch(() => {});
    return task;
  }
  return { peek, update };
}
