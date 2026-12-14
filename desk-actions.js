// Shared document actions: no room or asset loader.
import { t } from './common.js';

const escapeText = value => String(value).replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function buildQR(data, level = 'M') {
  const qr = window.qrcode(0, level);
  qr.addData(data);
  qr.make();
  return qr.createDataURL(8, 0);
}

export const modal = document.getElementById('modal');
const modalCard = document.getElementById('modal-card');
const modalEyebrow = document.getElementById('modal-eyebrow');
const modalTitle = document.getElementById('modal-title');
const modalBody = document.getElementById('modal-body');

export function showModal(eyebrow, title, bodyHTML, klass = '') {
  modalEyebrow.textContent = eyebrow;
  modalTitle.textContent = title;
  modalBody.innerHTML = bodyHTML;
  modalCard.className = 'modal-card' + (klass ? ' ' + klass : '');
  modal.classList.add('in');
}
export function closeModal() { modal.classList.remove('in'); }
document.getElementById('modal-close').addEventListener('click', closeModal);
modal.addEventListener('click', (e) => { if (e.target.dataset.close === '1') closeModal(); });
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

// Strict allow-list: only IDENTITY surfaces (profiles + author
// channels), NOT project repos or partner work. Notably:
//   github.com/Nonarkara/<project>   → project, not personal → no crimson
//   github.com/agentic-ai-research   → Peter Thien's, not Dr Non → no crimson
export function isPersonalUrl(url) {
  if (!url) return false;
  return (
    /linkedin\.com\/in\/drnon/i.test(url)                  ||
    /researchgate\.net\/profile\/Non-/i.test(url)          ||
    /arkaraprasertkul\.socialpsychology\.org/i.test(url)   ||
    /youtube\.com\/@nonarkara/i.test(url)                  ||
    /substack\.com\/@nonarkara/i.test(url)                 ||
    /nonsmartcity\.medium/i.test(url)                      ||
    /\/cv\.pdf$/i.test(url)                                ||
    /harvard-yenching\.org\/person\/non/i.test(url)        ||
    /scholar\.google\.com\/citations\?user=cKPauPQAAAAJ/i.test(url)
  );
}

export function openUrlModal(eyebrow, title, url, opts = {}) {
  let target;
  try { target = new URL(url, location.href); } catch { return; }
  if (!['http:', 'https:'].includes(target.protocol)) return;
  url = target.href;
  const safeUrl = escapeText(url);
  const passwordRow = opts.password
    ? `<div class="modal-pwd">🔒 ${t('password')}: ${escapeText(opts.password)}</div>`
    : '';
  const html = `
    <div class="modal-qr"><img src="${buildQR(url, 'M')}" alt="QR for ${escapeText(title)}"></div>
    <div class="modal-cap">scan or tap visit</div>
    <div class="modal-visit-row">
      <a class="modal-visit" href="${safeUrl}" target="_blank" rel="noopener noreferrer">VISIT&nbsp;&nbsp;→</a>
    </div>
    ${passwordRow}
    <div class="modal-domain"><a href="${safeUrl}" target="_blank" rel="noopener noreferrer">${safeUrl.replace(/^https?:\/\//, '')}</a></div>
  `;
  const klass = isPersonalUrl(url) ? 'personal' : '';
  showModal(eyebrow, title, html, klass);
}

const NOTE_STORAGE_KEY = 'nonarkara.notes';
export function loadNotes() {
  try {
    const entries = JSON.parse(localStorage.getItem(NOTE_STORAGE_KEY) || '[]');
    return Array.isArray(entries) ? entries.filter(n => Number.isSafeInteger(n?.ts) && typeof n.text === 'string') : [];
  }
  catch (_) { return []; }
}
function saveNotes(arr) {
  try { localStorage.setItem(NOTE_STORAGE_KEY, JSON.stringify(arr)); return true; } catch (_) { return false; }
}
function renderNoteList() {
  const el = document.getElementById('note-list');
  if (!el) return;
  const notes = loadNotes();
  const badge = document.getElementById('os-r-note');
  if (badge) badge.textContent = notes.length ? `${notes.length} SAVED` : 'EMPTY';
  if (!notes.length) {
    el.innerHTML = '<div class="note-row empty">no notes yet — capture one above</div>';
    return;
  }
  el.innerHTML = notes.slice().reverse().map(n => `
    <div class="note-row" data-ts="${n.ts}">
      <span class="ts">${new Date(n.ts).toLocaleString('en-GB', { timeZone: 'Asia/Bangkok', hour12: false, day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })} · BKK</span>
      <span class="body">${(n.text || '').replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]))}</span>
    </div>
  `).join('');
}
export function openNoteModal() {
  const m = document.getElementById('note-modal');
  if (!m) return;
  renderNoteList();
  m.classList.add('in');
  m.setAttribute('aria-hidden', 'false');
  const ta = document.getElementById('note-input');
  if (ta) setTimeout(() => ta.focus(), 50);
}
function closeNoteModal() {
  const m = document.getElementById('note-modal');
  if (!m) return;
  m.classList.remove('in');
  m.setAttribute('aria-hidden', 'true');
}
document.getElementById('note-close')?.addEventListener('click', closeNoteModal);
document.getElementById('note-modal')?.addEventListener('click', (e) => {
  if (e.target.dataset.closeNote === '1') closeNoteModal();
});
document.getElementById('note-save')?.addEventListener('click', async () => {
  const ta = document.getElementById('note-input');
  const text = (ta?.value || '').trim();
  if (!text) return;

  // Save locally immediately (offline-first)
  const note = { ts: Date.now(), text };
  const notes = loadNotes();
  notes.push(note);
  if (!saveNotes(notes)) {
    const warning = document.getElementById('note-meta');
    if (warning) warning.textContent = 'Could not save on this device. Your text is still here.';
    return;
  }
  ta.value = '';
  renderNoteList();

  // Show "saving…" then result
  const meta = document.getElementById('note-meta');
  if (meta) meta.textContent = 'saving to second brain…';

  // Send the local note to the private second-brain queue. The local copy
  // above remains the source of truth if the network or rate limit declines.
  try {
    const r = await fetch('https://api.nonarkara.org/capture', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, source: 'note', ts: new Date(note.ts).toISOString() }),
    });
    const d = await r.json();
    if (meta) {
      meta.textContent = d.ok
        ? '✓ saved to second brain'
        : '✓ saved locally — not sent';
      setTimeout(() => { meta.textContent = d.ok ? 'stored on this device + second brain' : 'stored on this device'; }, 3000);
    }
  } catch (_) {
    if (meta) {
      meta.textContent = '✓ saved locally — not sent';
      setTimeout(() => { meta.textContent = 'stored on this device'; }, 3000);
    }
  }
});
document.getElementById('note-clear')?.addEventListener('click', () => {
  const ta = document.getElementById('note-input');
  if (ta) ta.value = '';
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && document.getElementById('note-modal')?.classList.contains('in')) {
    closeNoteModal();
  }
});

document.getElementById('hud-note')?.addEventListener('click', openNoteModal);
