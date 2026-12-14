import assert from 'node:assert/strict';
import { createFocusSession, decodeFocus, focusDay, focusRemaining } from './focus-session.js';

let now = new Date('2026-12-13T14:00:00+07:00').getTime();
let raw = '{corrupt';
let locking = Promise.resolve();
const options = {
  read: () => raw, write: value => { raw = value; }, now: () => now,
  lock(fn) { const task = locking.then(fn); locking = task.catch(() => {}); return task; },
};
const a = createFocusSession(options);
const b = createFocusSession(options);
assert.equal((await a.update()).state.remainingMs, 1500_000);
assert.equal(decodeFocus('{"v":2}', now).deadline, null);
await a.update('toggle');
const start = now;
now += 300_000;
assert.equal(focusRemaining((await a.update()).state, now), 1200_000, 'one callback, five minutes elapsed');
await a.update('toggle');
now += 60_000;
assert.equal((await b.update()).state.remainingMs, 1200_000, 'reload while paused retains elapsed work');
assert.equal(b.peek().deadline, null);
await b.update('toggle');
assert.equal(b.peek().deadline, start + 1560_000);
const endDay = focusDay(b.peek().deadline);
now += 40 * 60 * 60_000;
const events = await Promise.all([a.update(), b.update()]);
assert.equal(events.filter(r => r.completed === 'work').length, 1, 'one transition and one completion event');
assert.equal(a.peek().minutes, 25);
assert.equal(b.peek().minutes, 25);
assert.equal(a.peek().creditDay, endDay, 'credit belongs to deadline day, not the wake-up day');
assert.equal(a.peek().phase, 'shortBreak');
assert.equal(a.peek().deadline, null);
assert.equal(a.peek().remainingMs, 300_000);
assert.equal((await createFocusSession(options).update()).completed, undefined, 'reload cannot replay a completion');
await a.update('toggle');
now += 360_000;
assert.equal((await a.update()).completed, 'shortBreak');
assert.equal(a.peek().cycle, 2);
assert.equal(a.peek().deadline, null);
await a.update('toggle');
now += 240_000;
await a.update('skip');
assert.equal(a.peek().creditDay, focusDay(now));
assert.equal(a.peek().minutes, 4, 'Skip preserves historical credit for elapsed work only');

const denied = createFocusSession({ read() { throw Error('denied'); }, write() { throw Error('denied'); }, now: () => now });
await denied.update('toggle');
now += 60_000;
await denied.update('pause');
assert.equal(denied.peek().remainingMs, 1440_000);
await denied.update('reset');
assert.equal(denied.peek().remainingMs, 1500_000);
assert.equal(denied.peek().deadline, null);
console.log('focus: elapsed deadlines, pause/reload, two-tab completion, no unattended cycles and blocked storage');
