// Server-owned, read-only public summaries. Never fetch URLs from a request.
const MIN = 60_000;
const HOUR = 60 * MIN;
const MAX_BYTES = 512 * 1024;
export const AIR = 'https://air.nonarkara.org/api/stations/nearest?lat=13.746&lng=100.534&limit=1';
export const FLOOD = 'https://flood.nonarkara.org/api/alerts?limit=300';
export const FLOOD_HEALTH = 'https://flood.nonarkara.org/api/health';
export const MARKETS = 'https://siam-markets.pages.dev/api/market-pulse';
export const SHOWS = [
  ['nonism', 'The Non-Philosophy Podcast', 'nonism/feed.xml'],
  ['world', 'The World in Twenty Minutes', 'feed.xml'],
  ['oneapp', 'One App a Day with Dr Non', 'oneapp/feed.xml'],
];

async function checkedText(response) {
  if (!response.ok || !response.body) throw Error('source unavailable');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return text + decoder.decode();
      bytes += value.byteLength;
      if (bytes > MAX_BYTES) throw Error('source too large');
      text += decoder.decode(value, { stream: true });
    }
  } finally { await reader.cancel().catch(() => {}); }
}

// 'manual', not 'error': the Workers runtime throws on 'error', while Node
// accepts it, so every reader passed here and failed in production. A
// redirect comes back as a 3xx and checkedText refuses it.
const fetchText = async (url) => checkedText(await fetch(url, {
  signal: AbortSignal.timeout(5000), redirect: 'manual',
}));

const label = (s, max = 180) => typeof s === 'string'
  ? s.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : '';

export function airReading(body) {
  const s = body?.stations?.[0];
  const time = s?.pm25_time;
  // Air4Thai in the AirDash contract emits local Thai timestamps with no offset.
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(time)) throw Error('no observation time');
  const observedAt = Date.parse(time + '+07:00');
  if (body.source !== 'air4thai' || !label(s.name_en) || !label(s.station_key)
      || !Number.isFinite(observedAt) || !Number.isFinite(s.pm25) || s.pm25 < 0) {
    throw Error('invalid station observation');
  }
  return {
    title: label(s.name_en), titleTh: label(s.name_th), station: label(s.station_key, 32),
    value: s.pm25, unit: 'µg/m³', provider: 'Air4Thai', observedAt,
  };
}

// The worst measured level in the last day, newest first among equals: a
// fresh "high water" must not hide an older "overflowing banks".
//
// FloodDash also raises forecasts ("may reach the bank within hours"). A
// sentence counted from the moment it was raised is wrong by the time a desk
// shows it, so the sentence stays out, but its existence does not: silence
// about levels while a forecast is running would read as an all-clear.
//
// `health` dates the reading. The alert list's own data_as_of is the moment
// the response was built, so a dead gauge feed would look current for ever.
export function floodAlert(body, health) {
  const asOf = Date.parse(body?.data_as_of);
  const observedAt = Date.parse(health?.sources?.thaiwater_wl?.lastOk);
  if (!Number.isFinite(asOf) || !Number.isFinite(observedAt) || !Array.isArray(body.alerts)) {
    throw Error('invalid alert feed');
  }
  let lowerBoundarySeen = false;
  let invalid = false;
  const recent = [];
  for (const a of body.alerts) {
    const ts = Date.parse(a?.ts);
    if (!Number.isFinite(ts) || ts > asOf || typeof a.rule !== 'string') {
      invalid = true;
    } else if (ts <= asOf - 24 * HOUR) {
      lowerBoundarySeen = true;
    } else if (a.rule === 'wl_level' && (!Number.isFinite(a.value) || !label(a.message_en))) {
      invalid = true;
    } else {
      recent.push({ ...a, raisedAt: ts });
    }
  }
  const worst = recent.filter(a => a.rule === 'wl_level')
    .sort((a, b) => b.value - a.value || b.raisedAt - a.raisedAt)[0];
  const base = { provider: 'FloodDash', observedAt };
  // The list has a fixed length. If all of it is recent, older rows fell off
  // the end: it can show an alert, but not the worst one, and not silence.
  const partial = invalid || !lowerBoundarySeen;
  if (worst) {
    return { ...base, title: label(worst.message_en), titleTh: label(worst.message_th), raisedAt: worst.raisedAt, partial };
  }
  if (recent.some(a => /^(wl_|ff_)/.test(a.rule))) return { ...base, forecast: true };
  if (partial) return { ...base, coverageUnknown: true };
  return { ...base, none: true };
}

// Day changes for the names Siam Markets watches. Its own SET price is
// marked demonstration data at the source, so it is not read here.
export function marketMoves(body) {
  const rows = (Array.isArray(body?.names) ? body.names : []).filter(n =>
    n?.quote?.kind === 'live' && /^[A-Z0-9.^-]{1,12}$/.test(n.symbol)
    && Number.isFinite(n.quote.changePct) && Number.isFinite(Date.parse(n.quote.updatedAt))).slice(0, 5);
  if (body?.source !== 'yahoo' || !rows.length) throw Error('no live quotes');
  return {
    moves: rows.map(n => ({ symbol: n.symbol, changePct: Math.round(n.quote.changePct * 10) / 10 })),
    provider: 'Yahoo',
    // The oldest print dates the line: no name looks newer than it is.
    observedAt: Math.min(...rows.map(n => Date.parse(n.quote.updatedAt))),
  };
}

// The explicitly configured publisher's RSS v2 subset. No embedded HTML,
// external entities or description text enters the payload.
function rssField(item, name) {
  const value = item.match(new RegExp('<' + name + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + name + '>', 'i'))?.[1]?.trim();
  if (!value) return '';
  if (value.startsWith('<![CDATA[') && value.endsWith(']]>')) return value.slice(9, -3);
  return value.replace(/&(amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);/gi, (all, key) => {
    const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[key];
    if (named) return named;
    const num = key.startsWith('#x') ? parseInt(key.slice(2), 16) : Number(key.slice(1));
    return Number.isInteger(num) && num > 0 && num <= 0x10ffff ? String.fromCodePoint(num) : all;
  });
}

export function latestEpisode(xml, now = Date.now()) {
  if (!/<rss\b/i.test(xml) || /<!DOCTYPE|<!ENTITY/i.test(xml)) throw Error('invalid RSS');
  const unique = new Map();
  for (const [, item] of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    const guid = label(rssField(item, 'guid'), 256);
    const title = label(rssField(item, 'title'));
    const publishedAt = Date.parse(rssField(item, 'pubDate'));
    // A scheduled episode is not out yet, and must not hide the one that is.
    if (!guid || !title || !Number.isFinite(publishedAt) || publishedAt > now + 5 * MIN) continue;
    if ((unique.get(guid)?.publishedAt ?? -Infinity) >= publishedAt) continue;
    const url = rssField(item, 'link');
    const spotify = /^https:\/\/open\.spotify\.com\/episode\/[A-Za-z0-9]+\/?(?:\?[^\s<>]*)?$/.test(url)
      ? url.split('?')[0] : null;
    const file = item.match(/<enclosure\b[^>]*\burl="([^"]+)"/i)?.[1] || '';
    const audio = /^https:\/\/api\.nonarkara\.org\/podcast\/[\w./-]+\.mp3$/.test(file) && !file.includes('..')
      ? file : null;
    unique.set(guid, { guid, title, publishedAt, spotify, audio });
  }
  const latest = [...unique.values()].sort((a, b) => b.publishedAt - a.publishedAt)[0];
  if (!latest) throw Error('no valid publication');
  return latest;
}

const specs = [
  { id: 'air', ordered: true, cadence: 15 * MIN, age: 3 * HOUR, load: async () => airReading(JSON.parse(await fetchText(AIR))) },
  { id: 'flood', cadence: 15 * MIN, age: 2 * HOUR, load: async () => floodAlert(
    ...(await Promise.all([FLOOD, FLOOD_HEALTH].map(fetchText))).map(text => JSON.parse(text))) },
  // Four days: a Friday close is still the latest print on Monday.
  { id: 'markets', cadence: 15 * MIN, age: 96 * HOUR, load: async () => marketMoves(JSON.parse(await fetchText(MARKETS))) },
  ...SHOWS.map(([id, title, path]) => ({
    id, cadence: HOUR, age: 3 * HOUR,
    load: async (env) => {
      // In production the feeds are in the Worker's own R2 binding. The
      // local preview reads the same public publisher URL.
      const source = env.PODCAST ? await (async () => {
        const file = await env.PODCAST.get(path);
        if (!file || file.size > MAX_BYTES) throw Error('feed unavailable');
        return file.text();
      })() : await fetchText('https://api.nonarkara.org/podcast/' + path);
      return { show: title, ...latestEpisode(source) };
    },
  })),
];

async function read(kv, id) {
  return kv.get('signals:v1:' + id, 'json');
}

// Cron only. A visitor never fans out upstream calls or drives KV writes.
export async function refreshSignals(env, now = Date.now(), adapters = specs) {
  await Promise.allSettled(adapters.map(async (s) => {
    const previous = await read(env.STATUS, s.id);
    if (previous && now - previous.attemptedAt < (previous.backoff || s.cadence)) return;
    let record;
    try {
      const data = await s.load(env);
      const timestamp = data.observedAt ?? data.publishedAt;
      // Only a single gauge has an order to keep. A withdrawn episode or a
      // slower ticker moves the date back, and the source is still right.
      const previousTime = (s.ordered && previous?.data?.observedAt) || -Infinity;
      if (!Number.isFinite(timestamp) || timestamp > now + 5 * MIN || timestamp < previousTime) {
        throw Error('out of order observation');
      }
      record = { data, checkedAt: now, attemptedAt: now };
    } catch {
      // A source that is back should be back on the desk within minutes.
      record = { ...previous, attemptedAt: now, backoff: 15 * MIN };
    }
    await env.STATUS.put('signals:v1:' + s.id, JSON.stringify(record));
  }));
}

export async function signalSnapshot(env, now = Date.now()) {
  const rows = await Promise.all(specs.map(async (s) => {
    try {
      const record = await read(env.STATUS, s.id);
      if (!record?.data) return { id: s.id, state: 'unavailable' };
      const expiresAt = (record.data.observedAt ?? record.checkedAt) + s.age;
      return {
        id: s.id, state: now >= expiresAt ? 'stale' : 'fresh', checkedAt: record.checkedAt,
        expiresAt, data: record.data,
      };
    } catch { return { id: s.id, state: 'unavailable' }; }
  }));
  return { version: 1, rows };
}
