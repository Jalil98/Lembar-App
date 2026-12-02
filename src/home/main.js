import './home.css';
import { store, uid, todayISO, addDays, wordCount } from './store.js';
import * as V from './views.js';
import { icon } from '../shared/icons.js';
import { fx } from '../shared/fx.js';
import { initCarousels } from '../shared/carousel.js';
import { applyTheme, watchSystemTheme } from '../shared/theme.js';
import { media } from './media.js';
import { processPhoto } from './wallpaper.js';
import { requireAuth, signOut, onAuthChange, PAGES } from '../auth/session.js';
import { sync } from '../db/sync.js';
import * as repo from '../db/repo.js';
import { sendInvites } from '../db/invites.js';
import { reminders, NOTIFY_DEFAULTS } from './reminders.js';
import { parseQuick } from './nlp.js';
import { freeSlots, autoPlan } from './planner.js';
import { prayerBlocks, prayerClash } from './prayer.js';
import { markWritten, buildDayStory } from './journal.js';
import { toggleDone, setDone, shift } from './recur.js';
import { setTaskDone } from './tasks.js';
import { buildWeekReview, mondayOf } from './review.js';
import { gcal } from './gcal.js';

const $ = (s, r = document) => r.querySelector(s);
const ROUTES = ['beranda', 'jadwal', 'catatan', 'cerita', 'scan', 'multitask', 'pengaturan'];
const S = () => store.state;

const ui = {
  selectedDate: todayISO(),
  search: { note: '', story: '' },
  mtLayout: matchMedia('(max-width: 900px)').matches ? 2 : 3,
  panels: ['agenda', 'story', 'note'],
  scan: { image: null, mediaType: null, status: 'idle', result: null, demo: false },
  pomo: { total: 1500, remaining: 1500, running: false, timer: null },
  overlay: null,
  wall: { bg: null, fg: null, status: 'idle', note: '' },
  auth: null, // { mode: 'cloud', user } | { mode: 'guest' }
  syncStatus: 'offline',
  notifyStatus: null,
  pushConfigured: false,
  plan: null, // usulan Isi Waktu Kosong { date, items, skipped }
  gcal: { configured: false, busy: false, needAuth: false, error: '' },
  focus: null, // { eventId, date, title, total, remaining, running, timer }
};
const isCloud = () => ui.auth && ui.auth.mode === 'cloud';

const route = () => { const h = location.hash.replace(/^#\/?/, ''); return ROUTES.includes(h) ? h : 'beranda'; };

/* Tampilan: tema & Liquid Glass */
function applySettings() {
  const st = S().settings;
  const root = document.documentElement;
  applyTheme(st);
  // Foto latar di semua halaman
  const usePhoto = !!(ui.wall.bg && st.wall.all);
  root.classList.toggle('has-photo', usePhoto);
  const bgImg = $('.bg-photo');
  if (bgImg) { if (usePhoto) { if (bgImg.getAttribute('src') !== ui.wall.bg) bgImg.src = ui.wall.bg; } else bgImg.removeAttribute('src'); }
  const meta = $('meta[name="theme-color"]');
  if (meta) meta.content = getComputedStyle(root).getPropertyValue('--bg').trim() || '#EFE6DC';
}
watchSystemTheme(() => S().settings.theme === 'auto' && applySettings());

/* Render */
function renderChrome() {
  const r = route();
  $('#sidebar').innerHTML = V.sidebar(r, S(), ui);
  $('#topbar').innerHTML = V.topbar(r);
  $('#tabbar').innerHTML = V.tabbar(r);
}

let navigating = false;
async function navigate(first = false) {
  if (navigating) return;
  navigating = true;
  const r = route();
  const main = $('#main');
  if (!first) await fx.pageOut(main);
  renderChrome();
  fx.killScroll();
  main.innerHTML = V.page(r, S(), ui);
  document.title = `${V.TITLES[r]} · Lembar`;
  fx.toTop();
  fx.pageIn(main);
  fx.setupScroll(main, { reveal: true });
  initCarousels(main);
  if (!first) main.focus({ preventScroll: true });
  navigating = false;
}

// Render ulang halaman aktif tanpa animasi masuk (setelah data berubah)
function refresh() {
  const main = $('#main');
  const y = window.scrollY;
  const act = document.activeElement;
  const focusId = act && act.id;
  const sel = act && 'selectionStart' in act ? [act.selectionStart, act.selectionEnd] : null;
  const carPos = [...main.querySelectorAll('[data-car-track]')].map((t) => t.scrollLeft);
  fx.killScroll();
  main.innerHTML = V.page(route(), S(), ui);
  renderChrome();
  fx.setupScroll(main, { reveal: false });
  main.querySelectorAll('[data-car-track]').forEach((t, i) => { if (carPos[i]) t.scrollLeft = carPos[i]; });
  initCarousels(main);
  if (fx.lenis) fx.lenis.scrollTo(y, { immediate: true }); else window.scrollTo(0, y);
  if (focusId) {
    const el = document.getElementById(focusId);
    if (el) { el.focus({ preventScroll: true }); if (sel && el.setSelectionRange && el.type !== 'range') try { el.setSelectionRange(sel[0], sel[1]); } catch (e) { /* tipe input tanpa seleksi */ } }
  }
}

/* Toast */
function toast(msg) {
  const el = document.createElement('div');
  el.className = 'toast glass';
  el.textContent = msg;
  $('#toast-root').appendChild(el);
  fx.toastIn(el);
  setTimeout(async () => { await fx.toastOut(el); el.remove(); }, 2400);
}

/* Overlay (sheet/modal) */
function openOverlay(html, opts = {}) {
  closeOverlay(true);
  const root = $('#overlay-root');
  root.innerHTML = `<div class="backdrop" data-action="close-overlay"></div>${html}`;
  const backdrop = root.querySelector('.backdrop');
  const sheet = root.querySelector('.sheet');
  ui.overlay = { ...opts, lastFocus: document.activeElement };
  fx.stopScroll();
  fx.sheetIn(backdrop, sheet);
  const f = sheet.querySelector(opts.focus || 'input, textarea, button');
  setTimeout(() => f && f.focus({ preventScroll: true }), 60);
}

async function closeOverlay(instant = false) {
  const root = $('#overlay-root');
  if (!root.firstChild) return;
  const info = ui.overlay;
  ui.overlay = null;
  if (!instant) await fx.sheetOut(root.querySelector('.backdrop'), root.querySelector('.sheet'));
  root.innerHTML = '';
  fx.startScroll();
  if (info && info.kind) {
    // buang tulisan kosong
    const list = info.kind === 'story' ? S().stories : S().notes;
    const it = list.find((x) => x.id === info.id);
    if (it && !it.title.trim() && !it.body.trim()) list.splice(list.indexOf(it), 1);
    store.save(true);
    refresh();
  }
  if (info && info.lastFocus && document.contains(info.lastFocus)) info.lastFocus.focus({ preventScroll: true });
}

function openEditor(kind, id) {
  const list = kind === 'story' ? S().stories : S().notes;
  let item = list.find((x) => x.id === id);
  if (!item) {
    item = { id: uid(), title: '', body: '', updated: Date.now() };
    list.unshift(item);
  }
  openOverlay(V.editorSheet(kind, item), { kind, id: item.id, focus: item.title ? '.ed-body' : '.ed-title' });
}

/* Aksi */
const actions = {
  'sign-out': async (el) => {
    if (!armed(el, isCloud() ? 'Klik lagi untuk keluar' : 'Klik lagi')) return;
    if (isCloud()) {
      try { await sync.push(); } catch (e) { /* tetap keluar */ }
      sync.stop();
      store.clearLocal();
      await media.del('wall-bg'); await media.del('wall-fg');
    }
    await signOut();
    location.replace(PAGES.login);
  },
  'wall-opt': (el) => { S().settings.wall[el.dataset.key] = el.dataset.value; store.save(); refresh(); },
  'wall-remove': async (el) => {
    if (!armed(el, 'Klik lagi untuk hapus')) return;
    await media.del('wall-bg'); await media.del('wall-fg');
    if (isCloud()) repo.deleteWallpaper(ui.auth.user.id).catch(() => {});
    revokeWall();
    const w = S().settings.wall;
    Object.assign(w, { has: false, hasFg: false, accent: null });
    if (S().settings.accent === 'photo') S().settings.accent = 'dusty';
    store.save(); applySettings(); refresh(); toast('Foto latar dihapus');
  },
  'open-create': () => openOverlay(V.menuSheet('create')),
  'open-more': () => openOverlay(V.menuSheet('more')),
  'close-overlay': () => closeOverlay(),
  'close-overlay-nav': () => closeOverlay(true),
  'new-note': () => openEditor('note'),
  'new-story': () => openEditor('story'),
  'open-note': (el) => openEditor('note', el.dataset.id),
  'open-story': (el) => openEditor('story', el.dataset.id),
  'open-quick': () => openQuick(),
  'quick-example': (el) => { const i = document.getElementById('quick-sheet-input'); if (i) { i.value = el.dataset.text; i.dispatchEvent(new Event('input', { bubbles: true })); i.focus(); } },
  'day-story': () => {
    const d = todayISO();
    const { title, body } = buildDayStory(S(), d);
    let it = S().stories.find((x) => x.title === title);
    if (!it) { it = { id: uid(), title, body, updated: Date.now() }; S().stories.unshift(it); store.save(); }
    openEditor('story', it.id);
  },
  'plan-make': () => {
    const d = ui.selectedDate;
    const st = S().settings;
    const pr = st.prayer || {};
    const slots = freeSlots(S().events, d, { workStart: st.workHours.start, workEnd: st.workHours.end, blocks: pr.enabled ? prayerBlocks(d, pr.city) : [] });
    const open = S().tasks.filter((t) => !t.done && !S().events.some((e) => e.taskId === t.id && !e.done && e.date >= todayISO()));
    const items = autoPlan(open, slots);
    ui.plan = { date: d, items, skipped: open.length - items.length };
    refresh();
  },
  'plan-cancel': () => { ui.plan = null; refresh(); },
  'plan-apply': () => {
    const p = ui.plan; if (!p) return;
    const rem = (S().settings.notify || NOTIFY_DEFAULTS).defaults || [10];
    p.items.forEach((it) => S().events.push({ id: uid(), title: `Fokus: ${it.title}`, date: p.date, start: it.start, end: it.end, cat: 'kerja', done: false, attendees: [], reminders: [...rem], taskId: it.taskId }));
    const n = p.items.length;
    ui.plan = null; store.save(); refresh(); scheduleGcal();
    toast(`${n} blok fokus masuk ke jadwal. Tekan tombol putar di agenda untuk mulai timer fokus.`);
  },
  'new-event': () => openEventSheet(null),
  'edit-event': (el) => openEventSheet(S().events.find((x) => x.id === el.dataset.id), el.dataset.date),
  'att-add': () => addAttendeesFromInput(),
  'notify-on': async (el) => {
    el.disabled = true;
    try {
      const r = await reminders.enable();
      S().settings.notify = { ...NOTIFY_DEFAULTS, ...S().settings.notify, enabled: true };
      store.save(true);
      toast(r.push ? 'Notifikasi aktif, termasuk saat Lembar tertutup'
        : r.pushError ? 'Pop-up aktif saat Lembar terbuka. Push saat tertutup belum bisa didaftarkan, coba lagi nanti.'
          : 'Notifikasi aktif saat Lembar terbuka');
      setTimeout(() => reminders.test(), 900);
    } catch (e) { toast(e.message); }
    ui.notifyStatus = reminders.status();
    refresh();
  },
  'notify-off': async () => {
    await reminders.disable();
    S().settings.notify = { ...NOTIFY_DEFAULTS, ...S().settings.notify, enabled: false };
    store.save(true);
    ui.notifyStatus = reminders.status();
    refresh();
    toast('Notifikasi dimatikan di perangkat ini');
  },
  'notify-test': () => reminders.test(),
  'rc-done': (el) => reminderAction('done', el.dataset.id, el),
  'rc-snooze': (el) => reminderAction('snooze', el.dataset.id, el),
  'rc-open': (el) => reminderAction('open', el.dataset.id, el),
  'rc-close': (el) => dismissCard(el.closest('.rem-card')),
  'att-remove': (el) => {
    const o = ui.overlay;
    if (!o || !o.eventForm) return;
    o.attendees = o.attendees.filter((a) => a.email !== el.dataset.email);
    renderAttendees();
  },
  'delete-item': async (el) => {
    const list = el.dataset.kind === 'story' ? S().stories : S().notes;
    const i = list.findIndex((x) => x.id === el.dataset.id);
    if (i > -1 && armed(el, 'Hapus?')) {
      list.splice(i, 1);
      store.save(true);
      await closeOverlay();
      toast('Tulisan dihapus');
    }
  },
  'toggle-event': (el) => {
    const e = S().events.find((x) => x.id === el.dataset.id);
    if (!e) return;
    const on = toggleDone(e, el.dataset.date || e.date);
    // blok fokus nyambung ke tugasnya
    const t = e.taskId && S().tasks.find((x) => x.id === e.taskId);
    if (t) { setTaskDone(t, on); if (on) toast(`Tugas "${t.text}" ikut selesai`); }
    if (on && ui.focus && ui.focus.eventId === e.id) stopFocus();
    store.save(); refresh();
  },
  'delete-occ': async (el) => {
    const ev = S().events.find((x) => x.id === el.dataset.id);
    if (!ev) return;
    ev.exDates = [...new Set([...(ev.exDates || []), el.dataset.date])].sort();
    store.save();
    if (ui.overlay) await closeOverlay();
    refresh(); scheduleGcal();
    toast('Dihapus untuk tanggal ini saja');
  },
  'delete-event': async (el) => {
    const ev = S().events.find((x) => x.id === el.dataset.id);
    if (!ev) return;
    // di agenda berulang, tombol hapus di baris cuma buang tanggal itu
    if (ev.repeat && ev.repeat.freq && el.dataset.date && !ui.overlay) {
      if (!armed(el, 'Hapus tanggal ini?')) return;
      ev.exDates = [...new Set([...(ev.exDates || []), el.dataset.date])].sort();
      store.save(); refresh(); scheduleGcal();
      toast('Dihapus untuk tanggal ini. Untuk menghapus semua, buka agendanya.');
      return;
    }
    if (ev.source === 'google') {
      if (!armed(el, 'Hapus juga di Google?')) return;
      try { await gcal.deleteExternal(ev); } catch (e) { toast(`Gagal menghapus di Google: ${e.message}`); return; }
      S().events = S().events.filter((x) => x.id !== ev.id);
      store.save();
      if (ui.overlay && ui.overlay.eventForm) await closeOverlay();
      refresh(); toast('Dihapus dari Google Calendar');
      return;
    }
    const invited = isCloud() && ev.invitedAt && (ev.attendees || []).length;
    if (!armed(el, invited ? 'Hapus & kabari peserta?' : 'Hapus?')) return;
    if (invited) {
      try { const r = await sendInvites(ev.id, 'cancel'); toast(`Pembatalan dikirim ke ${r.sent} peserta`); } catch (e) { toast(`Pembatalan gagal dikirim: ${e.message}`); }
    }
    if (ev.gcalId) { gcal.queueDelete(ev.gcalId); scheduleGcal(); }
    S().events = S().events.filter((x) => x.id !== ev.id);
    store.save();
    if (ui.overlay && ui.overlay.eventForm) await closeOverlay();
    refresh();
    if (!invited) toast('Jadwal dihapus');
  },
  'toggle-task': (el) => {
    const t = S().tasks.find((x) => x.id === el.dataset.id);
    if (!t) return;
    setTaskDone(t, !t.done);
    S().events.filter((e) => e.taskId === t.id && e.date >= todayISO()).forEach((e) => setDone(e, e.date, t.done));
    store.save(); refresh();
  },
  'delete-task': async (el) => {
    if (ui.overlay && ui.overlay.taskForm && !armed(el, 'Klik lagi untuk hapus')) return;
    S().tasks = S().tasks.filter((x) => x.id !== el.dataset.id);
    store.save();
    if (ui.overlay && ui.overlay.taskForm) await closeOverlay();
    refresh();
  },
  'edit-task': (el) => openTaskSheet(el.dataset.id),
  'sub-add': () => addSubFromInput(),
  'sub-toggle': (el) => { const x = ui.overlay.subs[Number(el.dataset.index)]; if (x) { x.done = !x.done; renderSubs(); } },
  'sub-remove': (el) => { ui.overlay.subs.splice(Number(el.dataset.index), 1); renderSubs(); },
  'open-result': async (el) => {
    const { kind, id } = el.dataset;
    await closeOverlay(true);
    if (kind === 'event') {
      const ev = S().events.find((x) => x.id === id);
      if (!ev) return;
      ui.selectedDate = el.dataset.date || ev.date;
      if (route() !== 'jadwal') location.hash = '#jadwal'; else refresh();
      setTimeout(() => openEventSheet(ev), route() === 'jadwal' ? 50 : 700);
    } else if (kind === 'task') openTaskSheet(id);
    else openEditor(kind, id);
  },
  voice: (el) => startVoice(el),
  'week-review': () => { ui.review = buildWeekReview(S()); openOverlay(V.reviewSheet(ui.review)); },
  'review-save': async () => {
    const r = ui.review || buildWeekReview(S());
    let it = S().stories.find((x) => x.title === r.title);
    if (!it) { it = { id: uid(), title: r.title, body: r.body, updated: Date.now() }; S().stories.unshift(it); }
    S().settings.review = { ...S().settings.review, seen: mondayOf(todayISO()) };
    store.save();
    await closeOverlay(true);
    openEditor('story', it.id);
  },
  'review-dismiss': () => { S().settings.review = { ...S().settings.review, seen: mondayOf(todayISO()) }; store.save(); refresh(); },
  'scan-task': (el) => {
    const it = ui.scan.result.items[Number(el.dataset.index)];
    if (!it || it.added) return;
    addTaskFromText(it.text, it.priority ? 'tinggi' : null);
    it.added = true; store.save(); refresh(); toast('Masuk ke daftar tugas');
  },
  'scan-tasks-all': () => {
    const items = (ui.scan.result.items || []).filter((x) => !x.added);
    items.forEach((it) => { addTaskFromText(it.text, it.priority ? 'tinggi' : null); it.added = true; });
    store.save(); refresh(); toast(`${items.length} tugas ditambahkan`);
  },
  'focus-start': (el) => startFocus(el.dataset.id, el.dataset.date),
  'focus-toggle': () => toggleFocus(),
  'focus-stop': () => stopFocus(),
  'focus-done': () => {
    const f = ui.focus; if (!f) return;
    const ev = S().events.find((x) => x.id === f.eventId);
    stopFocus();
    if (ev) {
      setDone(ev, f.date, true);
      const t = ev.taskId && S().tasks.find((x) => x.id === ev.taskId);
      if (t) setTaskDone(t, true);
      store.save(); refresh(); toast('Fokus selesai, agenda ditandai beres');
    }
  },
  'gcal-connect': async () => {
    try { const r = await gcal.connect(); toast(r ? `Google Calendar tersambung. ${r.pulled} agenda diambil, ${r.pushed} dikirim.` : 'Google Calendar tersambung'); } catch (e) { toast(e.message); }
    refresh();
  },
  'gcal-sync': async () => {
    try {
      const r = await gcal.sync({ interactive: true });
      if (r) toast(`Sinkron selesai: ${r.pulled} agenda dari Google, ${r.pushed} dikirim${r.removed ? `, ${r.removed} dihapus` : ''}`);
    } catch (e) { toast(e.message); }
  },
  'gcal-disconnect': async (el) => {
    if (!armed(el, 'Klik lagi untuk memutus')) return;
    await gcal.disconnect(); toast('Google Calendar diputus. Agenda Lembar tetap ada.');
  },
  'select-date': (el) => { ui.selectedDate = el.dataset.date; refresh(); },
  'week-prev': () => { ui.selectedDate = addDays(ui.selectedDate, -7); refresh(); },
  'week-next': () => { ui.selectedDate = addDays(ui.selectedDate, 7); refresh(); },
  'go-today': () => { ui.selectedDate = todayISO(); refresh(); },
  'mt-layout': (el) => { ui.mtLayout = Number(el.dataset.value); refresh(); },
  'set-theme': (el) => { S().settings.theme = el.dataset.value; store.save(); applySettings(); refresh(); },
  'set-accent': (el) => { S().settings.accent = el.dataset.value; store.save(); applySettings(); refresh(); },
  'set-glass': (el) => {
    const st = S().settings;
    st.glassMode = el.dataset.value;
    st.glassLevel = st.glassMode === 'clear' ? 18 : 68;
    store.save(); applySettings(); refresh();
  },
  'copy-data': async () => {
    try { await navigator.clipboard.writeText(JSON.stringify(S(), null, 2)); toast('Data disalin ke clipboard'); } catch (e) { toast('Gagal menyalin'); }
  },
  export: () => {
    const blob = new Blob([JSON.stringify(S(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `lembar-backup-${todayISO()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  reset: () => {
    if (!armed(el, 'Klik lagi untuk reset')) return;
    store.reset(); media.del('wall-bg'); media.del('wall-fg'); revokeWall(); applySettings(); fx.setSmooth(S().settings.smooth); navigate(); toast('Data direset');
  },
  'pomo-toggle': () => {
    const p = ui.pomo;
    if (p.running) { clearInterval(p.timer); p.running = false; } else {
      p.running = true;
      p.timer = setInterval(() => {
        p.remaining = Math.max(0, p.remaining - 1);
        const mm = String(Math.floor(p.remaining / 60)).padStart(2, '0');
        const ss = String(p.remaining % 60).padStart(2, '0');
        document.querySelectorAll('[data-pomo-time]').forEach((n) => { n.textContent = `${mm}:${ss}`; });
        document.querySelectorAll('.pomo-ring').forEach((n) => n.style.setProperty('--p', 1 - p.remaining / p.total));
        if (p.remaining === 0) { clearInterval(p.timer); p.running = false; toast('Sesi fokus selesai. Waktunya istirahat.'); refresh(); }
      }, 1000);
    }
    refresh();
  },
  'pomo-reset': () => { const p = ui.pomo; clearInterval(p.timer); p.running = false; p.remaining = p.total; refresh(); },
  'scan-reset': () => { ui.scan = { image: null, mediaType: null, status: 'idle', result: null, demo: false }; refresh(); },
  'scan-run': () => runScan(),
  'scan-add-event': (el) => {
    const e = ui.scan.result.events[Number(el.dataset.index)];
    if (!e || e.added) return;
    S().events.push({ id: uid(), title: e.title, date: e.date || todayISO(), start: e.start || '09:00', end: e.end || addHour(e.start || '09:00'), cat: 'kerja', done: false });
    e.added = true; store.save(); refresh(); toast('Ditambahkan ke jadwal');
  },
  'scan-save': () => {
    const r = ui.scan.result;
    const body = scanText(r);
    S().notes.unshift({ id: uid(), title: r.title || 'Hasil scan', body, updated: Date.now(), fromScan: true });
    store.save(true); toast('Tersimpan di Catatan');
    location.hash = '#catatan';
  },
  'scan-copy': async () => {
    try { await navigator.clipboard.writeText(scanText(ui.scan.result)); toast('Teks disalin'); } catch (e) { toast('Gagal menyalin'); }
  },
};

// klik pertama minta konfirmasi, klik kedua baru jalan
function armed(el, label) {
  if (el.dataset.armed === '1') return true;
  el.dataset.armed = '1';
  const old = el.innerHTML;
  el.classList.add('armed');
  el.innerHTML = `<span class="armed-label">${label}</span>`;
  setTimeout(() => { if (document.contains(el)) { el.dataset.armed = ''; el.classList.remove('armed'); el.innerHTML = old; } }, 3000);
  return false;
}

const addHour = (hm) => { const [h, m] = hm.split(':').map(Number); return `${String(Math.min(23, h + 1)).padStart(2, '0')}:${String(m).padStart(2, '0')}`; };
const scanText = (r) => r.cleanText || [r.summary, ...(r.items || []).map((i) => `- ${i.text}`)].filter(Boolean).join('\n');

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const fn = actions[el.dataset.action];
  if (!fn) return;
  if (el.tagName !== 'A') e.preventDefault();
  fn(el, e);
});

document.addEventListener('submit', (e) => {
  const form = e.target;
  e.preventDefault();
  const fd = new FormData(form);
  if (form.dataset.form === 'task') {
    const text = String(fd.get('text') || '').trim();
    if (!text) return;
    addTaskFromText(text);
    store.save(); refresh();
    const again = document.getElementById(form.querySelector('input').id);
    if (again) again.focus();
  }
  if (form.dataset.form === 'event') saveEvent(form);
  if (form.dataset.form === 'quick') saveQuick(form);
  if (form.dataset.form === 'task-edit') saveTask(form);
});

document.addEventListener('input', (e) => {
  const el = e.target;
  // Editor sheet
  if (el.dataset.edit && ui.overlay && ui.overlay.kind) {
    const list = ui.overlay.kind === 'story' ? S().stories : S().notes;
    const it = list.find((x) => x.id === ui.overlay.id);
    if (it) {
      it[el.dataset.edit] = el.value; it.updated = Date.now(); markWritten(S()); store.save();
      const wc = $('[data-editor-wc]'); if (wc) wc.textContent = `${wordCount(it.body)} kata · tersimpan`;
    }
  }
  // Editor di panel multitasking
  if (el.dataset.bind) {
    const [kind, id, field] = el.dataset.bind.split(':');
    const it = (kind === 'story' ? S().stories : S().notes).find((x) => x.id === id);
    if (it) {
      it[field] = el.value; it.updated = Date.now(); markWritten(S()); store.save();
      document.querySelectorAll(`[data-wc="${id}"]`).forEach((n) => { n.textContent = `${wordCount(it.body)} kata · tersimpan otomatis`; });
    }
  }
  // Tulis cepat: pratinjau langsung
  if (el.matches('[data-quick]')) {
    const box = el.closest('form').nextElementSibling;
    const r = el.value.trim() ? parseQuick(el.value) : null;
    if (box && box.matches('[data-quick-preview]')) { box.innerHTML = V.quickPreview(r); box.classList.toggle('show', !!r); }
    const res = document.querySelector('[data-quick-results]');
    if (res && el.id === 'quick-sheet-input') {
      res.innerHTML = V.searchResults(S(), el.value);
      const ex = document.querySelector('[data-quick-examples]'); if (ex) ex.hidden = el.value.trim().length >= 2;
    }
  }
  if (el.dataset.subEdit !== undefined && ui.overlay && ui.overlay.subs) { const x = ui.overlay.subs[Number(el.dataset.subEdit)]; if (x) x.text = el.value; }
  // Peringatan bentrok dengan waktu salat
  if (el.closest && el.closest('.event-sheet') && ['date', 'start', 'end'].includes(el.name)) checkClash();
  // Pencarian
  if (el.dataset.search) {
    const kind = el.dataset.search;
    ui.search[kind] = el.value;
    const tmp = document.createElement('div');
    tmp.innerHTML = V.page(route(), S(), ui);
    const fresh = tmp.querySelector(`#list-${kind}`);
    const cur = document.getElementById(`list-${kind}`);
    if (fresh && cur) cur.innerHTML = fresh.innerHTML;
  }
  // Pengaturan
  if (el.dataset.setting === 'glassLevel') {
    S().settings.glassLevel = Number(el.value);
    S().settings.glassMode = Number(el.value) < 45 ? 'clear' : 'tinted';
    const out = $('#glass-out'); if (out) out.textContent = `${el.value}%`;
    document.querySelectorAll('[data-action="set-glass"]').forEach((b) => {
      const on = b.dataset.value === S().settings.glassMode;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
    });
    applySettings(); store.save();
  }
  if (el.dataset.wallSet && el.type === 'range') {
    const key = el.dataset.wallSet;
    const v = Number(el.value);
    S().settings.wall[key] = v;
    const out = document.querySelector(`[data-out="${key}"]`);
    if (out) out.textContent = `${v}%`;
    document.querySelectorAll('[data-wall]').forEach((h) => {
      if (key === 'zoom') h.style.setProperty('--zoom', v / 100);
      else if (key === 'dim') h.style.setProperty('--dim', v / 100);
      else h.style.setProperty(`--${key}`, `${v}%`);
    });
    store.save();
  }
  if (el.dataset.notify === 'morningTime') { S().settings.notify.morningTime = el.value || '07:00'; store.save(); }
  if (el.dataset.setting === 'name') { S().settings.name = el.value; store.save(); renderChrome(); }
});

document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.panel !== undefined) { ui.panels[Number(el.dataset.panel)] = el.value; refresh(); }
  if (el.name === 'notify') el.dataset.touched = '1';
  if (el.dataset.notify && el.type === 'checkbox') { S().settings.notify[el.dataset.notify] = el.checked; store.save(); }
  if (el.matches('[data-notify-default]')) {
    S().settings.notify.defaults = [...document.querySelectorAll('[data-notify-default]:checked')].map((x) => Number(x.value)).sort((a, b) => b - a);
    store.save();
  }
  if (el.dataset.setting === 'smooth') { S().settings.smooth = el.checked; store.save(); fx.setSmooth(el.checked); }
  if (el.dataset.setting === 'reduceMotion') { S().settings.reduceMotion = el.checked; store.save(); fx.setReduce(el.checked); fx.setSmooth(S().settings.smooth); }
  if (el.matches('[data-repeat]')) { const u = document.querySelector('.until-field'); if (u) u.hidden = !el.value; }
  if (el.dataset.pref) {
    const [grp, key] = el.dataset.pref.split('.');
    const st = S().settings;
    st[grp] = { ...(st[grp] || {}), [key]: el.type === 'checkbox' ? el.checked : el.value };
    if (grp === 'workHours' && st.workHours.end <= st.workHours.start) { toast('Jam selesai harus setelah jam mulai'); st.workHours.end = el.dataset.pref.endsWith('start') ? st.workHours.end : '17:00'; }
    ui.plan = null; store.save(); refresh();
  }
  if (el.matches('[data-scan-file]') && el.files[0]) loadScanFile(el.files[0]);
  if (el.matches('[data-wall-file]') && el.files[0]) setWallpaper(el.files[0]);
  if (el.dataset.wallSet && el.type === 'checkbox') {
    S().settings.wall[el.dataset.wallSet] = el.checked; store.save(); applySettings(); refresh();
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.matches('[data-att-input]')) { e.preventDefault(); addAttendeesFromInput(); return; }
  if (e.key === 'Enter' && e.target.matches('[data-sub-input]')) { e.preventDefault(); addSubFromInput(); return; }
  if (e.key === 'Enter' && e.target.matches('[data-sub-edit]')) { e.preventDefault(); return; }
  if (e.key === 'Escape' && ui.overlay) closeOverlay();
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openQuick(); }
});

/* Tulis cepat */
function openQuick() {
  if (ui.overlay && document.getElementById('quick-sheet-input')) return;
  openOverlay(V.quickSheet(), { quick: true, focus: '#quick-sheet-input' });
}

async function saveQuick(form) {
  const input = form.querySelector('[data-quick]');
  const r = parseQuick(input.value);
  if (!r || !r.title) { toast('Tulis dulu apa yang mau dicatat'); return; }
  if (r.type === 'task') {
    S().tasks.unshift({ id: uid(), text: r.title, done: false, due: r.due || null, prio: r.prio || null, subs: [], created: Date.now() });
    toast(r.due ? `Tugas ditambahkan, tenggat ${r.parts.find((x) => x.startsWith('Tenggat')).replace('Tenggat ', '')}` : 'Tugas ditambahkan');
  } else if (r.type === 'note') {
    S().notes.unshift({ id: uid(), title: r.title, body: r.body || '', updated: Date.now() });
    markWritten(S());
    toast('Catatan disimpan');
  } else {
    const rem = r.reminders.length ? r.reminders : ((S().settings.notify || NOTIFY_DEFAULTS).defaults || [10]);
    const ev = { id: uid(), title: r.title, date: r.date, start: r.start, end: r.end, cat: r.cat || 'kerja', done: false, attendees: r.attendees.map((email) => ({ email })), reminders: [...rem], repeat: r.repeat || null };
    S().events.push(ev);
    ui.selectedDate = ev.date;
    const pr = S().settings.prayer || {};
    const clash = pr.enabled ? prayerClash(ev.date, pr.city, ev.start, ev.end) : [];
    const when = new Date(`${ev.date}T12:00:00`).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short' });
    scheduleGcal();
    toast(`Jadwal "${ev.title}" ${ev.repeat ? r.parts.find((x) => x.startsWith('Setiap')).toLowerCase() : when} ${ev.start}${clash.length ? `, bertabrakan dengan ${clash.map((p) => p.label).join(' & ')}` : ''}`);
    if (ev.attendees.length && isCloud()) setTimeout(() => toast('Buka jadwalnya untuk mengirim undangan ke peserta'), 2600);
  }
  store.save();
  input.value = '';
  const box = form.nextElementSibling; if (box) { box.innerHTML = ''; box.classList.remove('show'); }
  if (ui.overlay && ui.overlay.quick) await closeOverlay();
  refresh();
}

function checkClash() {
  const sheet = document.querySelector('.event-sheet');
  const out = sheet && sheet.querySelector('[data-clash]');
  if (!out) return;
  const pr = S().settings.prayer || {};
  const v = (n) => (sheet.querySelector(`[name=${n}]`) || {}).value;
  const hits = pr.enabled && v('date') && v('start') ? prayerClash(v('date'), pr.city, v('start'), v('end') || v('start')) : [];
  out.textContent = hits.length ? `Bertabrakan dengan waktu ${hits.map((p) => `${p.label} (${p.time})`).join(', ')}` : '';
  out.classList.toggle('show', hits.length > 0);
}

// Seret gambar ke area scan
document.addEventListener('dragover', (e) => { if (e.target.closest('[data-drop]')) { e.preventDefault(); e.target.closest('[data-drop]').classList.add('drag'); } });
document.addEventListener('dragleave', (e) => { const d = e.target.closest('[data-drop]'); if (d) d.classList.remove('drag'); });
document.addEventListener('drop', (e) => {
  const d = e.target.closest('[data-drop]');
  if (!d) return;
  e.preventDefault();
  const f = e.dataTransfer.files[0];
  if (f && f.type.startsWith('image/')) { if (d.dataset.drop === 'wall') setWallpaper(f); else loadScanFile(f); }
});

/* Scan tulisan tangan */
function loadScanFile(file) {
  // Perkecil gambar agar ringan dikirim ke server
  const img = new Image();
  const url = URL.createObjectURL(file);
  img.onload = () => {
    const max = 1600;
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    ui.scan = { image: c.toDataURL('image/jpeg', 0.86), mediaType: 'image/jpeg', status: 'ready', result: null, demo: false };
    URL.revokeObjectURL(url);
    refresh();
  };
  img.onerror = () => { toast('Gambar tidak bisa dibaca'); URL.revokeObjectURL(url); };
  img.src = url;
}

async function runScan() {
  const sc = ui.scan;
  if (!sc.image) return;
  sc.status = 'loading'; refresh();
  try {
    const res = await fetch('/api/scan', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: sc.image.split(',')[1], mediaType: sc.mediaType, today: todayISO() }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    sc.result = await res.json();
    sc.demo = false;
  } catch (err) {
    // Server belum berjalan: tampilkan contoh hasil agar alurnya tetap bisa dicoba
    await new Promise((r) => setTimeout(r, 1400));
    sc.result = {
      title: 'Notulen Rapat',
      summary: 'Ringkasan dari catatan tulisan tangan.',
      items: [
        { text: 'Konten Desember: behind the scene dan tips memilih kain', priority: false },
        { text: 'Cek budget iklan minggu depan', priority: true },
        { text: 'Kunjungan ke toko hari Kamis pukul 15:00', priority: false },
      ],
      events: [{ title: 'Kunjungan ke toko', date: nextWeekday(4), start: '15:00', end: '16:00' }],
    };
    sc.demo = true;
  }
  sc.status = 'done';
  refresh();
}

function nextWeekday(dow) {
  const d = new Date();
  const diff = (dow - d.getDay() + 7) % 7;
  return addDays(todayISO(), diff);
}

/* Jadwal: tambah / edit + peserta */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function openEventSheet(ev, occDate) {
  const date = route() === 'jadwal' ? ui.selectedDate : todayISO();
  const attendees = ev ? (ev.attendees || []).map((a) => ({ ...a })) : [];
  const defaultReminders = (S().settings.notify || NOTIFY_DEFAULTS).defaults || [10];
  openOverlay(V.eventSheet(date, ev || null, { cloud: isCloud(), notifyDefault: attendees.length > 0, defaultReminders, occDate }), {
    eventForm: true, id: ev ? ev.id : null, attendees, original: attendees.map((a) => a.email), focus: ev ? 'input[name=title]' : undefined,
  });
  checkClash();
}

function renderAttendees(msg = '') {
  const box = document.querySelector('[data-att-list]');
  if (box) box.innerHTML = V.attendeeList(ui.overlay.attendees);
  const m = document.querySelector('.att-msg');
  if (m) m.textContent = msg;
  const notify = document.querySelector('.event-sheet input[name=notify]');
  if (notify && ui.overlay.attendees.length && !notify.dataset.touched) notify.checked = true;
}

function addAttendeesFromInput() {
  const o = ui.overlay;
  const input = document.querySelector('[data-att-input]');
  if (!o || !input) return true;
  const parts = input.value.split(/[\s,;]+/).map((x) => x.trim().toLowerCase()).filter(Boolean);
  if (!parts.length) return true;
  const mine = isCloud() ? String(ui.auth.user.email || '').toLowerCase() : '';
  const bad = [];
  parts.forEach((em) => {
    if (!EMAIL_RE.test(em)) { bad.push(em); return; }
    if (em === mine || o.attendees.some((a) => a.email === em)) return;
    if (o.attendees.length >= 50) return;
    o.attendees.push({ email: em });
  });
  input.value = bad.join(', ');
  renderAttendees(bad.length ? `Email belum benar: ${bad.join(', ')}` : '');
  if (!bad.length) input.focus();
  return !bad.length;
}

async function saveEvent(form) {
  const o = ui.overlay;
  const fd = new FormData(form);
  const msg = form.querySelector('.form-msg');
  const say = (t) => { msg.textContent = t; };
  if (!addAttendeesFromInput()) { say('Periksa kembali email peserta.'); return; }
  const title = String(fd.get('title') || '').trim();
  if (!title) { say('Isi judul jadwal.'); form.querySelector('[name=title]').focus(); return; }
  let start = fd.get('start'); let end = fd.get('end');
  if (!fd.get('date') || !start) { say('Isi tanggal dan jam mulai.'); return; }
  if (!end || end <= start) end = addHour(start);

  let ev = o.id ? S().events.find((x) => x.id === o.id) : null;
  const before = ev ? JSON.stringify([ev.title, ev.date, ev.start, ev.end]) : '';
  const beforeRem = ev ? JSON.stringify([ev.date, ev.start, ev.reminders || []]) : '';
  if (!ev) { ev = { id: uid(), done: false }; S().events.push(ev); }
  const rems = fd.getAll('rem').map(Number).sort((a, b) => b - a);
  const freq = String(fd.get('repeat') || '');
  const until = String(fd.get('until') || '');
  if (freq && until && until < fd.get('date')) { say('Tanggal "Sampai" harus setelah tanggal mulai.'); if (!o.id) S().events.pop(); return; }
  Object.assign(ev, { title, date: fd.get('date'), start, end, cat: fd.get('cat') || ev.cat || 'kerja', attendees: o.attendees.slice(), reminders: rems });
  if (ev.source !== 'google') ev.repeat = freq ? { freq, ...(until ? { until } : {}) } : null;
  if (ev.source === 'google') {
    store.save(); ui.selectedDate = ev.date;
    await closeOverlay(); refresh();
    try { await gcal.patchExternal(ev); toast('Perubahan disimpan dan dikirim ke Google Calendar'); } catch (e) { toast(`Tersimpan di Lembar, tapi gagal dikirim ke Google: ${e.message}`); }
    return;
  }
  scheduleGcal();
  if (beforeRem !== JSON.stringify([ev.date, ev.start, ev.reminders])) ev.snoozeUntil = null;
  const changedTime = before && before !== JSON.stringify([ev.title, ev.date, ev.start, ev.end]);
  const removed = ev.invitedAt ? o.original.filter((e) => !o.attendees.some((a) => a.email === e)) : [];
  const notify = isCloud() && fd.get('notify') === 'on' && (o.attendees.length || removed.length);
  store.save();
  ui.selectedDate = ev.date;
  const isEdit = Boolean(o.id);
  await closeOverlay();
  refresh();
  if (!notify) {
    toast(isEdit ? 'Perubahan disimpan' : 'Jadwal tersimpan');
    if (isCloud() && changedTime && ev.invitedAt && o.attendees.length) setTimeout(() => toast('Peserta belum dikabari perubahan ini'), 2600);
    return;
  }
  toast('Menyimpan dan mengirim undangan...');
  try {
    await sync.push(); // pastikan jadwal sudah ada di database sebelum undangan dikirim
    const r = await sendInvites(ev.id, 'request', removed);
    ev.invitedAt = new Date().toISOString();
    store.save();
    toast(r.failed && r.failed.length ? `Terkirim ke ${r.sent}, gagal ${r.failed.length}: ${r.failed.map((f) => f.email).join(', ')}` : `Undangan terkirim ke ${r.sent} peserta`);
  } catch (e) {
    toast(`Jadwal tersimpan, tapi undangan gagal dikirim: ${e.message}`);
  }
}

/* Tugas: tenggat, prioritas, sub-tugas */
function addTaskFromText(text, prio = null) {
  const r = parseQuick(`tugas ${text}`);
  const ok = r && r.type === 'task' && r.title;
  S().tasks.unshift({ id: uid(), text: ok ? r.title : text, done: false, due: ok ? r.due || null : null, prio: prio || (ok ? r.prio : null) || null, subs: [], created: Date.now() });
}

function openTaskSheet(id) {
  const t = S().tasks.find((x) => x.id === id);
  if (!t) return;
  openOverlay(V.taskSheet(t), { taskForm: true, id, subs: (t.subs || []).map((x) => ({ ...x })), focus: 'input[name=text]' });
}

function renderSubs() {
  const box = document.querySelector('[data-sub-list]');
  if (box && ui.overlay) box.innerHTML = V.subList(ui.overlay.subs);
}

function addSubFromInput() {
  const input = document.querySelector('[data-sub-input]');
  if (!input || !ui.overlay) return;
  input.value.split(/\n|;/).map((x) => x.trim()).filter(Boolean).forEach((text) => ui.overlay.subs.push({ id: uid(), text, done: false }));
  input.value = ''; renderSubs(); input.focus();
}

async function saveTask(form) {
  const o = ui.overlay;
  const t = S().tasks.find((x) => x.id === o.id);
  if (!t) return;
  addSubFromInput();
  const fd = new FormData(form);
  const text = String(fd.get('text') || '').trim();
  if (!text) { form.querySelector('.form-msg').textContent = 'Isi nama tugas.'; return; }
  t.text = text;
  t.due = fd.get('due') || null;
  t.prio = fd.get('prio') || null;
  t.subs = o.subs.filter((x) => x.text.trim());
  if (t.subs.length && t.subs.every((x) => x.done) && !t.done) { setTaskDone(t, true); toast('Semua sub-tugas beres, tugas ditandai selesai'); } else toast('Tugas disimpan');
  store.save();
  await closeOverlay(); refresh();
}

/* Input suara */
let recog = null;
function startVoice(btn) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast('Browser ini belum mendukung input suara. Coba Chrome atau Edge.'); return; }
  if (recog) { recog.stop(); return; }
  const input = document.getElementById(btn.dataset.for);
  if (!input) return;
  recog = new SR();
  recog.lang = 'id-ID'; recog.interimResults = true; recog.continuous = false;
  const before = input.value.trim();
  btn.classList.add('listening'); btn.setAttribute('aria-label', 'Berhenti mendengarkan');
  recog.onresult = (e) => {
    const txt = [...e.results].map((r) => r[0].transcript).join(' ');
    input.value = `${before ? `${before} ` : ''}${txt}`.replace(/\s+/g, ' ');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };
  recog.onerror = (e) => { if (e.error === 'not-allowed') toast('Izinkan akses mikrofon untuk memakai input suara'); else if (e.error !== 'no-speech' && e.error !== 'aborted') toast('Suara tidak terbaca, coba lagi'); };
  recog.onend = () => { btn.classList.remove('listening'); btn.setAttribute('aria-label', 'Isi dengan suara'); recog = null; input.focus(); };
  try { recog.start(); toast('Silakan bicara...'); } catch (e) { recog = null; btn.classList.remove('listening'); }
}

/* Timer fokus yang terhubung ke agenda */
function renderFocus() {
  const root = $('#focus-root');
  if (!root) return;
  const f = ui.focus;
  if (!f) { root.innerHTML = ''; return; }
  const mm = String(Math.floor(f.remaining / 60)).padStart(2, '0');
  const ss = String(f.remaining % 60).padStart(2, '0');
  root.innerHTML = `
    <div class="focus-pill glass" role="timer" aria-live="off" style="--p:${1 - f.remaining / f.total}">
      <span class="focus-ring"></span>
      <span class="focus-text"><small>Fokus</small><b>${V.esc(f.title.replace(/^Fokus:\s*/, ''))}</b></span>
      <span class="focus-time" data-focus-time>${mm}:${ss}</span>
      <button class="icon-btn sm pressable" data-action="focus-toggle" aria-label="${f.running ? 'Jeda' : 'Lanjutkan'}">${icon(f.running ? 'pause' : 'play', 16)}</button>
      <button class="icon-btn sm pressable" data-action="focus-done" aria-label="Selesai">${icon('check', 16)}</button>
      <button class="icon-btn sm ghost pressable" data-action="focus-stop" aria-label="Hentikan timer">${icon('close', 15)}</button>
    </div>`;
}

function tickFocus() {
  const f = ui.focus; if (!f || !f.running) return;
  f.remaining = Math.max(0, Math.round((f.endsAt - Date.now()) / 1000));
  const t = document.querySelector('[data-focus-time]');
  const pill = document.querySelector('.focus-pill');
  if (t) t.textContent = `${String(Math.floor(f.remaining / 60)).padStart(2, '0')}:${String(f.remaining % 60).padStart(2, '0')}`;
  if (pill) pill.style.setProperty('--p', 1 - f.remaining / f.total);
  if (f.remaining <= 0) {
    clearInterval(f.timer); f.running = false;
    renderFocus();
    reminders.notify({ title: 'Waktu fokus selesai', body: `${f.title.replace(/^Fokus:\s*/, '')}. Tandai selesai atau tunda 10 menit.`, eventId: f.eventId, tag: `fokus-${f.eventId}` });
  }
}

function startFocus(id, date) {
  const ev = S().events.find((x) => x.id === id);
  if (!ev) return;
  const [h1, m1] = ev.start.split(':').map(Number); const [h2, m2] = ev.end.split(':').map(Number);
  const total = Math.max(5, (h2 * 60 + m2) - (h1 * 60 + m1)) * 60;
  if (ui.focus) clearInterval(ui.focus.timer);
  ui.focus = { eventId: id, date: date || ev.date, title: ev.title, total, remaining: total, running: true, endsAt: Date.now() + total * 1000 };
  ui.focus.timer = setInterval(tickFocus, 1000);
  renderFocus();
  toast(`Timer fokus ${Math.round(total / 60)} menit dimulai`);
}

function toggleFocus() {
  const f = ui.focus; if (!f) return;
  if (f.running) { clearInterval(f.timer); f.running = false; } else if (f.remaining > 0) { f.running = true; f.endsAt = Date.now() + f.remaining * 1000; f.timer = setInterval(tickFocus, 1000); }
  renderFocus();
}

function stopFocus() {
  if (ui.focus) clearInterval(ui.focus.timer);
  ui.focus = null; renderFocus();
}

/* Google Calendar */
let gcalTimer = null;
function scheduleGcal() {
  const g = S().settings.gcal || {};
  if (!gcal.configured || !g.connected || g.push === false) return;
  clearTimeout(gcalTimer);
  gcalTimer = setTimeout(() => gcal.sync().catch(() => {}), 2500);
}

/* Status jaringan */
function showNet() {
  const off = !navigator.onLine;
  document.documentElement.classList.toggle('is-offline', off);
  const pill = $('#net-pill');
  if (pill) pill.hidden = !off;
}
window.addEventListener('online', () => { showNet(); toast('Kembali online. Menyinkronkan...'); });
window.addEventListener('offline', () => { showNet(); toast('Offline. Perubahan tetap tersimpan di perangkat.'); });

/* Kartu pengingat di layar */
const shownCards = new Map();
function showReminderCard(p) {
  const sig = `${p.tag || ''}|${p.title}|${p.body}`;
  const last = shownCards.get(sig);
  if (last && Date.now() - last < 5 * 60000) return; // jangan tampil dua kali
  shownCards.set(sig, Date.now());
  const root = $('#reminder-root');
  const el = document.createElement('div');
  el.className = 'rem-card glass';
  el.setAttribute('role', 'alertdialog');
  el.setAttribute('aria-label', `Pengingat: ${p.title}`);
  const id = p.eventId ? V.esc(p.eventId) : '';
  el.innerHTML = `
    <div class="rem-head"><span class="rem-icon">${icon('bell', 18)}</span><div class="rem-text"><b>${V.esc(p.title)}</b><small>${V.esc(p.body || '')}</small></div>
      <button class="icon-btn sm ghost pressable" data-action="rc-close" aria-label="Tutup pengingat">${icon('close', 16)}</button></div>
    ${id ? `<div class="rem-actions">
      <button class="btn sm pressable" data-action="rc-done" data-id="${id}">${icon('check', 16)}Selesai</button>
      <button class="btn btn-glass sm pressable" data-action="rc-snooze" data-id="${id}">Tunda 10 menit</button>
      <button class="btn btn-glass sm pressable" data-action="rc-open" data-id="${id}">Lihat</button></div>` : ''}`;
  root.prepend(el);
  while (root.children.length > 3) root.lastElementChild.remove();
  fx.toastIn(el);
  if (!id) setTimeout(() => dismissCard(el), 12000);
}

async function dismissCard(el) {
  if (!el || !el.isConnected) return;
  await fx.toastOut(el);
  el.remove();
}

function reminderAction(action, id, el) {
  const ev = S().events.find((x) => x.id === id);
  if (el) dismissCard(el.closest('.rem-card'));
  else document.querySelectorAll('.rem-card').forEach((c) => { if (c.querySelector(`[data-id="${id}"]`)) dismissCard(c); });
  if (!ev) { if (action !== 'open') toast('Jadwal tidak ditemukan'); return; }
  if (ui.focus && ui.focus.eventId === id && action !== 'open') stopFocus();
  if (action === 'done') { setDone(ev, ev.repeat && ev.repeat.freq ? todayISO() : ev.date, true); store.save(); refresh(); toast('Ditandai selesai'); }
  else if (action === 'snooze') { ev.snoozeUntil = new Date(Date.now() + 10 * 60000).toISOString(); store.save(); toast('Diingatkan lagi 10 menit lagi'); }
  else { ui.selectedDate = ev.date; if (route() === 'jadwal') refresh(); else location.hash = '#jadwal'; }
}

/* Foto latar */
function revokeWall() {
  if (ui.wall.bg) URL.revokeObjectURL(ui.wall.bg);
  if (ui.wall.fg) URL.revokeObjectURL(ui.wall.fg);
  ui.wall.bg = null; ui.wall.fg = null;
}

async function loadWall() {
  const w = S().settings.wall;
  if (!w.has) return;
  let bg = await media.get('wall-bg');
  let fg = w.hasFg ? await media.get('wall-fg') : null;
  if (!bg && isCloud()) {
    // Foto belum ada di perangkat ini: ambil dari akun
    try {
      const r = await repo.downloadWallpaper(ui.auth.user.id, w.hasFg);
      bg = r.bg; fg = r.fg;
      await media.set('wall-bg', bg);
      if (fg) await media.set('wall-fg', fg);
    } catch (e) { /* foto tidak tersedia */ }
  }
  if (!bg) { w.has = false; return; }
  ui.wall.bg = URL.createObjectURL(bg);
  ui.wall.fg = fg ? URL.createObjectURL(fg) : null;
}

async function setWallpaper(file) {
  if (!file.type.startsWith('image/')) { toast('Pilih file gambar'); return; }
  ui.wall.status = 'processing';
  refresh();
  try {
    const r = await processPhoto(file);
    const savedBg = await media.set('wall-bg', r.bg);
    if (r.fg) await media.set('wall-fg', r.fg); else await media.del('wall-fg');
    revokeWall();
    ui.wall.bg = URL.createObjectURL(r.bg);
    ui.wall.fg = r.fg ? URL.createObjectURL(r.fg) : null;
    ui.wall.note = r.error ? 'Pemisah objek tidak bisa dijalankan di browser ini, jadi efek kedalaman belum aktif. Foto tetap dipakai sebagai latar.' : '';
    const w = S().settings.wall;
    Object.assign(w, { has: savedBg, hasFg: !!r.fg, accent: r.accent, px: 50, py: r.ratio < 1 ? 30 : 45, zoom: 100, depth: true });
    S().settings.accent = 'photo';
    store.save(true);
    if (isCloud()) repo.uploadWallpaper(ui.auth.user.id, r.bg, r.fg).catch(() => toast('Foto belum tersimpan ke akun, akan tetap ada di perangkat ini'));
    toast(r.fg ? 'Foto latar dipasang dengan efek kedalaman' : 'Foto latar dipasang');
  } catch (e) {
    toast('Foto gagal diproses');
  }
  ui.wall.status = 'idle';
  applySettings();
  refresh();
}

// Jam pada latar foto
setInterval(() => {
  const c = V.clockText();
  document.querySelectorAll('[data-clock]').forEach((n) => { if (n.textContent !== c.time) n.textContent = c.time; });
  document.querySelectorAll('[data-clock-date]').forEach((n) => { if (n.textContent !== c.date) n.textContent = c.date; });
}, 10000);

/* Mulai */
applySettings();
fx.init({ smooth: S().settings.smooth, reduce: S().settings.reduceMotion });
fx.setReduce(S().settings.reduceMotion);
if (/Chrome|Chromium|Edg\//.test(navigator.userAgent) && !/Firefox/.test(navigator.userAgent)) document.documentElement.classList.add('can-refract');
window.addEventListener('hashchange', () => { if (ui.overlay) closeOverlay(true); navigate(); });
let migrationWarned = false;
function showSync(status) {
  ui.syncStatus = status;
  if (status === 'error' && sync.lastError === 'migration' && !migrationWarned) {
    migrationWarned = true;
    setTimeout(() => toast('Database perlu diperbarui: jalankan file supabase/migrations/005_recurring_tasks_gcal.sql di SQL Editor Supabase.'), 400);
  }
  document.querySelectorAll('[data-sync]').forEach((n) => {
    n.className = n.className.replace(/sync-\w+/, `sync-${status}`);
    n.textContent = V.SYNC_LABEL[status] || (n.classList.contains('sync-pill') ? 'Tersinkron' : ui.auth.user.email);
  });
}

async function boot() {
  const state = await requireAuth();
  if (!state) return; // dialihkan ke halaman login
  ui.auth = state;
  if (state.mode === 'cloud') {
    store.onChange = () => sync.schedule();
    sync.onStatus(showSync);
    onAuthChange((event) => { if (event === 'SIGNED_OUT') location.replace(PAGES.login); });
    try {
      const r = await sync.start(state.user, store);
      if (r.isNew) setTimeout(() => toast('Akun siap. Datamu kini tersinkron.'), 800);
    } catch (e) {
      console.error(e);
      setTimeout(() => toast('Data cloud belum bisa dimuat. Memakai data di perangkat.'), 600);
    }
  }
  // migrasi palet lama
  const st = S().settings;
  if ((st.paletteV || 0) < 3 || st.accent === 'indigo') {
    if (!st.theme || ['auto', 'light'].includes(st.theme)) st.theme = 'cream';
    if (!st.accent || ['indigo', 'sky'].includes(st.accent)) st.accent = 'dusty';
    st.paletteV = 3;
    store.save(true);
  }
  try { await loadWall(); } catch (e) { /* abaikan */ }
  applySettings();
  ui.pushConfigured = reminders.pushConfigured && isCloud();
  navigate(true);
  await reminders.init({
    state: () => S(),
    user: () => (isCloud() ? ui.auth.user : null),
    card: showReminderCard,
    action: (a, id) => reminderAction(a, id),
  });
  ui.notifyStatus = reminders.status();
  ui.gcal.configured = gcal.configured;
  gcal.init({
    state: () => S(),
    save: () => store.save(),
    refresh: () => { if (!ui.overlay) refresh(); },
    isCloud,
    status: (x) => { Object.assign(ui.gcal, x); if (['jadwal', 'pengaturan'].includes(route()) && !ui.overlay) refresh(); },
  });
  showNet();
  if (route() === 'pengaturan') refresh();
}
boot();
