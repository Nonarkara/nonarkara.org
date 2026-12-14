// Isolated workerd receipt: execute the real scheduled handler; upstream
// publishers and the fleet are fixtures, not outbound production calls.
import worker from '../src/index.js';
import { AIR, FLOOD, FLOOD_HEALTH, MARKETS } from '../src/signals.js';

export default {
  fetch: worker.fetch,
  async scheduled(event, env, ctx) {
    const now = new Date();
    const thaiHour = new Date(now.getTime() + 7 * 3600_000).toISOString().slice(0, 16);
    const published = new Date(now.getTime() - 60_000).toUTCString();
    const podcast = { async get() {
      const xml = `<rss><channel><item><guid>fixture</guid><title>Fixture episode</title><pubDate>${published}</pubDate></item></channel></rss>`;
      return { size: xml.length, text: async () => xml };
    } };
    const realFetch = globalThis.fetch;
    globalThis.fetch = async (input, options) => {
      const url = typeof input === 'string' ? input : input.url;
      if ([AIR, FLOOD, FLOOD_HEALTH, MARKETS].includes(url) && options.redirect !== 'manual') {
        throw Error('configured readers must decline redirects');
      }
      if (url === AIR) return Response.json({ source: 'air4thai', stations: [
        { pm25_time: thaiHour, pm25: 11, station_key: 'fixture', name_en: 'Fixture station' },
      ] });
      if (url === FLOOD) return Response.json({ data_as_of: now.toISOString(), alerts: [
        { ts: new Date(now.getTime() + 60_000).toISOString(), rule: 'wl_level', value: 5, message_en: 'Future fixture' },
      ] });
      if (url === FLOOD_HEALTH) return Response.json({ sources: { thaiwater_wl: { lastOk: now.toISOString() } } });
      if (url === MARKETS) return Response.json({ source: 'yahoo', names: [
        { symbol: 'TEST', quote: { kind: 'live', changePct: 1, updatedAt: now.toISOString() } },
      ] });
      return new Response(null, { status: 200 });
    };
    try {
      await worker.scheduled(event, { STATUS: env.STATUS, PODCAST: podcast }, ctx);
    } finally {
      globalThis.fetch = realFetch;
    }
  },
};
