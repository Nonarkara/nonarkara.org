/**
 * SKY VIEW — the one place where the device itself is the camera.
 *
 * In the room the joysticks move you and turn you, and nothing else does.
 * Look up, press the switch, and the screen becomes a window: whatever
 * direction the back of the iPad points at is the direction drawn, so a
 * star on the glass covers the same star behind it.
 *
 * World axes are the site's: east +X, up +Y, south +Z. Quaternions are
 * [x, y, z, w]; the camera looks down its own -Z.
 */
const D = Math.PI / 180;
const mul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
const X = (r) => [Math.sin(r / 2), 0, 0, Math.cos(r / 2)];
const Y = (r) => [0, Math.sin(r / 2), 0, Math.cos(r / 2)];
const Z = (r) => [0, 0, Math.sin(r / 2), Math.cos(r / 2)];
export const turn = (q, v) => {
  const r = mul(mul(q, [v[0], v[1], v[2], 0]), [-q[0], -q[1], -q[2], q[3]]);
  return [r[0], r[1], r[2]];
};
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** W3C alpha, beta, gamma (degrees) → the attitude of the device itself. */
const body = (alpha, beta, gamma) =>
  mul(mul(mul(Y(alpha * D), X(beta * D)), Z(-gamma * D)), X(-Math.PI / 2));

/** The same attitude as the person sees it, with the screen turned. */
export const deviceQuat = (alpha, beta, gamma, screenAngle = 0) =>
  mul(body(alpha, beta, gamma), Z(-screenAngle * D));

/** Camera angles in the order the room sets them: yaw, pitch, roll. */
export function anglesOf(q) {
  const f = turn(q, [0, 0, -1]), u = turn(q, [0, 1, 0]), r = turn(q, [1, 0, 0]);
  const pitch = Math.asin(Math.max(-1, Math.min(1, f[1])));
  // Straight up or down, yaw and roll are the same turn: give it to yaw.
  if (Math.hypot(f[0], f[2]) < 1e-4) return { pitch, roll: 0, yaw: Math.atan2(-r[2], r[0]) };
  return { pitch, yaw: Math.atan2(-f[0], -f[2]), roll: Math.atan2(r[1], u[1]) };
}

export class SkyView {
  constructor() { this.active = false; this.roll = 0; this.lifted = 0; this.tappedAt = -1e9; this.reset(); }

  reset() {
    this.want = null;        // the device's own attitude, before north is known
    this.q = null;           // what is on the screen
    this.north = null;       // radians to add so that north is north
    this.guessed = false;    // north is only where the visitor happened to be looking
    this.lost = false;       // guessed, although this device does have a compass
    this.absolute = false;
    this.nudged = 0;         // the visitor's own correction
  }

  /** One reading. `from` is the yaw on screen, used when there is no compass. */
  read(e, screenAngle = 0, from = 0) {
    if (typeof e.beta !== 'number' || typeof e.gamma !== 'number') return false;
    const has = typeof e.webkitCompassHeading === 'number';
    const compass = has && e.webkitCompassHeading >= 0 && !(e.webkitCompassAccuracy < 0);
    const absolute = e.absolute === true && !has && typeof e.alpha === 'number';
    if (this.absolute && !absolute) return true;      // never mix the two streams
    const alpha = e.alpha || 0;
    const q = deviceQuat(alpha, e.beta, e.gamma, screenAngle);
    if (absolute) {
      this.absolute = true;
      this.north = 0; this.guessed = false;
    } else if (compass) {
      // The compass speaks for the top edge of the device. Tip the device
      // back past upright, as you do to look at the sky, and that edge
      // points behind you: the reading may be half a turn out. So it is
      // only believed held low with the glass up, or sideways with the edge
      // along the ground. Between good readings the gyroscope carries north.
      const b = body(alpha, e.beta, e.gamma);
      const top = turn(b, [0, 1, 0]), face = turn(b, [0, 0, 1])[1];
      const sideways = Math.abs(turn(b, [1, 0, 0])[1]) > 0.5 && Math.abs(top[1]) < 0.35;
      if (sideways || (face > 0.2 && Math.abs(top[1]) < 0.95)) {
        const to = Math.atan2(top[0], -top[2]) - e.webkitCompassHeading * D;
        this.north = this.north === null || this.guessed ? to : this.north + wrap(to - this.north) * 0.05;
        this.guessed = false;
      }
    }
    if (this.north === null) {                         // start where you look
      this.north = from - anglesOf(q).yaw;
      this.guessed = true;
    }
    this.lost = this.guessed && has;
    this.want = q;
    return true;
  }

  start(yaw, pitch) {
    this.q = mul(Y(yaw), X(pitch));
    this.active = true;
  }

  stop() { this.active = false; }

  /** Line a star up by hand. Every real compass is a few degrees out. */
  nudge(radians) { this.nudged += radians; }

  /** One frame. Null when the joysticks own the view. */
  tick(dt) {
    if (!this.active) {
      this.roll = Math.abs(this.roll) < 0.001 ? 0 : this.roll * Math.exp(-6 * dt);
      return null;
    }
    if (this.want) {
      const to = mul(Y((this.north || 0) + this.nudged), this.want);
      const s = to[0] * this.q[0] + to[1] * this.q[1] + to[2] * this.q[2] + to[3] * this.q[3] < 0 ? -1 : 1;
      const k = 1 - Math.exp(-14 * dt);
      const m = this.q.map((v, i) => v + (to[i] * s - v) * k);
      const n = Math.hypot(...m) || 1;
      this.q = m.map((v) => v / n);
    }
    const a = anglesOf(this.q);
    this.roll = a.roll;
    return a;
  }
}
