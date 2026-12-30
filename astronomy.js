/**
 * ASTRONOMY — one clock for the whole estate.
 *
 * No API is involved: the Sun, Moon, sunrise and sunset are deterministic
 * consequences of an instant and a position on Earth. Keeping the maths in
 * one dependency-free module prevents the room palette, planetarium and HUD
 * from quietly disagreeing about where or when the visitor is.
 */

const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;
const J2000 = Date.UTC(2000, 0, 1, 12, 0, 0);
const NEW_MOON_2000 = Date.UTC(2000, 0, 6, 18, 14, 0);
const SYNODIC_MONTH = 29.530588853;

const wrap = (n, period) => ((n % period) + period) % period;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

export const daysSinceJ2000 = (date) => (date.getTime() - J2000) / 86400000;

/** Greenwich mean sidereal time, degrees. */
export function gmst(date) {
  const d = daysSinceJ2000(date);
  return wrap(280.46061837 + 360.98564736629 * d, 360);
}

/** Local sidereal time, degrees. East longitude is positive. */
export const lst = (date, lonDeg) => wrap(gmst(date) + lonDeg, 360);

/**
 * Equatorial coordinates to horizontal coordinates. Azimuth is true north
 * through east, matching both the device compass and the world convention.
 */
export function altAz(raHours, decDeg, latDeg, lonDeg, date) {
  const H = (lst(date, lonDeg) - raHours * 15) * D2R;
  const dec = decDeg * D2R;
  const lat = clamp(latDeg, -90, 90) * D2R;
  const sinAlt = Math.sin(dec) * Math.sin(lat) +
    Math.cos(dec) * Math.cos(lat) * Math.cos(H);
  const alt = Math.asin(clamp(sinAlt, -1, 1));
  const az = Math.atan2(
    -Math.sin(H) * Math.cos(dec),
    Math.sin(dec) * Math.cos(lat) -
      Math.cos(dec) * Math.sin(lat) * Math.cos(H),
  );
  return { alt: alt * R2D, az: wrap(az * R2D, 360) };
}

/** Low-precision Astronomical Almanac Sun; sub-pixel accurate here. */
export function sunPosition(date) {
  const d = daysSinceJ2000(date);
  const L = (280.460 + 0.9856474 * d) * D2R;
  const g = (357.528 + 0.9856003 * d) * D2R;
  const lambda = L + (1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * D2R;
  const eps = (23.439 - 0.0000004 * d) * D2R;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda));
  const dec = Math.asin(Math.sin(eps) * Math.sin(lambda));
  return { raHours: wrap(ra * R2D, 360) / 15, decDeg: dec * R2D };
}

/** Truncated Meeus Moon, accurate to roughly one degree. */
export function moonPosition(date) {
  const d = daysSinceJ2000(date);
  const L = (218.316 + 13.176396 * d) * D2R;
  const M = (134.963 + 13.064993 * d) * D2R;
  const F = (93.272 + 13.229350 * d) * D2R;
  const lambda = L + 6.289 * D2R * Math.sin(M);
  const beta = 5.128 * D2R * Math.sin(F);
  const eps = 23.439 * D2R;
  const ra = Math.atan2(
    Math.sin(lambda) * Math.cos(eps) - Math.tan(beta) * Math.sin(eps),
    Math.cos(lambda),
  );
  const dec = Math.asin(
    Math.sin(beta) * Math.cos(eps) +
    Math.cos(beta) * Math.sin(eps) * Math.sin(lambda),
  );
  return { raHours: wrap(ra * R2D, 360) / 15, decDeg: dec * R2D };
}

/**
 * The five planets an eye can find. Mean orbital elements at J2000 and their
 * drift per century (E. M. Standish, JPL, valid 1800-2050): a, e, inclination,
 * mean longitude, longitude of perihelion, longitude of node. Good to a few
 * arc minutes, which is thinner than the ring drawn round a finger's error.
 */
const ORBITS = {
  Earth:   [[1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0], [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0]],
  Mercury: [[0.38709927, 0.20563593, 7.00497902, 252.25032350, 77.45779628, 48.33076593], [0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081]],
  Venus:   [[0.72333566, 0.00677672, 3.39467605, 181.97909950, 131.60246718, 76.67984255], [0.00000390, -0.00004107, -0.00078890, 58517.81538729, 0.00268329, -0.27769418]],
  Mars:    [[1.52371034, 0.09339410, 1.84969142, -4.55343205, -23.94362959, 49.55953891], [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343]],
  Jupiter: [[5.20288700, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909], [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106]],
  Saturn:  [[9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448], [-0.00125060, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794]],
};
// Brightness at one astronomical unit from both the Sun and the eye, and how
// it falls as the lit side turns away (Astronomical Almanac, 1984; i in
// degrees). Saturn is given without its rings, which can add most of a step.
const PLANET_V = {
  Mercury: (i) => -0.42 + 0.0380 * i - 0.000273 * i * i + 0.000002 * i ** 3,
  Venus: (i) => -4.40 + 0.0009 * i + 0.000239 * i * i - 0.00000065 * i ** 3,
  Mars: (i) => -1.52 + 0.016 * i,
  Jupiter: (i) => -9.40 + 0.005 * i,
  Saturn: () => -8.88,
};
export const PLANETS = Object.keys(PLANET_V);

function heliocentric(name, T) {
  const [e0, rate] = ORBITS[name];
  const [a, e, inc, L, peri, node] = e0.map((v, i) => v + rate[i] * T);
  const M = wrap(L - peri, 360) * D2R;
  let E = M;
  for (let i = 0; i < 8; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const w = (peri - node) * D2R, n = node * D2R, i = inc * D2R;
  const u = x * Math.cos(w) - y * Math.sin(w), v = x * Math.sin(w) + y * Math.cos(w);
  return [
    u * Math.cos(n) - v * Math.sin(n) * Math.cos(i),
    u * Math.sin(n) + v * Math.cos(n) * Math.cos(i),
    v * Math.sin(i),
  ];
}

export function planetPosition(name, date) {
  const T = daysSinceJ2000(date) / 36525;
  const p = heliocentric(name, T), s = heliocentric('Earth', T);
  const [x, y, z] = p.map((v, i) => v - s[i]);
  const eps = 23.43928 * D2R;
  const ye = y * Math.cos(eps) - z * Math.sin(eps), ze = y * Math.sin(eps) + z * Math.cos(eps);
  const far = Math.hypot(x, y, z), sun = Math.hypot(...p);
  const turned = Math.acos(clamp((p[0] * x + p[1] * y + p[2] * z) / (sun * far), -1, 1)) * R2D;
  return {
    raHours: wrap(Math.atan2(ye, x) * R2D, 360) / 15,
    decDeg: Math.asin(ze / far) * R2D,
    mag: PLANET_V[name](turned) + 5 * Math.log10(sun * far),
  };
}

export const sunHorizontal = (date, lat, lon) => {
  const p = sunPosition(date);
  return altAz(p.raHours, p.decDeg, lat, lon, date);
};

export const moonHorizontal = (date, lat, lon) => {
  const p = moonPosition(date);
  return altAz(p.raHours, p.decDeg, lat, lon, date);
};

/**
 * Lunar age and illuminated fraction. Phase is 0 at new, 0.5 at full;
 * illumination is 0..1. Location changes where the Moon appears, not its
 * geocentric phase, so the same phase is correct for every visitor.
 */
export function moonPhase(date) {
  const days = (date.getTime() - NEW_MOON_2000) / 86400000;
  const phase = wrap(days / SYNODIC_MONTH, 1);
  const illumination = (1 - Math.cos(phase * Math.PI * 2)) / 2;
  const eighth = Math.round(phase * 8) % 8;
  const names = [
    'NEW MOON', 'WAXING CRESCENT', 'FIRST QUARTER', 'WAXING GIBBOUS',
    'FULL MOON', 'WANING GIBBOUS', 'LAST QUARTER', 'WANING CRESCENT',
  ];
  return {
    phase,
    illumination,
    waxing: phase < 0.5,
    ageDays: phase * SYNODIC_MONTH,
    label: names[eighth],
  };
}

/**
 * Sunrise and sunset for the mean-solar day at this longitude. Fifteen
 * degrees of longitude is one hour, east positive. The day must not follow
 * the visitor's browser zone: a UTC clock would otherwise keep Bangkok's
 * evening and hand back the next morning as "sunrise". A numerical
 * crossing is slower than a closed-form equation by microseconds and more
 * robust near the polar circles. -0.833° includes refraction and solar radius.
 */
export function solarEvents(date, lat, lon) {
  const offsetMs = lon * (60 * 60 * 1000) / 15;
  const local = new Date(date.getTime() + offsetMs);
  const start = Date.UTC(
    local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate(),
  ) - offsetMs;
  const end = start + 24 * 60 * 60 * 1000;
  const threshold = -0.833;
  const valueAt = (ms) => sunHorizontal(new Date(ms), lat, lon).alt - threshold;
  const events = [];
  const step = 5 * 60 * 1000;
  let aTime = start;
  let aValue = valueAt(aTime);

  for (let bTime = start + step; bTime <= end; bTime += step) {
    const bValue = valueAt(bTime);
    if ((aValue <= 0 && bValue > 0) || (aValue >= 0 && bValue < 0)) {
      let lo = aTime;
      let hi = bTime;
      for (let i = 0; i < 24; i++) {
        const mid = (lo + hi) / 2;
        const mv = valueAt(mid);
        if ((aValue <= 0 && mv <= 0) || (aValue >= 0 && mv >= 0)) lo = mid;
        else hi = mid;
      }
      const instant = new Date((lo + hi) / 2);
      const horizontal = sunHorizontal(instant, lat, lon);
      events.push({
        kind: bValue > aValue ? 'sunrise' : 'sunset',
        date: instant,
        az: horizontal.az,
      });
    }
    aTime = bTime;
    aValue = bValue;
  }

  return {
    sunrise: events.find((e) => e.kind === 'sunrise') || null,
    sunset: events.find((e) => e.kind === 'sunset') || null,
    polarDay: events.length === 0 && valueAt(start + 12 * 60 * 60 * 1000) > 0,
    polarNight: events.length === 0 && valueAt(start + 12 * 60 * 60 * 1000) <= 0,
  };
}

export const cardinal = (deg) =>
  ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(wrap(deg, 360) / 45) % 8];
