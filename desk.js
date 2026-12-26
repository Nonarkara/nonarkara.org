// ════════════════════════════════════════════════════════
// THE DESK — the NON OS, as a document
// ════════════════════════════════════════════════════════
//
// This module is the desk. It imports the words, the data and the theme,
// and it imports NOTHING from the room — no three.js, no pavilion, no
// yard. That is deliberate. The desk is a document, and a document should
// not wait for a 3D world to be assembled before it can be read.
//
// It is also why this file exists as its own entry point: index.html
// loads it beside app.js, so the desk is painted while the room's
// megabyte of JavaScript is still downloading.
//
// What the desk needs from the room, it asks for by event. The room
// listens for 'desk:open' and opens the right thing. A document and a
// room that share a page should not have to share a module.

import { t, setLang, I18N, LANG, setTheme, CURRENT_THEME, CITIES, PROJECTS, OK_CODE } from './common.js';
import { openUrlModal } from './desk-actions.js';
import { readMarkets, marketFigure, daylightPath, inDaylight, when } from './desk-read.js';
import { IOC, IOC_CAPTURED, IOC_COUNT } from './ioc.js';
import './desk-signals.js';
import './focus-ui.js';
import './smaciti.js';

// ── A desk named in the URL opens NOW ──────────────────────────
//
// The desk is a document. It does not need the pavilion's 3D world to be
// built before it can be read, and the world takes seconds to assemble.
// Without this, a reader who asked for /?view=plan stares at the sign
// until the whole room has been constructed — and any instrument that
// measures the page in the first few seconds measures the sign rather
// than the desk.
//
// That decision now lives in boot.js, which imports nothing: it lands
// before this module's own dependencies have been fetched. The door
// module in app.js reaches the same conclusion later, from the same URL,
// and sets the view again. This is the same decision, taken early.

// ── The desk's nodes ──────────────────────────────────────
export const planEl  = document.getElementById('plan');
export const planProjEl = document.getElementById('plan-projects');
export const planPersEl = document.getElementById('plan-personal');
export const planPrivEl = document.getElementById('plan-private');
export const planCityEl = document.getElementById('plan-cities');
export const planTimeEl = document.getElementById('plan-time');
export const planDateEl = document.getElementById('plan-date');

// The clock's formats are built here too: the desk shows the time the
// moment it opens, and a clock that starts a second later is a clock that
// is not on the first screen when the reader arrives.
const PLAN_TIME_FMT = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Bangkok', hour12: false,
  hour: '2-digit', minute: '2-digit', second: '2-digit',
});
const PLAN_DATE_FMT = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Bangkok',
  weekday: 'short', day: '2-digit', month: 'short', year: 'numeric',
});
const CITY_FMT = new Map();

// ── The IOC wall's cells ──────────────────────────────────
// Twenty systems, one photograph each. A grid of links in the
// document, not objects in the room — so it is built here, with the desk.
// The IOC wall's cells — twenty systems, one photograph each — are a grid
// of links in the document, not objects in the room. They are built here
// for the same reason the desk is.
const iocGrid = document.getElementById('ioc-grid');
const iocCount = document.getElementById('ioc-count');
if (iocGrid) {
  const frag = document.createDocumentFragment();
  for (const s of IOC) {
    const a = document.createElement('a');
    a.className = 'ioc-cell';
    a.href = s.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    const img = document.createElement('img');
    img.src = s.shot;
    img.alt = s.title;
    img.loading = 'lazy';
    img.decoding = 'async';
    const cap = document.createElement('figcaption');
    const code = document.createElement('span');
    code.className = 'ioc-code';
    code.textContent = s.code;
    const name = document.createElement('span');
    name.className = 'ioc-name';
    name.textContent = s.title;
    cap.append(code, name);
    a.append(img, cap);
    frag.appendChild(a);
  }
  iocGrid.appendChild(frag);
  iocCount?.replaceChildren(...[`${IOC_COUNT} SYSTEMS ·\u00a0`, `STILLS ${IOC_CAPTURED}`].map((text) => {
    const part = document.createElement('span');      // breaks between the two, never in the date
    part.textContent = text;
    return part;
  }));
}

// ── Paint the desk ────────────────────────────────────────
// The same calls the room makes when it is ready; running them here
// means the desk is standing before the room is.
// Paint the desk. Every one of these is a function declaration further
// down, so they are callable here; what they needed from the module — the
// project list, the city list, the translations, the clock formats — is
// already defined above this point.
try { renderPlan(); } catch (_) {}
try { tickPlanClock(); } catch (_) {}
try { paintBrief(); } catch (_) {}
try { renderWorldMap(); } catch (_) {}
try { paintCouncil(); } catch (_) {}
// The room asks this flag before it re-renders the desk on a language
// change. The desk is ready as soon as it has painted itself.
window.__planReady = true;

export function renderPlan() { try { _renderPlanBody(); } catch (e) { /* don't cascade */ } }
function _renderPlanBody() {
  if (!planProjEl || !planPersEl) return;

  // Append live counts to section labels — only on render, so language
  // toggles refresh them too.
  const labelWithCount = (sel, key, n) => {
    const el = document.querySelector(sel);
    if (!el) return;
    el.textContent = `${t(key)} · ${n}`;
  };
  labelWithCount('[data-i18n="plan_projects"]', 'plan_projects', PROJECTS.length);
  labelWithCount('[data-i18n="plan_world"]',    'plan_world',    CITIES.length);

  // Projects by what they are for. Eighty-two equal cells in the order they
  // were built had no way in; six names do. A phone opens one at a time.
  const wide = matchMedia('(min-width: 720px)').matches;
  const opened = new Set([...planProjEl.querySelectorAll('details[open]')].map(d => d.dataset.kind));
  const first = !planProjEl.children.length;
  planProjEl.innerHTML = ['city', 'world', 'work', 'words', 'tools', 'play'].map(kind => {
    const list = PROJECTS.filter(p => p.kind === kind);
    return `<details class="plan-kind" data-kind="${kind}"${(first ? wide : opened.has(kind)) ? ' open' : ''}>
      <summary><span>${t('kind_' + kind)}</span><span class="n">${list.length}</span></summary>
      ${list.map(p => `<button class="plan-cell" data-code="${p.code}">
        <span class="code">${p.code}</span><span class="title">${p.title}</span><span class="state"></span>
      </button>`).join('')}
    </details>`;
  }).join('');
  planProjEl.querySelectorAll('.plan-cell').forEach(btn => {
    btn.addEventListener('click', () => {
      const p = PROJECTS.find(x => x.code === btn.dataset.code);
      if (p) openUrlModal(p.code, p.title, p.url);
    });
  });

  // Personal — identity surfaces + portrait gallery.
  const personal = [
    { glyph: '▢',  key: 'bookshelf',  title: t('cv_title_short'),  meta: 'CV',         click: () => askRoom({ kind: 'furniture', id: 'bookshelf' }) },
    { glyph: '◯',  key: 'pedestal',   title: t('li_title_short'),  meta: 'LINKEDIN',   click: () => askRoom({ kind: 'furniture', id: 'pedestal' }) },
    { glyph: '☕', key: 'coffee',     title: t('co_title_short'),  meta: 'CONTACT',    click: () => askRoom({ kind: 'furniture', id: 'coffee' }) },
    { glyph: '◈',  key: 'portraits',  title: 'portraits · share hi-res', meta: 'PHOTOS', click: () => askRoom({ kind: 'portraits' }) },
    { glyph: '·',  key: 'cup',        title: t('sabai_short'),     meta: '· · ·',      click: () => askRoom({ kind: 'furniture', id: 'cup' }) },
  ];
  planPersEl.innerHTML = personal.map((row, i) => `
    <button class="plan-row" data-i="${i}">
      <span class="glyph">${row.glyph}</span>
      <span class="title">${row.title}</span>
      <span class="meta">${row.meta}</span>
    </button>
  `).join('');
  planPersEl.querySelectorAll('.plan-row').forEach((btn, i) => {
    btn.addEventListener('click', personal[i].click);
  });

  // (PRIVATE/TKC section removed — was leaking the password publicly.)
  // (WORLD · TIME list replaced by SVG world map — see renderWorldMap)

  // Status dots (paint from cached data if present, else dim)
  paintPlanStatus(window.__lastStatusData || null);
}

let litAt = 0;
export function tickPlanClock() { try { _tickPlanClockBody(); } catch (_) {} }
// Intl.DateTimeFormat is expensive to construct; the clock built three
// of them every second, forever. Build each shape once — at the top of
// the module, with the desk, because the desk's clock is on the first
// screen the moment the desk opens.
function cityFmt(tz) {
  let f = CITY_FMT.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour12: false, hour: '2-digit', minute: '2-digit' });
    CITY_FMT.set(tz, f);
  }
  return f;
}
function _tickPlanClockBody() {
  if (!planTimeEl) return;
  const now = new Date();
  const fmt = PLAN_TIME_FMT.format(now);
  const dfmt = PLAN_DATE_FMT.format(now).toUpperCase();
  if (planTimeEl) planTimeEl.textContent = fmt;
  if (planDateEl) planDateEl.textContent = `${dfmt} · BANGKOK · GMT+7`;
  if (now - litAt > 60_000) paintDaylight(now);
  // World map labeled cities — refresh local time text below each
  // labeled dot once a minute (the SVG label text content swap is
  // cheap, runs every tick).
  const svg = document.getElementById('plan-worldmap');
  if (svg) {
    svg.querySelectorAll('text.city-time').forEach(t => {
      const tz = t.dataset.tz;
      if (!tz) return;
      try {
        t.textContent = cityFmt(tz).format(now);
      } catch { /* bad tz */ }
    });
  }
}
setInterval(() => { if (!document.hidden) tickPlanClock(); }, 1000);

export function paintBrief() {
  try {
    const b = window.__brief || {};
    const m = readMarkets(b.quotes, LANG);
    const put = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
    if (m.rows.length) document.getElementById('mk').innerHTML = marketFigure(m, LANG);
    // The fold says what is inside it, so a closed board still answers.
    put('os-signals-says', [m.line, b.wx && `${b.wx.temp} °C`].filter(Boolean).join(' · '));
    if (b.fx?.eurThb) put('fx-note', `EUR/THB ${b.fx.eurThb} · GBP/THB ${b.fx.gbpThb} · JPY 100 ${b.fx.jpyPer100}`);
    document.getElementById('wx-now').hidden = !b.wx;     // no reading, no big dash
    if (b.wx) {
      put('brief-wx-temp', `${b.wx.temp} °C`);
      put('brief-wx-sub', `Bangkok · ${t('wx_' + b.wx.desc)} · ${t('wx_humidity')} ${b.wx.humidity}% · ${t('wx_wind')} ${b.wx.wind} km/h`);
    }
    // Two readings against the two lines they are judged by. The US index
    // is a different measurement and stays in words.
    const pm = b.pm25 || {};
    const air = [['Bangkok', pm.bkk ?? b.aqi?.pm25, pm.bkk != null ? 'GISTDA' : 'Open-Meteo'], ['Phuket', pm.phuket, 'GISTDA']]
      .filter(([, v]) => Number.isFinite(v));
    const top = Math.max(50, ...air.map(([, v]) => v));
    const el = document.getElementById('air');
    if (el && air.length) {
      el.innerHTML = air.map(([place, v, src]) => `<div class="air-row"><span>${place}</span>
        <span class="air-track"><i style="width:${(v / top * 100).toFixed(1)}%"${v > 37.5 ? ' data-over' : ''}></i><b style="left:${15 / top * 100}%"></b><b style="left:${37.5 / top * 100}%"></b></span>
        <span class="air-val">${v.toFixed(1)}</span><small>${src}</small></div>`).join('')
        + (b.aqi?.aqi != null ? `<p class="air-note">US AQI ${b.aqi.aqi} · ${b.aqi.level} · Open-Meteo</p>` : '');
    }
  } catch (_) {}
}

export function paintCouncil() {
  try {
    const data = (window.__brief && window.__brief.council) || null;
    const row = document.getElementById('plan-council');
    if (!row) return;
    if (!data) {
      row.dataset.status = 'unknown';
      document.getElementById('council-status').textContent = '— ';
      document.getElementById('council-meta').textContent = 'checking';
      return;
    }
    // A checker that stopped in June cannot say the council is down today.
    const heard = Date.parse(data.ts);
    const silent = !Number.isFinite(heard) || Date.now() - heard > 48 * 3600_000;
    const s = silent ? 'unknown' : data.status || 'unknown';
    row.dataset.status = s;
    const statusEl = document.getElementById('council-status');
    const metaEl = document.getElementById('council-meta');
    statusEl.textContent =
      s === 'healthy'  ? 'HEALTHY' :
      s === 'degraded' ? `DEGRADED · ${data.count}` :
      s === 'down'     ? `DOWN · ${data.count} STRIKES` :
                         '';
    if (silent) {
      metaEl.textContent = Number.isFinite(heard) ? `${t('council_silent')} ${when(heard, LANG, false)}` : '—';
    } else if (data.ts) {
      const age = Math.max(0, Math.floor((Date.now() - new Date(data.ts).getTime()) / 60000));
      const ago = age < 1 ? 'just now'
                : age < 60 ? age + 'm ago'
                : Math.floor(age / 60) + 'h ago';
      metaEl.textContent = 'last check ' + ago;
    } else {
      metaEl.textContent = '';
    }
  } catch (_) {}
}

export function renderWorldMap() {
  const svg = document.getElementById('plan-worldmap');
  if (!svg) return;
  // Braun "GMT WELTZEIT" travel-clock face, after Dieter Rams.
  // No continent decoration — pure timezone grid: 24 hairline
  // meridians at 15° each, equator + tropic references, hour
  // offsets across the top, cities placed by lat/lon as small
  // dots with their abbreviated names. Bangkok = home in amber.

  // 25 vertical lines (-12h … +12h), every 15° of longitude
  const meridians = [];
  for (let h = -12; h <= 12; h++) {
    const x = h * 15;
    const cls = (h === 0) ? 'meridian prime' : 'meridian';
    meridians.push(`<line class="${cls}" x1="${x}" y1="-72" x2="${x}" y2="72"/>`);
  }

  // Equator + soft tropic reference lines
  const guides = `
    <line class="equator"   x1="-180" y1="0"   x2="180" y2="0"/>
    <line class="reference" x1="-180" y1="-23" x2="180" y2="-23"/>
    <line class="reference" x1="-180" y1="23"  x2="180" y2="23"/>
  `;

  // Hour offset numbers across the top edge — every 3h, plus the meridian
  const hourLabels = [];
  for (let h = -12; h <= 12; h += 3) {
    if (h === 0) { hourLabels.push(`<text class="tz-label gmt" x="0" y="-78" text-anchor="middle">GMT</text>`); continue; }
    const x = h * 15;
    const lbl = h > 0 ? `+${h}` : `${h}`;
    hourLabels.push(`<text class="tz-label" x="${x}" y="-78" text-anchor="middle">${lbl}</text>`);
  }

  // Cities — dot + label + live time. Per-city offsets nudge labels
  // out of overlap zones (Tokyo/Shanghai/Bangkok/Sydney/Honiara all
  // crowd the eastern hemisphere; offsets give each one breathing
  // room without lying about their actual lat/lon dot positions).
  const labeled = ['Bangkok','London','Tokyo','New York','Sydney','Honiara','Shanghai','Dubai'];
  const offsets = {
    // name → { dx, dy, anchor }   in viewBox units
    'Bangkok':  { dx: -4, dy:  0, anchor: 'end' },       // west, over open sea: Manila's dot sat in the middle of the name
    'London':   { dx:  0, dy: -14, anchor: 'middle' },    // straight up at GMT
    'Tokyo':    { dx:  3, dy: -4, anchor: 'start' },     // up-east
    'Shanghai': { dx: -3, dy: -4, anchor: 'end' },       // up-west of dot
    'New York': { dx:  4, dy:  7, anchor: 'start' },     // below-east: Boston sat on the N
    'Sydney':   { dx: -3, dy:  9, anchor: 'end' },       // below-west: east runs off the map
    'Honiara':  { dx: -3, dy:  9, anchor: 'end' },       // below-west
    'Dubai':    { dx: -3, dy: -4, anchor: 'end' },       // up-west
  };
  const dotSvg = CITIES.map(c => {
    const x = c.lon, y = -c.lat;
    const home = c.home ? ' home' : '';
    const r = c.home ? 2.2 : 1.4;
    const showLabel = c.home || labeled.includes(c.name);
    const o = offsets[c.name] || { dx: 3, dy: -4, anchor: 'start' };
    const labelEls = showLabel ? `
      <text class="city-label${home}" x="${x + o.dx}" y="${y + o.dy}" text-anchor="${o.anchor}">${c.name.toLowerCase()}</text>
      <text class="city-label city-time" data-tz="${c.tz}" x="${x + o.dx}" y="${y + o.dy}" dy="1.1em" text-anchor="${o.anchor}">--:--</text>
    ` : '';
    return `
      <g class="city-grp" data-name="${c.name}">
        <circle class="city${home}" cx="${x}" cy="${y}" r="${r}"/>
        ${labelEls}
      </g>
    `;
  }).join('');

  // Bottom strip — Braun homage caption
  const homage = `<text class="tz-label gmt" x="-178" y="83" text-anchor="start">GMT · WELTZEIT</text>
                  <text class="tz-label lit-count" x="178" y="83" text-anchor="end"></text>`;

  svg.innerHTML = '<path class="lit"/><circle class="sun" r="3.2"/>' + guides + meridians.join('') + hourLabels.join('') + dotSvg + homage;

  paintDaylight(new Date());

  svg.querySelectorAll('.city-grp').forEach(g => {
    g.style.cursor = 'pointer';
    g.addEventListener('click', () => {
      const c = CITIES.find(x => x.name === g.dataset.name);
      if (c) document.dispatchEvent(new CustomEvent('desk:open', { detail: { kind: 'city', city: c } }));
    });
  });
}

// Where the sun is now. The hours say what time it is there; the light says
// whether to call.
function paintDaylight(now) {
  const svg = document.getElementById('plan-worldmap');
  const lit = svg?.querySelector('.lit');
  if (!lit) return;
  litAt = +now;
  const day = daylightPath(now);
  lit.setAttribute('d', day.d);
  svg.querySelector('.sun').setAttribute('cx', day.lon.toFixed(1));
  svg.querySelector('.sun').setAttribute('cy', (-day.lat).toFixed(1));
  let n = 0;
  svg.querySelectorAll('.city-grp').forEach(g => {
    const up = inDaylight(CITIES.find(c => c.name === g.dataset.name), now);
    g.classList.toggle('night', !up);
    n += up;
  });
  svg.querySelector('.lit-count').textContent = `${t('daylight_in')} ${n}/${CITIES.length}`;
}

export function paintPlanStatus(data) { try { _paintPlanStatusBody(data); } catch (_) {} }
function _paintPlanStatusBody(data) {
  if (!planProjEl) return;
  // Telemetry ribbon stats — derived from the snapshot.
  const ribLast   = document.getElementById('ribbon-last');
  const ribMs     = document.getElementById('ribbon-ms');
  if (data?.ts && ribLast) {
    const age = Math.max(0, Math.floor((Date.now() - new Date(data.ts).getTime()) / 1000));
    ribLast.textContent = age < 60 ? age + 's' : Math.floor(age / 60) + 'm';
  }
  if (data?.sites && ribMs) {
    const ms = Object.values(data.sites).map(s => s.ms).filter(Number.isFinite).sort((a, b) => a - b);
    const median = ms.length ? ms[Math.floor(ms.length / 2)] : 0;
    ribMs.textContent = `${median} ms`;
  }
  let okCount = 0, total = 0;
  planProjEl.querySelectorAll('.plan-cell').forEach(cell => {
    const code = cell.dataset.code;
    const p = PROJECTS.find(x => x.code === code);
    if (!p) return;
    const entry = data?.sites?.[p.dom];
    if (!entry) {
      cell.removeAttribute('data-status');
      return;
    }
    total++;
    const ok = OK_CODE(entry.code);
    cell.dataset.status = ok ? 'ok' : 'fail';
    cell.querySelector('.state').textContent = ok ? '' : t('state_down');
    if (ok) okCount++;
  });
  // The summary line and the 30-day uptime belong to the fleet console —
  // it knows which stations are parked, and counting a closed platform as
  // a failure would make the board lie.
}

// ── Asking the room to open something ─────────────────────
// The desk knows what was tapped. The room knows how to open it.
function askRoom(detail) {
  try { document.dispatchEvent(new CustomEvent('desk:open', { detail })); }
  catch (_) { /* no room listening yet — the click does nothing */ }
}

// The agenda is the host's day. A guest never downloads it, and the
// desk does not ask the listener until this device has chosen NON OS.
function bootAgenda() {
  const start = () => {
    if (document.body?.dataset.mode !== 'host') return;
    import('./agenda.js').then((m) => m.startAgenda()).catch(() => {});
  };
  start();
  try {
    new MutationObserver(start).observe(document.body, {
      attributes: true,
      attributeFilter: ['data-mode'],
    });
  } catch (_) { /* no desk yet */ }
}
bootAgenda();

function paintLanguage() {
  document.body.dataset.lang = LANG;
  document.documentElement.lang = LANG;
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.dataset.i18n;
    const html = I18N[LANG][key + '_html'] || I18N.en[key + '_html'];
    if (html) el.innerHTML = html;
    else el.textContent = t(key);
  });
  document.querySelectorAll('#lang button[data-l], #plan-lang button[data-l]').forEach(btn => {
    const active = btn.dataset.l === LANG;
    btn.classList.toggle('on', active);
    btn.setAttribute('aria-pressed', String(active));
  });
  renderPlan();
  paintBrief();
  paintDaylight(new Date());
  document.dispatchEvent(new Event('desk:language'));
}
for (const button of document.querySelectorAll('#lang button[data-l], #plan-lang button[data-l]')) {
  button.addEventListener('click', () => {
    setLang(button.dataset.l);
    try { localStorage.setItem('nonarkara.lang', LANG); } catch {}
    paintLanguage();
  });
}
paintLanguage();

function paintDeskTheme() {
  const badge = document.getElementById('os-r-theme');
  if (badge) badge.textContent = CURRENT_THEME.toUpperCase();
  document.getElementById('theme-color-meta')?.setAttribute('content', CURRENT_THEME === 'dark' ? '#000000' : '#f5f5f0');
}
for (const id of ['plan-theme', 'hud-theme']) {
  document.getElementById(id)?.addEventListener('click', () => {
    setTheme(CURRENT_THEME === 'dark' ? 'light' : 'dark');
    try { localStorage.setItem('nonarkara.theme', CURRENT_THEME); } catch {}
    paintDeskTheme();
    document.dispatchEvent(new Event('desk:theme'));
  });
}
paintDeskTheme();
