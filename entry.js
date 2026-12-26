// Keep the guest entrance, IOC and classic host path on the existing app.
import { LIGHT_DESK } from './boot.js';
import { t } from './common.js';
import { showModal } from './desk-actions.js';

if (!LIGHT_DESK) {
  const room = import('./app.js');
  // The version checker must compare the actual initialized app stamp,
  // not infer the version from a still-downloading dynamic import.
  window.__nonEntryReady = room.catch(() => {});
  try {
    await room;
  } catch (error) {
    console.error('[NON] room failed to load', error);
    // An interrupted download is not a reason to lose the desk. On a
    // fresh document the browser may retry a previously failed ES module.
    if (document.body.dataset.view === 'room') {
      const target = new URL(location.href);
      target.searchParams.set('host', '');
      target.searchParams.delete('guest');
      target.searchParams.set('view', 'plan');
      target.searchParams.set('desk', 'light');
      const recovery = document.getElementById('plan-full-desk');
      const message = document.getElementById('plan-room-status');
      const enter = document.getElementById('plan-room');
      document.body.dataset.view = 'plan';
      document.body.classList.add('scene-live');
      document.getElementById('plan').setAttribute('aria-hidden', 'false');
      document.getElementById('door')?.classList.add('skip');
      delete document.body.dataset.door;
      recovery.href = target.href;
      recovery.textContent = 'Open NON OS';
      recovery.hidden = false;
      message.hidden = false;
      message.textContent = 'The room could not load. You can retry or open NON OS.';
      enter.addEventListener('click', () => location.reload(), { once: true });
    }
  }
} else {
  const full = document.getElementById('plan-full-desk');
  const enter = document.getElementById('plan-room');
  const status = document.getElementById('plan-room-status');
  document.getElementById('plan').setAttribute('aria-hidden', 'false');
  full.hidden = false;
  // No fleet observation has been fetched on this route. A green dot
  // alongside an empty number would look like a verified all-clear.
  const health = document.getElementById('os-health');
  health.dataset.state = 'unknown';
  const healthLabel = health.querySelector('.os-health-lbl');
  healthLabel.dataset.i18n = 'desk_fleet';
  healthLabel.textContent = t('desk_fleet');
  const online = document.getElementById('os-conn-t');
  const paintConnection = () => {
    online.dataset.i18n = navigator.onLine ? 'os_online' : 'os_offline';
    online.textContent = t(online.dataset.i18n);
  };
  window.addEventListener('offline', paintConnection);
  window.addEventListener('online', paintConnection);
  paintConnection();

  const roomURL = new URL(location.href);
  roomURL.searchParams.set('view', 'room');
  roomURL.searchParams.delete('desk');
  full.href = '?host&view=plan';
  const showFullDesk = (id) => {
    // The tool that was asked for opens by itself when the full desk arrives.
    const href = `?host&amp;view=plan${/^[a-z-]+$/.test(id) ? `&amp;open=${id}` : ''}`;
    // Both strings come from the local translation catalogue.
    showModal('NON OS', t('desk_full'), `<p class="modal-body-p">${t('desk_extra')}</p>
      <div class="modal-visit-row"><a class="modal-visit" href="${href}">${t('desk_full')}</a></div>`);
  };
  // Tell the user what to do for legacy tools; don't silently start WebGL
  // from an unrelated click or leave a tool looking as if it is broken.
  const extras = '#plan-brand-blk,#os-conn,#os-health,#hud-music,#hud-frame,#os-steps,#os-brain,'
    + '#os-brief,#os-fleet-jump,#brief-play,#os-signals-toggle,[data-intent-open]';
  document.getElementById('plan').addEventListener('click', (e) => {
    const tool = e.target.closest(extras);
    if (tool) showFullDesk(tool.id);
  });
  document.addEventListener('desk:open', () => showFullDesk(''));

  enter.addEventListener('click', async () => {
    if (enter.disabled) return;
    enter.disabled = true;
    if (!navigator.onLine) {
      const savedRoom = await globalThis.caches?.match('/__non_room_ready').catch(() => null);
      if (!savedRoom) {
        status.textContent = t('desk_room_offline');
        status.hidden = false;
        enter.disabled = false;
        return;
      }
    }
    // A fresh room document lets Back return to this exact lightweight
    // desk and gives a failed module fetch a clean retry on reload.
    location.assign(roomURL.href);
  });
  // A Back/Forward cache restore must not retain the pending click lock.
  window.addEventListener('pageshow', () => { enter.disabled = false; });
  fetch('/version.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(data => {
    if (data?.version) document.getElementById('plan-version-stamp').textContent = `v${data.version}`;
  }).catch(() => {});
}
