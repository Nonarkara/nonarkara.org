import { LANG, t } from './common.js';

// Where a row goes before its first reading, and where a dashboard row always goes.
const sources = {
  air: ['AirDash', 'https://air.nonarkara.org/'],
  flood: ['FloodDash', 'https://flood.nonarkara.org/'],
  markets: ['DayTraders', 'https://siam-markets.pages.dev/'],
  nonism: ['Podcast', '/podcast-archive/'],
  world: ['Podcast', '/podcast-archive/'],
  oneapp: ['Podcast', '/podcast-archive/'],
};
const copy = {
  en: {
    empty: 'No reading available', offline: 'Offline', stale: 'Stale', loading: 'Checking…',
    spotify: 'Listen on Spotify', listen: 'Listen', podcast: 'Podcast',
    none: 'No new water-level alert in 24 h', forecast: 'Rising-water forecasts active', worst: 'highest alert in 24 h', recent: 'recent alert', sensor: 'sensor signal, not an official warning', delayed: 'delayed',
  },
  th: {
    empty: 'ไม่มีข้อมูล', offline: 'ออฟไลน์', stale: 'ข้อมูลเก่า', loading: 'กำลังตรวจสอบ…',
    spotify: 'ฟังบน Spotify', listen: 'ฟัง', podcast: 'พอดแคสต์',
    none: 'ไม่มีการแจ้งเตือนระดับน้ำใหม่ใน 24 ชม.', forecast: 'มีการคาดการณ์น้ำขึ้น', worst: 'ระดับสูงสุดใน 24 ชม.', recent: 'การแจ้งเตือนล่าสุด', sensor: 'สัญญาณจากเซ็นเซอร์ ไม่ใช่ประกาศราชการ', delayed: 'ราคาล่าช้า',
  },
  zh: {
    empty: '暂无数据', offline: '离线', stale: '数据过期', loading: '正在检查…',
    spotify: '在 Spotify 收听', listen: '收听', podcast: '播客',
    none: '24 小时内无新水位警报', forecast: '有水位上涨预测', worst: '24 小时内最高警报', recent: '近期警报', sensor: '传感器信号，非官方预警', delayed: '延迟行情',
  },
};
const root = document.getElementById('os-updates');
if (root) setup(root);

function setup(root) {
  const main = root.querySelector('#os-update-rows');
  const more = root.querySelector('#os-episode-rows');
  const items = new Map();
  for (const id of ['air', 'flood', 'markets', 'nonism', 'world', 'oneapp']) {
    const li = document.createElement('li');
    const a = document.createElement('a');
    const source = document.createElement('span');
    const info = document.createElement('span');
    const title = document.createElement('span');
    const meta = document.createElement('small');
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    source.className = 'os-update-source';
    info.className = 'os-update-info';
    info.append(title, meta);
    a.append(source, info);
    li.append(a);
    (id === 'world' || id === 'oneapp' ? more : main).append(li);
    items.set(id, { a, source, title, meta });
  }
  root.querySelector('details').hidden = false;

  let records = new Map(), checked = false, offline = !navigator.onLine;
  let nextCheck = 0, request = null;
  const focus = document.getElementById('hud-focus');
  const grid = focus?.parentElement;
  const primary = document.getElementById('os-primary');
  const visible = () => !document.hidden && document.body.dataset.mode === 'host'
    && document.body.dataset.view === 'plan';
  const render = () => {
    const say = copy[LANG] || copy.en;
    root.querySelector('h2').textContent = t('os_updates');
    root.querySelector('summary').textContent = t('os_other_podcasts');
    const format = new Intl.DateTimeFormat(LANG, {
      timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
    });
    for (const [id, node] of items) {
      const row = records.get(id);
      const data = row?.data;
      const podcast = id === 'nonism' || id === 'world' || id === 'oneapp';
      const spotify = podcast && /^https:\/\/open\.spotify\.com\/episode\/[A-Za-z0-9]+\/?$/.test(data?.spotify)
        ? data.spotify : null;
      const audio = podcast && /^https:\/\/api\.nonarkara\.org\/podcast\/[\w./-]+\.mp3$/.test(data?.audio)
        ? data.audio : null;
      // A flood line is dated by when the alert was raised, not by when the
      // feed last answered: an old alert must look old.
      const time = data?.raisedAt ?? data?.observedAt ?? data?.publishedAt;
      const local = (LANG === 'th' && data?.titleTh) || data?.title;
      node.a.href = spotify || audio || sources[id][1];
      node.source.textContent = !podcast ? sources[id][0] : spotify ? say.spotify : audio ? say.listen : say.podcast;
      node.title.textContent = !data ? (offline ? say.offline : checked ? say.empty : say.loading)
        : id === 'air' ? `PM2.5 ${data.value} µg/m³ · ${local}`
        : id === 'markets' ? data.moves.map(m => `${m.symbol} ${m.changePct > 0 ? '+' : m.changePct < 0 ? '−' : ''}${Math.abs(m.changePct).toFixed(1)}%`).join(' · ')
        : data.none ? say.none : data.forecast ? say.forecast : local;
      // Station names and episode titles arrive in English on every desk.
      node.title.lang = data && local && !(LANG === 'th' && data.titleTh) && id !== 'markets' ? 'en' : '';
      if (!node.title.lang) node.title.removeAttribute('lang');
      node.meta.textContent = data ? [
        data.raisedAt ? (data.partial ? say.recent : say.worst) : '',
        data.show || (id === 'markets' ? `${data.provider}, ${say.delayed}` : id === 'flood' ? say.sensor : data.provider),
        Number.isFinite(time) ? `${format.format(time)} ICT` : '',
        row.state === 'stale' || row.expiresAt <= Date.now() ? say.stale : '',
        offline ? say.offline : '',
      ].filter(Boolean).join(' · ') : '';
    }
  };
  async function update() {
    // Move the existing control, with its listeners and identity intact.
    // Keyboard order follows the same column order as the screen.
    const parent = document.body.dataset.mode === 'host' ? primary : grid;
    if (focus && parent && focus.parentElement !== parent) parent.prepend(focus);
    if (!visible()) { request?.abort(); return; }
    render();
    if (request || Date.now() < nextCheck || !navigator.onLine) return;
    const controller = request = new AbortController();
    const timer = setTimeout(() => controller.abort('timeout'), 5500);
    try {
      const local = ['127.0.0.1', 'localhost'].includes(location.hostname);
      const response = await fetch(local ? '/signals/v1' : 'https://api.nonarkara.org/signals/v1', {
        signal: controller.signal, cache: 'no-store', credentials: 'omit',
      });
      if (!response.ok) throw Error('unavailable');
      const body = await response.json();
      if (body.version !== 1 || !Array.isArray(body.rows)) throw Error('unsupported version');
      records = new Map(body.rows.filter(row => items.has(row?.id)).map(row => [row.id, row]));
      offline = false;
      nextCheck = Date.now() + 5 * 60_000;
    } catch {
      if (!visible()) return;
      offline = !navigator.onLine;
      nextCheck = Date.now() + 60_000;
    } finally {
      clearTimeout(timer);
      request = null;
      checked = true;
      if (visible()) render();
    }
  }
  render();
  new MutationObserver(update).observe(document.body, {
    attributes: true, attributeFilter: ['data-mode', 'data-view', 'data-lang'],
  });
  document.addEventListener('visibilitychange', update);
  window.addEventListener('online', () => { nextCheck = 0; update(); });
  window.addEventListener('offline', () => { offline = true; update(); });
  setInterval(update, 60_000);
  update();
}
