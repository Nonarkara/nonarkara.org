import assert from 'node:assert/strict';
import worker from './src/index.js';
import { readFileSync } from 'node:fs';
import { airReading, floodAlert, latestEpisode, marketMoves, refreshSignals, signalSnapshot } from './src/signals.js';

const reading = airReading({ source: 'air4thai', stations: [{
  station_key: 'example', name_en: 'Station fixture', pm25: 0, pm25_time: '2026-12-12T08:00',
}] });
assert.equal(reading.value, 0);
assert.equal(reading.observedAt, Date.parse('2026-12-12T01:00Z'));
assert.throws(() => airReading({ source: 'air4thai', stations: [{ value: 7 }] }));
assert.throws(() => latestEpisode('<!DOCTYPE x><rss></rss>'));
const episode = (guid, title, day, url = '') => '<item><guid>' + guid + '</guid><title>' + title
  + '</title><pubDate>' + day + ' Dec 2026 00:00:00 GMT</pubDate><link>' + url + '</link></item>';
const latest = latestEpisode('<rss><channel>'
  + episode('a', 'Older', '05') + episode('a', 'New &amp; real', '10', 'https://open.spotify.com/episode/abc')
  + episode('a', 'Stale duplicate', '06') + '</channel></rss>');
assert.equal(latest.title, 'New & real');
assert.equal(latest.spotify, 'https://open.spotify.com/episode/abc');
assert.equal(latestEpisode('<rss>' + episode('b', 'No link', '11', 'https://example.com/episode/abc') + '</rss>').spotify, null);

// The episode's own file, from the publisher's host only.
const withAudio = (url) => latestEpisode('<rss>' + episode('c', 'Sound', '11')
  .replace('</item>', '<enclosure url="' + url + '" type="audio/mpeg"/></item>') + '</rss>').audio;
assert.equal(withAudio('https://api.nonarkara.org/podcast/nonism/a.mp3'), 'https://api.nonarkara.org/podcast/nonism/a.mp3');
assert.equal(withAudio('https://example.com/podcast/a.mp3'), null);
assert.equal(withAudio('https://api.nonarkara.org/podcast/../brain.mp3'), null);

const alert = (rule, ts, value = 4, message_en = 'Station fixture: high water (level ' + value + ')') =>
  ({ rule, ts, value, message_en, message_th: 'สถานีทดสอบ' });
const gauges = { sources: { thaiwater_wl: { lastOk: '2026-12-12T11:50:00Z' } } };
const flood = (...alerts) => floodAlert({ data_as_of: '2026-12-12T12:00:00Z', alerts }, gauges);
const old = alert('wl_level', '2026-12-10T00:00:00Z', 5);
const level = flood(alert('ff_imminent', '2026-12-12T11:00:00Z', 9), alert('wl_level', '2026-12-12T09:00:00Z'),
  alert('wl_level', '2026-12-12T08:00:00Z', 5), alert('wl_level', '2026-12-12T07:00:00Z', 5), old);
assert.equal(level.raisedAt, Date.parse('2026-12-12T08:00:00Z'), 'the worst measured level wins, then the newest');
assert.equal(level.observedAt, Date.parse('2026-12-12T11:50:00Z'), 'dated by the gauges, not by the web server');
assert.equal(level.partial, false);
assert.equal(flood(alert('wl_level', '2026-12-12T09:00:00Z')).partial, true, 'a cut list cannot claim the worst of the day');
assert.equal(flood(old).none, true, 'a day-old alert is not news');
const upcoming = alert('wl_level', '2026-12-13T12:00:00Z', 9);
assert.equal(flood(upcoming, old).raisedAt, undefined, 'a future level cannot be the worst past event');
assert.equal(flood(upcoming, old).coverageUnknown, true, 'discarding a future event is not an all-clear');
assert.equal(flood(alert('wl_level', '2026-12-11T12:00:00Z')).none, true, 'the lower boundary is exclusive');
assert.equal(flood(alert('wl_level', '2026-12-12T12:00:00Z')).raisedAt,
  Date.parse('2026-12-12T12:00:00Z'), 'the upper boundary is inclusive');
assert.equal(flood(upcoming, alert('wl_level', '2026-12-12T11:00:00Z'), old).partial, true);
assert.equal(flood(alert('wl_level', 'invalid date'), old).coverageUnknown, true);
assert.equal(flood(alert('wl_level', '2026-12-12T11:00:00Z', null), old).coverageUnknown, true,
  'a malformed measurement must not turn into an all-clear');
assert.equal(flood(alert('wl_near_bank_rush', '2026-12-12T10:00:00Z'), old).forecast, true, 'a running forecast is not silence');
assert.equal(flood(alert('rain_24h', '2026-12-12T11:00:00Z')).coverageUnknown, true,
  'a truncated list cannot prove silence');
assert.throws(() => floodAlert({ data_as_of: '2026-12-12T12:00:00Z', alerts: [old] }, {}), 'no gauge time, no reading');

const quote = (symbol, kind, updatedAt, changePct = 1.56) => ({ symbol, quote: { kind, updatedAt, changePct } });
const friday = '2026-12-11T21:00:00Z';
const moves = marketMoves({ source: 'yahoo', names: [
  quote('NVDA', 'live', friday), quote('SET', 'mock', friday), quote('JPM', 'live', '2026-12-11T20:59:00Z', -0.09)] });
assert.deepEqual(moves.moves, [{ symbol: 'NVDA', changePct: 1.6 }, { symbol: 'JPM', changePct: -0.1 }]);
assert.equal(moves.observedAt, Date.parse('2026-12-11T20:59:00Z'), 'the oldest print dates the line');
assert.throws(() => marketMoves({ source: 'yahoo', names: [quote('SET', 'mock', friday)] }), 'demonstration data is refused');
const weekend = { STATUS: { get: async (k) => k.endsWith('markets') ? { data: moves, checkedAt: 0 } : null } };
const market = async (day) => (await signalSnapshot(weekend, Date.parse(day))).rows.find(r => r.id === 'markets').state;
assert.equal(await market('2026-12-14T09:00:00Z'), 'fresh', 'a weekend close is not stale');
assert.equal(await market('2026-12-16T09:00:00Z'), 'stale');

// Node accepts redirect:'error'; the Workers runtime throws on it.
assert(!/redirect:\s*'error'/.test(readFileSync(new URL('./src/signals.js', import.meta.url), 'utf8')));

// A withdrawn or scheduled episode must not outlive or hide the real one.
const when = Date.parse('2026-12-12T00:00:00Z');
assert.equal(latestEpisode('<rss>' + episode('f', 'Scheduled', '20') + episode('g', 'Out now', '11') + '</rss>', when).title, 'Out now');

const store = new Map();
const env = { STATUS: { get: async (k) => store.get(k), put: async (k, v) => { store.set(k, JSON.parse(v)); } } };
let air = reading, now = reading.observedAt + 60_000;
const airSpec = { id: 'air', ordered: true, cadence: 60_000, load: async () => {
  if (!air) throw Error('429');
  return air;
} };
const showSpec = { id: 'nonism', cadence: 60_000, load: async () => ({ ...latest, show: 'Podcast fixture' }) };
await refreshSignals(env, now, [airSpec, showSpec]);
const row = async (id) => (await signalSnapshot(env, now)).rows.find(r => r.id === id);
assert.equal((await row('air')).state, 'fresh');
assert.equal((await row('nonism')).state, 'fresh', 'old publication is not stale when freshly checked');
assert.equal((await row('flood')).state, 'unavailable', 'a source with no reading yet says so');
now += 4 * 60 * 60 * 1000;
await refreshSignals(env, now, [airSpec, showSpec]);
assert.equal((await row('air')).state, 'stale', 'refetch cannot refresh an old air observation');
assert.equal((await row('nonism')).state, 'fresh');
const lastGood = (await row('air')).checkedAt;
now += 60_000;
air = { ...reading, observedAt: reading.observedAt - 1 };
await refreshSignals(env, now, [airSpec]);
assert.equal((await row('air')).checkedAt, lastGood, 'out-of-order reading does not replace last good');
now += 4 * 60 * 60 * 1000;
air = null;
await refreshSignals(env, now, [airSpec]);
assert.equal((await row('air')).data.value, 0, 'isolated failure preserves last good');
assert.equal((await row('world')).state, 'unavailable');
let shown = { ...latest, show: 'Podcast fixture' };
const swap = { id: 'nonism', cadence: 60_000, load: async () => { if (!shown) throw Error('down'); return shown; } };
now += 60 * 60 * 1000;
shown = { ...shown, title: 'Earlier episode', publishedAt: shown.publishedAt - 1 };
await refreshSignals(env, now, [swap]);
assert.equal((await row('nonism')).data.title, 'Earlier episode', 'a withdrawn episode leaves the desk');
shown = null;
for (let i = 0; i < 12; i++) await refreshSignals(env, now += 15 * 60_000, [swap]);
shown = { ...latest, show: 'Podcast fixture' };
await refreshSignals(env, now += 15 * 60_000, [swap]);
assert.equal((await row('nonism')).checkedAt, now, 'a recovered source returns within a quarter hour');
const route = 'https://api.nonarkara.org/signals/v1';
assert.equal((await worker.fetch(new Request(route, { method: 'POST' }), env)).status, 405);
const response = await worker.fetch(new Request(route), env);
assert.equal(response.headers.get('cache-control'), 'no-store');
assert.equal((await response.json()).version, 1);
console.log('signals: real units, strict publication links, partial failures, last-good snapshots and read-only route');
