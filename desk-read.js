// ════════════════════════════════════════════════════════
// WHAT THE NUMBERS SAY
//
// The desk used to print readings and leave the reading to you: seventy
// stations, six log lines, fourteen market cells. This module works the
// answer out once — which system is down and for how long, which ones
// fell together, what moved most — and draws the evidence under it.
//
// No DOM and no network in here, so `node test-desk-read.mjs` can check
// every sentence against numbers it made up.
// ════════════════════════════════════════════════════════
import { sunPosition, gmst, sunHorizontal } from './astronomy.js';

const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const ROUND = MIN;                     // one round of checks is stamped once; the next is five minutes on
const up = (code) => code >= 200 && code < 400;

const WORDS = {
  en: {
    and: ' and ', list: ', ', down: 'down', over: (d) => `over ${d} days`, day1: 'over 24 h',
    min: (n) => `${n} min`, hour: (h, m) => (m ? `${h} h ${m} min` : `${h} h`),
    steady: (n, all) => `${n} of ${all} systems passed every check in 30 days.`,
    fell: (who, len, when) => `The widest outage in this log took ${who} down together for ${len}, from ${when}.`,
    since: (when) => `The log starts ${when}. An outage that began before that may be missing.`,
    now: (who) => `Down now: ${who}.`, share: 'checks failed · 30 days', more: (n) => `+ ${n} more under 100%`,
    moves: (a, b) => `${a} up, ${b} down`, biggest: 'biggest move', flat: 'no change',
  },
  th: {
    and: ' และ ', list: ', ', down: 'ล่ม', over: (d) => `เกิน ${d} วัน`, day1: 'เกิน 24 ชม.',
    min: (n) => `${n} นาที`, hour: (h, m) => (m ? `${h} ชม. ${m} นาที` : `${h} ชม.`),
    steady: (n, all) => `${n} จาก ${all} ระบบผ่านการตรวจทุกครั้งใน 30 วัน ·`,
    fell: (who, len, when) => `เหตุขัดข้องที่กระทบมากที่สุดในบันทึกนี้: ${who} ล่มพร้อมกันนาน ${len} ตั้งแต่ ${when}`,
    since: (when) => `บันทึกเริ่ม ${when} เหตุที่เริ่มก่อนหน้านั้นอาจไม่ปรากฏ`,
    now: (who) => `ล่มอยู่ตอนนี้: ${who} ·`, share: 'ตรวจไม่ผ่าน · 30 วัน', more: (n) => `อีก ${n} ระบบที่ต่ำกว่า 100%`,
    moves: (a, b) => `ขึ้น ${a} ลง ${b}`, biggest: 'ขยับมากที่สุด', flat: 'ไม่เปลี่ยนแปลง',
  },
  zh: {
    and: '和', list: '、', down: '宕机', over: (d) => `超过 ${d} 天`, day1: '超过 24 小时',
    min: (n) => `${n} 分钟`, hour: (h, m) => (m ? `${h} 小时 ${m} 分钟` : `${h} 小时`),
    steady: (n, all) => `${all} 个系统中有 ${n} 个 30 天内每次检查都正常。`,
    fell: (who, len, when) => `本记录中影响最广的一次故障：${who} 同时宕机 ${len}，始于 ${when}。`,
    since: (when) => `记录始于 ${when}，此前开始的故障可能未显示。`,
    now: (who) => `目前宕机：${who}。`, share: '检查未通过 · 30 天', more: (n) => `另有 ${n} 个低于 100%`,
    moves: (a, b) => `${a} 涨 ${b} 跌`, biggest: '波动最大', flat: '无变化',
  },
};
const say = (lang) => WORDS[lang] || WORDS.en;
const names = (list, w) => (list.length < 2 ? list.join('')
  : list.slice(0, -1).join(w.list) + w.and + list.at(-1));

export function lasted(ms, lang) {
  const m = Math.max(1, Math.round(ms / MIN));
  if (m < 60) return say(lang).min(m);
  // Past ten hours the minutes are noise.
  return m < 600 ? say(lang).hour(Math.floor(m / 60), m % 60) : say(lang).hour(Math.round(m / 60), 0);
}

const FMT = new Map();
/** Everything on the desk is in Bangkok time; the log used to be in UTC and not say so. */
export function when(ms, lang, clock = true) {
  const key = `${lang}${clock}`;
  if (!FMT.has(key)) FMT.set(key, new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang, {
    timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short',
    ...(clock ? { hour: '2-digit', minute: '2-digit', hour12: false } : {}),
  }));
  return FMT.get(key).format(ms).replace(',', '');
}

// Station code from a domain: the part that identifies it to a human.
//   phuket-dashboard.nonarkara.org/war-room -> WAR-ROOM
//   bangkok-ioc.pages.dev                   -> BANGKOK-IOC
//   nonarkara.org                           -> ORG
export function stationCode(d) {
  const path = d.split('/')[1];
  if (path) return path.toUpperCase();
  if (d === 'nonarkara.org') return 'ORG';
  return d.replace(/\.nonarkara\.org$/, '').replace(/\.(pages|fly)\.dev$/, '').toUpperCase();
}

/**
 * One event, not five log lines. Two outages are the same event when they
 * overlap and either began or ended in the same round of checks. That is
 * all the data can show: it says "together", never "because".
 */
export function episodes(incidents, now = Date.now()) {
  const all = incidents.map((i) => ({
    dom: i.domain, code: i.lastCode, from: Date.parse(i.downAt), to: i.upAt ? Date.parse(i.upAt) : null,
  })).filter((i) => Number.isFinite(i.from));
  const same = (a, b) => a.dom !== b.dom && a.from < (b.to ?? now) && b.from < (a.to ?? now)
    && (Math.abs(a.from - b.from) <= ROUND || (a.to && b.to && Math.abs(a.to - b.to) <= ROUND));
  const out = [];
  while (all.length) {
    const group = [all.shift()];
    for (let g = 0; g < group.length; g++) {
      for (let k = all.length - 1; k >= 0; k--) if (same(group[g], all[k])) group.push(...all.splice(k, 1));
    }
    const doms = [...new Set(group.map((i) => i.dom))].sort();
    out.push({
      doms, parts: group,
      from: Math.min(...group.map((i) => i.from)),
      to: group.some((i) => !i.to) ? null : Math.max(...group.map((i) => i.to)),
      // The stretch when every one of them was down at the same time.
      shared: Math.max(0, Math.min(...group.map((i) => i.to ?? now)) - Math.max(...group.map((i) => i.from))),
      sharedFrom: Math.max(...group.map((i) => i.from)),
    });
  }
  return out.sort((a, b) => b.from - a.from);
}

export function readFleet({ sites = {}, parked = [], uptime = {}, incidents = [] }, now = Date.now()) {
  const closed = new Set(parked);
  const active = Object.keys(sites).filter((d) => !closed.has(d));
  const mine = incidents.filter((i) => active.includes(i.domain));
  const down = active.filter((d) => !up(sites[d]?.code)).map((dom) => {
    const open = mine.find((i) => i.domain === dom && !i.upAt);
    const u = uptime[dom] || {};
    // No open entry means the log has already dropped it. The percentages
    // still give a floor: up some time this month but never this week is at
    // least seven days. Never up at all may only mean it was added yesterday.
    return { dom, since: open ? Date.parse(open.downAt) : null, days: u.d30 > 0 && u.d7 === 0 ? 7 : u.d1 === 0 ? 1 : 0 };
  });
  const measured = active.filter((d) => uptime[d]?.d30 != null);
  const weak = measured.filter((d) => uptime[d].d30 < 100 || down.some((x) => x.dom === d))
    .map((dom) => ({ dom, lost: Math.round((100 - uptime[dom].d30) * 10) / 10 })).sort((a, b) => b.lost - a.lost);
  const events = episodes(mine, now);
  const wide = events.filter((e) => e.doms.length > 1 && e.shared > 0)
    .sort((a, b) => b.doms.length * b.shared - a.doms.length * a.shared)[0] || null;
  // The chart starts where the log does. Earlier than that it would be
  // drawing "no outage" where it means "no record".
  const start = mine.length ? Math.max(now - 7 * DAY, Math.min(...mine.map((i) => Date.parse(i.downAt)))) : null;
  return { total: active.length, up: active.length - down.length, down, weak, events, wide, start, now,
    steady: measured.length - weak.length, measured: measured.length };
}

const downFor = (x, now, lang) => (x.since ? lasted(now - x.since, lang)
  : x.days === 1 ? say(lang).day1 : x.days ? say(lang).over(x.days) : '');

/** The one line on the first screen: which, and for how long. */
export function healthLine(r, lang) {
  const w = say(lang);
  if (r.down.length === 1) {
    return [`${stationCode(r.down[0].dom)} ${w.down}`, downFor(r.down[0], r.now, lang)].filter(Boolean).join(' · ');
  }
  const first = r.down.slice(0, 3).map((x) => stationCode(x.dom));
  return `${names(first, { ...w, and: w.list })}${r.down.length > 3 ? ` + ${r.down.length - 3}` : ''} ${w.down}`;
}

export function fleetSentence(r, lang) {
  const w = say(lang), out = [];
  if (r.down.length) {
    out.push(w.now(names(r.down.slice(0, 3).map((x) => [stationCode(x.dom), downFor(x, r.now, lang)].filter(Boolean).join(' ')), { ...w, list: '; ', and: '; ' }) + (r.down.length > 3 ? ` + ${r.down.length - 3}` : '')));
  }
  if (r.measured) out.push(w.steady(r.steady, r.measured));
  if (r.wide) {
    out.push(w.fell(names(r.wide.doms.map(stationCode), w), lasted(r.wide.shared, lang), when(r.wide.sharedFrom, lang)));
  }
  return out.join(lang === 'zh' ? '' : ' ');
}

const ROWS = 10;
/** Every system that slipped, on one clock. Bars that line up fell together. */
export function fleetFigure(r, lang) {
  if (!r.start || !r.weak.length) return '';
  const w = say(lang), span = r.now - r.start;
  const at = (ms) => ((Math.max(r.start, Math.min(r.now, ms)) - r.start) / span) * 100;
  const bar = (from, to, kind, title) => `<i class="${kind}" title="${title}" style="left:${at(from).toFixed(2)}%;width:${(at(to) - at(from)).toFixed(2)}%"></i>`;
  const ticks = [];
  // Midnight in Bangkok is 17:00 UTC.
  for (let d = Math.ceil((r.start + 7 * HOUR) / DAY) * DAY - 7 * HOUR; d < r.now; d += DAY) ticks.push(d);
  const lines = ticks.map((d) => `<b style="left:${at(d).toFixed(2)}%"></b>`).join('');
  const rows = r.weak.slice(0, ROWS).map(({ dom, lost }) => {
    const now = r.down.find((x) => x.dom === dom);
    const bars = r.events.flatMap((e) => e.parts.filter((p) => p.dom === dom).map((p) =>
      bar(p.from, p.to ?? r.now, p.to ? (e === r.wide ? 'wide' : 'one') : 'now',
        `${when(p.from, lang)} · ${lasted((p.to ?? r.now) - p.from, lang)}`)));
    if (now && !now.since && now.days) bars.push(bar(r.now - now.days * DAY, r.now, 'now', downFor(now, r.now, lang)));
    return `<button type="button" class="fr-row" data-dom="${dom}"${now ? ' data-down' : ''}>
      <span class="fr-name">${stationCode(dom)}</span><span class="fr-track">${lines}${bars.join('')}</span>
      <span class="fr-lost">${lost}%</span></button>`;
  }).join('');
  const axis = ticks.map((d) => (at(d) > 90 ? '' : `<span style="left:${at(d).toFixed(2)}%">${when(d, lang, false)}</span>`)).join('');
  const more = r.weak.length > ROWS ? `<p class="fr-more">${w.more(r.weak.length - ROWS)}</p>` : '';
  return `<div class="fr-axis" aria-hidden="true"><span class="fr-days">${axis}</span><span class="fr-key">${w.share}</span></div>${rows}${more}<p class="fr-more">${w.since(when(r.start, lang))}</p>`;
}

// ── Markets ───────────────────────────────────────────────
const QUOTES = [
  ['usdthb', 'USD/THB'], ['sgdthb', 'SGD/THB'], ['set', 'SET'], ['ptt', 'PTT'], ['dji', 'DOW'], ['nasdaq', 'NASDAQ'],
  ['nvda', 'NVDA'], ['tsla', 'TSLA'], ['googl', 'GOOGL'], ['gold', 'GOLD'], ['brent', 'BRENT'], ['btc', 'BTC'], ['eth', 'ETH'], ['sol', 'SOL'],
];
export function readMarkets(quotes, lang) {
  const rows = QUOTES.map(([id, label]) => ({ id, label, ...(quotes?.[id] || {}) }))
    .filter((q) => Number.isFinite(q.price))
    .map((q) => ({ ...q, change: Number.isFinite(q.change) ? q.change : null }))
    .sort((a, b) => (b.change ?? -Infinity) - (a.change ?? -Infinity));
  const moved = rows.filter((q) => q.change != null && Math.abs(q.change) >= 0.005);
  const top = moved.reduce((m, q) => (!m || Math.abs(q.change) > Math.abs(m.change) ? q : m), null);
  const w = say(lang);
  const line = !rows.some((q) => q.change != null) ? '' : !top ? w.flat
    : `${w.moves(moved.filter((q) => q.change > 0).length, moved.filter((q) => q.change < 0).length)} · ${w.biggest} ${top.label} ${signed(top.change)}`;
  return { rows, top, line, scale: Math.max(1, ...moved.map((q) => Math.abs(q.change))) };
}
export const signed = (n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(2)}%`;
export function marketFigure(m, lang, now = Date.now()) {
  return m.rows.map((q) => {
    const wide = q.change == null ? 0 : (Math.abs(q.change) / m.scale) * 50;
    const side = q.change < 0 ? 'right:50%' : 'left:50%';
    // A price from a closed market says which day it is from.
    const old = q.at && now - q.at > 12 * HOUR ? `<small>${when(q.at, lang, false)}</small>` : '';
    return `<div class="mk-row"${q === m.top ? ' data-top' : ''}><span class="mk-name">${q.label}</span>
      <span class="mk-price">${q.price.toLocaleString('en-US', { maximumFractionDigits: q.price >= 1000 ? 0 : 2, minimumFractionDigits: q.price >= 1000 ? 0 : 2 })}${old}</span>
      <span class="mk-track"><i style="${side};width:${wide.toFixed(1)}%"></i></span>
      <span class="mk-move">${q.change == null ? '—' : signed(q.change)}</span></div>`;
  }).join('');
}

// ── Daylight ──────────────────────────────────────────────
/** The lit half of the world as a path in the map's units (x = longitude, y = −latitude). */
export function daylightPath(date, edge = 72) {
  const sun = sunPosition(date), dec = sun.decDeg || 1e-6;
  const lon0 = ((sun.raHours * 15 - gmst(date) + 540) % 360 + 360) % 360 - 180;
  const rad = Math.PI / 180, pts = [];
  for (let lon = -180; lon <= 180; lon += 3) {
    const lat = Math.atan(-Math.cos((lon - lon0) * rad) / Math.tan(dec * rad)) / rad;
    pts.push(`${lon} ${(-Math.max(-edge, Math.min(edge, lat))).toFixed(1)}`);
  }
  const lit = dec > 0 ? -edge : edge;   // the pole the sun can see
  return { d: `M-180 ${lit}L${pts.join('L')}L180 ${lit}Z`, lon: lon0, lat: dec };
}
export const inDaylight = (c, date) => sunHorizontal(date, c.lat, c.lon).alt > -0.83;
