// Template HTML tiap halaman.
import { icon } from '../shared/icons.js';
import { todayISO, addDays, wordCount } from './store.js';
import { REMINDER_OPTIONS } from './reminders.js';
import { freeSlots, taskMinutes } from './planner.js';
import { prayerTimes, prayerBlocks, CITIES } from './prayer.js';
import { streak } from './journal.js';
import { eventsOn, eventsBetween, hasOn, repeatLabel, REPEAT_OPTIONS } from './recur.js';
import { sortTasks, isOverdue, isDueToday, dueLabel, PRIOS } from './tasks.js';
import { buildWeekReview, mondayOf } from './review.js';

const VOICE = typeof window !== 'undefined' && ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window);

export const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const parseISO = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
export const fmtLong = (iso) => parseISO(iso).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const fmtShort = (iso) => parseISO(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
const fmtMonth = (iso) => parseISO(iso).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
const ago = (ts) => {
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return 'baru saja';
  if (m < 60) return `${m} menit lalu`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} jam lalu`;
  return `${Math.round(h / 24)} hari lalu`;
};
const greeting = () => {
  const h = new Date().getHours();
  if (h < 11) return 'Selamat pagi';
  if (h < 15) return 'Selamat siang';
  if (h < 18) return 'Selamat sore';
  return 'Selamat malam';
};
const excerpt = (s, n = 110) => { const t = s.replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n) + '...' : t; };

export const CATS = {
  kerja: { label: 'Kerja', cls: 'cat-kerja' },
  prioritas: { label: 'Prioritas', cls: 'cat-prioritas' },
  personal: { label: 'Personal', cls: 'cat-personal' },
  lainnya: { label: 'Lainnya', cls: 'cat-lainnya' },
};

const NAV = [
  ['beranda', 'Beranda', 'home'],
  ['jadwal', 'Jadwal', 'calendar'],
  ['catatan', 'Catatan', 'note'],
  ['cerita', 'Cerita', 'pen'],
  ['scan', 'Scan Tulisan', 'scan'],
  ['multitask', 'Multitasking', 'columns'],
];
export const TITLES = { beranda: 'Beranda', jadwal: 'Jadwal', catatan: 'Catatan', cerita: 'Cerita', scan: 'Scan Tulisan', multitask: 'Multitasking', pengaturan: 'Pengaturan' };

/* Kerangka */
export const SYNC_LABEL = { synced: 'Tersinkron', syncing: 'Menyinkronkan...', pending: 'Menyinkronkan...', error: 'Offline, dicoba lagi', offline: '' };

function accountLine(ui) {
  if (!ui.auth || ui.auth.mode !== 'cloud') return 'Mode tamu';
  return SYNC_LABEL[ui.syncStatus] || ui.auth.user.email;
}

export function sidebar(r, s, ui) {
  return `
  <a class="brand" href="#beranda" aria-label="Lembar, ke beranda">
    <span class="brand-mark">L</span><span class="brand-name">Lembar</span>
  </a>
  <nav class="side-nav" aria-label="Navigasi utama">
    ${NAV.map(([k, l, i]) => `<a href="#${k}" class="side-link pressable ${r === k ? 'active' : ''}" ${r === k ? 'aria-current="page"' : ''}>${icon(i)}<span>${l}</span></a>`).join('')}
  </nav>
  <div class="side-bottom">
    <a href="#pengaturan" class="side-link pressable ${r === 'pengaturan' ? 'active' : ''}" ${r === 'pengaturan' ? 'aria-current="page"' : ''}>${icon('settings')}<span>Pengaturan</span></a>
    <div class="side-user">
      <span class="avatar">${esc((s.settings.name || 'L')[0].toUpperCase())}</span>
      <div class="side-user-text"><b>${esc(s.settings.name)}</b><small data-sync class="sync-${ui.syncStatus || 'offline'}">${esc(accountLine(ui))}</small></div>
      <button class="icon-btn sm ghost pressable" data-action="sign-out" aria-label="${ui.auth && ui.auth.mode === 'cloud' ? 'Keluar dari akun' : 'Keluar dari mode tamu'}" title="Keluar">${icon('logout', 18)}</button>
    </div>
  </div>`;
}

export function topbar(r) {
  return `
  <a class="brand compact" href="#beranda" aria-label="Lembar, ke beranda"><span class="brand-mark">L</span></a>
  <span class="topbar-title">${TITLES[r]}</span>
  <a href="#pengaturan" class="icon-btn pressable" aria-label="Pengaturan">${icon('settings')}</a>`;
}

export function tabbar(r) {
  const t = (k, l, i) => `<a href="#${k}" class="tab pressable ${r === k ? 'active' : ''}" ${r === k ? 'aria-current="page"' : ''}>${icon(i, 22)}<span>${l}</span></a>`;
  return `
  ${t('beranda', 'Beranda', 'home')}
  ${t('jadwal', 'Jadwal', 'calendar')}
  <button class="tab-fab pressable" data-action="open-create" aria-label="Buat baru">${icon('plus', 26)}</button>
  ${t('catatan', 'Catatan', 'note')}
  <button class="tab pressable ${['cerita', 'scan', 'multitask', 'pengaturan'].includes(r) ? 'active' : ''}" data-action="open-more">${icon('grid', 22)}<span>Lainnya</span></button>`;
}

/* Komponen kecil */
function eventRow(e, compact = false) {
  const c = CATS[e.cat] || CATS.lainnya;
  const people = (e.attendees || []).length;
  const rl = repeatLabel(e);
  const focusable = !e.done && !e.allDay && e.date === todayISO() && (e.taskId || /^Fokus:/.test(e.title));
  const dd = `data-id="${e.id}" data-date="${e.date}"`;
  return `
  <div class="event ${c.cls} ${e.done ? 'is-done' : ''} ${e.source === 'google' ? 'from-google' : ''}">
    <span class="event-time">${e.allDay ? 'Seharian' : esc(e.start)}</span>
    <span class="event-bar"></span>
    <button class="event-body" data-action="edit-event" ${dd} aria-label="Edit jadwal: ${esc(e.title)}">
      <b>${esc(e.title)}</b>
      <small>${e.allDay ? 'Seharian' : `${esc(e.start)} - ${esc(e.end)}`} · ${e.source === 'google' ? '<span class="g-tag">Google</span>' : c.label}${rl ? ` · <span class="rep-tag">${icon('repeat', 12)}${esc(rl)}</span>` : ''}${people ? ` · ${people} peserta` : ''}${(e.reminders || []).length ? ` <span class="rem-tag">${icon('bell', 12)}${(e.reminders || []).length > 1 ? `${e.reminders.length} pengingat` : esc(REMINDER_OPTIONS.find(([m]) => m === e.reminders[0])?.[1] || '')}</span>` : ''}</small>
      ${people ? `<span class="faces" aria-hidden="true">${e.attendees.slice(0, 4).map((a) => `<i>${esc(a.email[0].toUpperCase())}</i>`).join('')}${people > 4 ? `<i class="more">+${people - 4}</i>` : ''}</span>` : ''}
    </button>
    ${focusable ? `<button class="icon-btn sm focus-go pressable" data-action="focus-start" ${dd} aria-label="Mulai timer fokus: ${esc(e.title)}" title="Mulai timer fokus">${icon('play', 16)}</button>` : ''}
    <button class="check pressable ${e.done ? 'on' : ''}" data-action="toggle-event" ${dd} aria-pressed="${e.done}" aria-label="Tandai selesai: ${esc(e.title)}">${icon('check', 16)}</button>
    ${compact ? '' : `<button class="icon-btn sm ghost edit pressable" data-action="edit-event" ${dd} aria-label="Edit jadwal: ${esc(e.title)}">${icon('pen', 17)}</button>
    <button class="icon-btn sm ghost pressable" data-action="delete-event" ${dd} aria-label="Hapus jadwal: ${esc(e.title)}">${icon('trash', 17)}</button>`}
  </div>`;
}

function taskRow(t) {
  const subs = t.subs || [];
  const sd = subs.filter((x) => x.done).length;
  const late = isOverdue(t);
  const meta = [
    t.prio ? `<span class="t-prio p-${t.prio}">${icon('flag', 12)}${PRIOS.find(([k]) => k === t.prio)[1]}</span>` : '',
    t.due ? `<span class="t-due ${late ? 'late' : isDueToday(t) ? 'today' : ''}">${icon('calendar', 12)}${esc(dueLabel(t))}</span>` : '',
    subs.length ? `<span class="t-subs">${icon('list', 12)}${sd}/${subs.length}</span>` : '',
  ].join('');
  return `
  <div class="task ${t.done ? 'is-done' : ''} ${late ? 'is-late' : ''} ${t.prio ? `prio-${t.prio}` : ''}">
    <button class="check pressable ${t.done ? 'on' : ''}" data-action="toggle-task" data-id="${t.id}" aria-pressed="${t.done}" aria-label="Tandai selesai: ${esc(t.text)}">${icon('check', 16)}</button>
    <button class="task-body" data-action="edit-task" data-id="${t.id}" aria-label="Ubah tugas: ${esc(t.text)}"><span class="task-text">${esc(t.text)}</span>${meta ? `<span class="task-meta">${meta}</span>` : ''}</button>
    <button class="icon-btn sm ghost pressable" data-action="delete-task" data-id="${t.id}" aria-label="Hapus tugas: ${esc(t.text)}">${icon('trash', 17)}</button>
  </div>`;
}

// kolom Tulis Cepat
export function quickBar(id = 'quick-input', autofocus = false) {
  return `
  <form class="quick glass" data-form="quick" role="search" aria-label="Tulis cepat">
    <span class="quick-icon" aria-hidden="true">${icon('sparkle', 20)}</span>
    <label class="sr-only" for="${id}">Tulis cepat</label>
    <input id="${id}" class="quick-input" data-quick autocomplete="off" ${autofocus ? 'autofocus' : ''}
      placeholder="Ketik apa saja, misal: rapat tim besok jam 3 sore ingatkan 30 menit">
    ${VOICE ? `<button type="button" class="icon-btn sm ghost quick-mic pressable" data-action="voice" data-for="${id}" aria-label="Isi dengan suara" title="Isi dengan suara">${icon('mic', 18)}</button>` : ''}
    <kbd class="quick-kbd" aria-hidden="true">Ctrl K</kbd>
    <button class="btn sm pressable" type="submit">Simpan</button>
  </form>
  <div class="quick-preview" data-quick-preview aria-live="polite"></div>`;
}

export function quickPreview(r) {
  if (!r) return '';
  const label = { event: 'Jadwal', task: 'Tugas', note: 'Catatan' }[r.type];
  return `<span class="qp-type qp-${r.type}">${label}</span><b class="qp-title">${esc(r.title)}</b>${r.parts.filter((p) => !/^(Tugas|Catatan baru)$/.test(p)).map((p) => `<span class="qp-chip">${esc(p)}</span>`).join('')}<span class="qp-hint">Enter untuk simpan</span>`;
}

export function quickSheet() {
  return `
  <div class="sheet form-sheet quick-sheet glass" role="dialog" aria-modal="true" aria-labelledby="qs-h">
    <span class="grabber" aria-hidden="true"></span>
    <div class="row-between"><h2 id="qs-h">Tulis cepat & cari</h2><button type="button" class="icon-btn pressable" data-action="close-overlay" aria-label="Tutup">${icon('close')}</button></div>
    <p class="muted small">Tulis seperti biasa untuk membuat jadwal, tugas, atau catatan. Lembar mengenali tanggal, jam, durasi, pengulangan ("setiap senin"), tenggat ("deadline jumat"), pengingat, email peserta, dan kata "penting". Hasil pencarian dari semua jadwal, tugas, catatan, dan cerita muncul di bawah.</p>
    ${quickBar('quick-sheet-input', true)}
    <div class="qs-results" data-quick-results aria-live="polite"></div>
    <div class="qs-examples" data-quick-examples>
      ${['rapat tim besok jam 3 sore 1 jam ingatkan 30 menit', 'meeting mingguan setiap senin jam 9', 'tugas kirim proposal deadline jumat penting', 'catat ide konten: behind the scene proses jahit']
    .map((x) => `<button type="button" class="qs-ex pressable" data-action="quick-example" data-text="${esc(x)}">${esc(x)}</button>`).join('')}
    </div>
  </div>`;
}

// tombol kiri/kanan carousel
const carNav = (name) => `<div class="car-nav" role="group" aria-label="Geser ${name}">
  <button type="button" class="icon-btn pressable" data-car-prev aria-label="Sebelumnya">${icon('back', 18)}</button>
  <button type="button" class="icon-btn pressable" data-car-next aria-label="Berikutnya">${icon('next', 18)}</button></div>`;

const empty = (text, action = '', label = '') => `<div class="empty"><p>${text}</p>${action ? `<button class="btn btn-glass pressable" data-action="${action}">${icon('plus', 18)}${label}</button>` : ''}</div>`;

function sortedEvents(s, date) {
  return eventsOn(s.events, date);
}

// hasil pencarian di sheet Ctrl+K
export function searchResults(s, q) {
  const n = q.trim().toLowerCase();
  if (n.length < 2) return '';
  const hit = (x) => String(x || '').toLowerCase().includes(n);
  const t = todayISO();
  const out = [];
  s.events.filter((e) => hit(e.title)).sort((a, b) => Math.abs(new Date(a.date) - new Date(t)) - Math.abs(new Date(b.date) - new Date(t))).slice(0, 4)
    .forEach((e) => out.push({ kind: 'event', id: e.id, icon: 'calendar', title: e.title, sub: `${repeatLabel(e) || fmtShort(e.date)} · ${e.start}`, date: e.date }));
  sortTasks(s.tasks.filter((x) => hit(x.text) || (x.subs || []).some((y) => hit(y.text)))).slice(0, 4)
    .forEach((x) => out.push({ kind: 'task', id: x.id, icon: 'check', title: x.text, sub: x.done ? 'Tugas selesai' : x.due ? `Tugas · ${dueLabel(x)}` : 'Tugas' }));
  [...s.notes.map((x) => ({ ...x, k: 'note' })), ...s.stories.map((x) => ({ ...x, k: 'story' }))]
    .filter((x) => hit(x.title) || hit(x.body)).sort((a, b) => b.updated - a.updated).slice(0, 5)
    .forEach((x) => {
      const i = String(x.body || '').toLowerCase().indexOf(n);
      const snip = i > -1 ? `${i > 30 ? '...' : ''}${x.body.slice(Math.max(0, i - 30), i + 60)}` : excerpt(x.body, 80);
      out.push({ kind: x.k, id: x.id, icon: x.k === 'story' ? 'pen' : 'note', title: x.title || 'Tanpa judul', sub: snip });
    });
  if (!out.length) return `<p class="muted small qs-none">Tidak ada yang cocok dengan "${esc(q.trim())}". Tekan Enter untuk menyimpannya sebagai baru.</p>`;
  return `<p class="qs-label">Hasil pencarian</p>${out.map((r) => `
    <button type="button" class="qs-hit pressable" data-action="open-result" data-kind="${r.kind}" data-id="${r.id}" ${r.date ? `data-date="${r.date}"` : ''}>
      <span class="qs-ic">${icon(r.icon, 16)}</span><span class="qs-txt"><b>${esc(r.title)}</b><small>${esc(r.sub)}</small></span>
    </button>`).join('')}`;
}

/* Halaman */
/* Latar foto dengan efek kedalaman */
export function clockText() {
  const d = new Date();
  return {
    time: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`,
    date: d.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' }).replace('.', ''),
  };
}

export function wallHero(s, ui, mini = false) {
  const w = s.settings.wall;
  const c = clockText();
  const t = todayISO();
  const nowHM = new Date().toTimeString().slice(0, 5);
  const next = sortedEvents(s, t).find((e) => !e.done && e.end > nowHM);
  const depth = w.depth && ui.wall.fg;
  return `
  <section class="wall-hero ${mini ? 'mini' : ''} font-${w.clockFont} style-${w.clockStyle}" data-wall style="--px:${w.px}%;--py:${w.py}%;--zoom:${w.zoom / 100};--dim:${w.dim / 100}" ${mini ? 'aria-hidden="true"' : 'aria-label="Beranda dengan foto latar"'}>
    <div class="wall-layer wall-bg"><img src="${ui.wall.bg}" alt="" draggable="false"></div>
    <div class="wall-shade"></div>
    <div class="wall-clock" aria-hidden="true"><span class="wall-date" data-clock-date>${esc(c.date)}</span><span class="wall-time" data-clock>${c.time}</span></div>
    ${depth ? `<div class="wall-layer wall-fg"><img src="${ui.wall.fg}" alt="" draggable="false"></div>` : ''}
    ${mini ? '' : `
    <span class="sr-only">Pukul ${c.time}, ${esc(fmtLong(t))}</span>
    <a href="#pengaturan" class="wall-edit glass pressable">${icon('camera', 16)}Atur foto</a>
    <div class="wall-bottom">
      <div class="wall-info glass">
        <b class="wall-greet">${greeting()}, ${esc(s.settings.name || 'kamu')}.</b>
        <span>${next ? `Berikutnya: <b>${esc(next.title)}</b> · ${esc(next.start)}` : 'Tidak ada agenda tersisa hari ini.'}</span>
      </div>
      <div class="wall-actions">
        <button class="wall-round glass pressable" data-action="new-note" aria-label="Catatan baru">${icon('note', 24)}</button>
        <a class="wall-round glass pressable" href="#scan" aria-label="Scan tulisan">${icon('scan', 24)}</a>
      </div>
    </div>`}
  </section>`;
}

function beranda(s, ui) {
  const t = todayISO();
  const ev = sortedEvents(s, t);
  const done = s.tasks.filter((x) => x.done).length + ev.filter((x) => x.done).length;
  const total = s.tasks.length + ev.length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const nowHM = new Date().toTimeString().slice(0, 5);
  const next = ev.find((e) => !e.done && e.end > nowHM);
  const words = s.stories.reduce((a, x) => a + wordCount(x.body), 0) + s.notes.reduce((a, x) => a + wordCount(x.body), 0);
  const weekEv = eventsBetween(s.events, t, addDays(t, 6)).length;
  const lateTasks = s.tasks.filter((x) => isOverdue(x)).length;
  const monday = mondayOf(t);
  const showReview = (s.settings.review || {}).seen !== monday && new Date().getDay() !== 0;
  let wr = showReview ? buildWeekReview(s, t) : null;
  if (wr && !wr.active) wr = null; // minggu lalu kosong, tidak perlu kartu
  const st = streak(s);
  const title = `${greeting()}, ${s.settings.name || 'kamu'}.`;
  const writings = [
    ...s.stories.map((x) => ({ ...x, kind: 'story' })),
    ...s.notes.map((x) => ({ ...x, kind: 'note' })),
  ].sort((a, b) => b.updated - a.updated);

  const plainHero = `
  <section class="hero">
    <p class="eyebrow reveal">${fmtLong(t)}</p>
    <h1 class="hero-title">${title.split(' ').map((w) => `<span class="hero-word"><span>${esc(w)}</span></span>`).join(' ')}</h1>
    <p class="hero-sub reveal">Ada <b>${ev.length} agenda</b> dan <b>${s.tasks.filter((x) => !x.done).length} tugas</b> menunggu hari ini.${lateTasks ? ` <a href="#jadwal" class="late-link">${lateTasks} tugas lewat tenggat</a>` : ''}</p>
    <div class="hero-bubbles" aria-hidden="true">
      <span class="float-bubble fb1" data-parallax="-60"></span>
      <span class="float-bubble fb2" data-parallax="-30"></span>
      <span class="float-bubble fb3" data-parallax="-90"></span>
    </div>
  </section>
  <a href="#pengaturan" class="glass card wall-cta reveal pressable">
    <span class="bubble-orb">${icon('camera', 22)}</span>
    <span><b>Pasang foto latarmu sendiri</b><small>Jam tampil di belakang objek foto, seperti layar kunci iPhone.</small></span>
    ${icon('next', 18)}
  </a>`;
  const photoHero = ui.wall.bg ? `${wallHero(s, ui)}
  <p class="hero-sub reveal">Ada <b>${ev.length} agenda</b> dan <b>${s.tasks.filter((x) => !x.done).length} tugas</b> menunggu hari ini.${lateTasks ? ` <a href="#jadwal" class="late-link">${lateTasks} tugas lewat tenggat</a>` : ''}</p>` : '';

  return `
  ${photoHero || plainHero}
  <div class="reveal quick-wrap">${quickBar()}</div>
  ${wr ? `
  <section class="glass card review-card reveal">
    <div class="row-between"><div><p class="eyebrow">${esc(wr.title.replace('Tinjauan minggu ', ''))}</p><h2>Tinjauan minggu lalu</h2></div>
      <button class="icon-btn sm ghost pressable" data-action="review-dismiss" aria-label="Sembunyikan tinjauan minggu ini">${icon('close', 16)}</button></div>
    <div class="review-stats">${wr.stats.map(([l, v]) => `<div><b>${esc(v)}</b><small>${esc(l)}</small></div>`).join('')}</div>
    <p class="review-tip">${icon('sparkle', 16)}<span>${esc(wr.tips[0])}</span></p>
    <button class="btn pressable" data-action="week-review">${icon('chart', 18)}Buka tinjauan lengkap</button>
  </section>` : ''}

  <div class="grid-2">
    <article class="glass card focus-card reveal">
      <div class="row-between"><h2>Fokus hari ini</h2><span class="pill pill-accent">${done} dari ${total} selesai</span></div>
      <div class="progress" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Progres hari ini"><span data-progress style="width:${pct}%"></span></div>
      ${next ? `<div class="next"><span class="next-label">Berikutnya</span><b>${esc(next.title)}</b><small>${esc(next.start)} - ${esc(next.end)}</small></div>`
    : '<div class="next"><span class="next-label">Berikutnya</span><b>Tidak ada agenda tersisa</b><small>Waktu yang pas untuk menulis.</small></div>'}
    </article>
    <article class="glass card reveal">
      <h2>Mulai cepat</h2>
      <div class="bubbles" data-stagger>
        <button class="bubble pressable" data-action="new-note"><span class="bubble-orb">${icon('note', 24)}</span><span>Catatan</span></button>
        <button class="bubble pressable" data-action="new-story"><span class="bubble-orb warm">${icon('pen', 24)}</span><span>Cerita</span></button>
        <button class="bubble pressable" data-action="new-event"><span class="bubble-orb">${icon('calendar', 24)}</span><span>Jadwal</span></button>
        <a class="bubble pressable" href="#scan"><span class="bubble-orb warm">${icon('scan', 24)}</span><span>Scan</span></a>
      </div>
    </article>
  </div>

  <section class="section">
    <div class="section-head reveal"><h2>Agenda hari ini</h2><a href="#jadwal" class="link">Lihat jadwal ${icon('next', 16)}</a></div>
    <div class="glass card list" data-stagger>
      ${ev.length ? ev.map((e) => eventRow(e, true)).join('') : empty('Belum ada agenda hari ini.', 'new-event', 'Tambah jadwal')}
    </div>
  </section>

  <section class="section" data-carousel>
    <div class="section-head reveal"><div><h2>Tulisanmu</h2><p class="muted">Catatan dan cerita terakhir yang kamu sentuh</p></div>${carNav('tulisan')}</div>
    <div class="car-viewport">
      <div class="car-track" data-car-track tabindex="0" role="region" aria-label="Daftar tulisan, geser ke samping">
        ${writings.map((w) => `
          <button class="glass card write-card pressable ${w.kind}" data-action="${w.kind === 'story' ? 'open-story' : 'open-note'}" data-id="${w.id}">
            <span class="pill ${w.kind === 'story' ? 'pill-warm' : 'pill-accent'}">${w.kind === 'story' ? 'Cerita' : w.fromScan ? 'Hasil scan' : 'Catatan'}</span>
            <b class="${w.kind === 'story' ? 'serif' : ''}">${esc(w.title || 'Tanpa judul')}</b>
            <p>${esc(excerpt(w.body, 140))}</p>
            <small>${wordCount(w.body)} kata · ${ago(w.updated)}</small>
          </button>`).join('')}
        <button class="card write-card new pressable" data-action="new-story">${icon('plus', 28)}<b>Tulis cerita baru</b></button>
      </div>
    </div>
    <div class="car-progress" aria-hidden="true"><span></span></div>
  </section>

  <section class="section">
    <div class="glass card story-card reveal">
      <span class="bubble-orb warm" aria-hidden="true">${icon('pen', 24)}</span>
      <div class="story-text">
        <b>Cerita hari ini</b>
        <span class="muted">${new Date().getHours() >= 15 ? 'Tutup hari dengan merangkum apa yang sudah terjadi. Lembar menyiapkan drafnya, kamu tinggal menambah cerita.' : 'Nanti sore, rangkum harimu jadi jurnal dalam satu klik.'}</span>
      </div>
      <div class="story-actions"><button class="btn pressable" data-action="day-story">${icon('sparkle', 18)}Rangkum hariku</button>
      <button class="btn btn-glass pressable" data-action="week-review">${icon('chart', 18)}Tinjauan minggu</button></div>
    </div>
    <div class="stats stats-4" data-stagger>
      <div class="glass card stat streak ${st.today ? 'on' : ''}"><span class="stat-num" data-count="${st.days}">${st.days}</span><span class="muted">Hari menulis berturut-turut${st.today ? '' : '. Tulis sesuatu hari ini.'}</span></div>
      <div class="glass card stat"><span class="stat-num" data-count="${s.notes.length + s.stories.length}">${s.notes.length + s.stories.length}</span><span class="muted">Tulisan tersimpan</span></div>
      <div class="glass card stat"><span class="stat-num" data-count="${words}">${words.toLocaleString('id-ID')}</span><span class="muted">Kata ditulis</span></div>
      <div class="glass card stat"><span class="stat-num" data-count="${weekEv}">${weekEv}</span><span class="muted">Agenda 7 hari ke depan</span></div>
    </div>
  </section>`;
}

function jadwal(s, ui) {
  const sel = ui.selectedDate;
  const d = parseISO(sel);
  const monday = addDays(sel, -((d.getDay() + 6) % 7));
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const ev = sortedEvents(s, sel);
  const t = todayISO();
  const pr = s.settings.prayer || {};
  const wh = s.settings.workHours || { start: '08:00', end: '17:00' };
  const prayers = pr.enabled ? prayerTimes(sel, pr.city) : [];
  const rows = [...ev.map((e) => ({ at: e.start, html: eventRow(e) })), ...prayers.map((p) => ({ at: p.time, html: `<div class="prayer-row"><span class="event-time">${p.time}</span><span class="prayer-dot" aria-hidden="true"></span><span>Waktu ${p.label}</span></div>` }))]
    .sort((a, b) => a.at.localeCompare(b.at));
  const slots = freeSlots(s.events, sel, { workStart: wh.start, workEnd: wh.end, blocks: pr.enabled ? prayerBlocks(sel, pr.city) : [] });
  const open = s.tasks.filter((x) => !x.done && !s.events.some((e) => e.taskId === x.id && !e.done && e.date >= t));
  const plan = ui.plan && ui.plan.date === sel ? ui.plan : null;
  return `
  <header class="page-head reveal">
    <div><p class="eyebrow">${fmtMonth(sel)}</p><h1>Jadwal</h1></div>
    <div class="row gap head-actions">
      ${s.settings.gcal && s.settings.gcal.connected ? `<button class="btn btn-glass sm pressable gcal-chip ${ui.gcal && ui.gcal.busy ? 'busy' : ''}" data-action="gcal-sync" title="Sinkronkan Google Calendar">${icon('refresh', 16)}<span>${ui.gcal && ui.gcal.busy ? 'Menyinkronkan...' : ui.gcal && ui.gcal.needAuth ? 'Sambungkan ulang Google' : `Google ${s.settings.gcal.lastSync ? new Date(s.settings.gcal.lastSync).toTimeString().slice(0, 5) : ''}`}</span></button>` : ''}
      <button class="btn pressable" data-action="new-event">${icon('plus', 18)}Tambah jadwal</button>
    </div>
  </header>

  <div class="glass card week reveal">
    <button class="icon-btn pressable" data-action="week-prev" aria-label="Minggu sebelumnya">${icon('back')}</button>
    <div class="week-days">
      ${days.map((x) => {
    const dd = parseISO(x);
    const has = hasOn(s.events, x);
    return `<button class="day pressable ${x === sel ? 'sel' : ''} ${x === t ? 'today' : ''}" data-action="select-date" data-date="${x}" aria-pressed="${x === sel}" aria-label="${fmtLong(x)}">
          <small>${dd.toLocaleDateString('id-ID', { weekday: 'short' })}</small><b>${dd.getDate()}</b>${has ? '<i class="dot"></i>' : ''}</button>`;
  }).join('')}
    </div>
    <button class="icon-btn pressable" data-action="week-next" aria-label="Minggu berikutnya">${icon('next')}</button>
  </div>

  <div class="grid-sched">
    <section class="glass card reveal">
      <div class="row-between"><h2>${sel === t ? 'Hari ini' : esc(fmtLong(sel))}</h2>${sel !== t ? '<button class="link" data-action="go-today">Ke hari ini</button>' : ''}</div>
      <div class="timeline" data-stagger>
        ${ev.length ? rows.map((r) => r.html).join('') : `${empty('Tidak ada jadwal di tanggal ini.', 'new-event', 'Tambah jadwal')}${prayers.length ? `<div class="prayer-strip">${prayers.map((p) => `<span>${p.label} ${p.time}</span>`).join('')}</div>` : ''}`}
      </div>
    </section>
    <div class="side-col">
    <section class="glass card reveal free-card">
      <div class="row-between"><h2>Waktu kosong</h2><span class="muted small">${esc(wh.start)} - ${esc(wh.end)}</span></div>
      ${sel < t ? '<p class="muted small">Tanggal ini sudah lewat.</p>' : slots.length ? `
        <div class="slots">${slots.map((x) => `<div class="slot"><b>${x.start} - ${x.end}</b><span>${x.minutes >= 60 ? `${Math.floor(x.minutes / 60)} jam ${x.minutes % 60 ? `${x.minutes % 60} mnt` : ''}` : `${x.minutes} menit`}</span></div>`).join('')}</div>
        ${plan ? `
          <div class="plan">
            <p class="small"><b>Usulan penempatan tugas</b></p>
            ${plan.items.length ? plan.items.map((it) => `<div class="plan-row"><span class="event-time">${it.start}</span><span>${esc(it.title)}</span><small class="muted">${it.minutes} mnt</small></div>`).join('') : '<p class="muted small">Tidak ada tugas yang muat di waktu kosong.</p>'}
            ${plan.skipped ? `<p class="muted small">${plan.skipped} tugas tidak muat hari ini.</p>` : ''}
            <div class="row gap"><button class="btn sm pressable" data-action="plan-apply" ${plan.items.length ? '' : 'disabled'}>${icon('check', 16)}Masukkan ke jadwal</button><button class="btn btn-glass sm pressable" data-action="plan-cancel">Batal</button></div>
          </div>`
    : `<button class="btn btn-glass block pressable" data-action="plan-make" ${open.length ? '' : 'disabled'}>${icon('sparkle', 18)}Isi dengan tugas (${open.length})</button>
           <p class="muted small">Tulis durasi di nama tugas, misal "Desain banner (1j)" atau "(30m)". Tanpa durasi dianggap 45 menit.</p>`}`
    : '<p class="muted small">Tidak ada waktu kosong minimal 30 menit di jam kerja.</p>'}
    </section>
    <section class="glass card reveal">
      <h2>Tugas</h2>
      <form class="inline-form" data-form="task">
        <label class="sr-only" for="task-input">Tugas baru</label>
        <input id="task-input" name="text" class="input" placeholder="Misal: kirim proposal deadline jumat penting (1j)" autocomplete="off" required>
        <button class="icon-btn solid pressable" aria-label="Tambah tugas">${icon('plus')}</button>
      </form>
      <div class="tasks">${s.tasks.length ? sortTasks(s.tasks).map(taskRow).join('') : empty('Semua tugas beres.')}</div>
    </section>
    </div>
  </div>`;
}

function listPage(s, ui, kind) {
  const isStory = kind === 'story';
  const items = (isStory ? s.stories : s.notes).slice().sort((a, b) => b.updated - a.updated);
  const q = (ui.search[kind] || '').toLowerCase();
  const filtered = q ? items.filter((x) => (x.title + ' ' + x.body).toLowerCase().includes(q)) : items;
  return `
  <header class="page-head reveal">
    <div><p class="eyebrow">${items.length} ${isStory ? 'cerita' : 'catatan'}</p><h1>${isStory ? 'Cerita' : 'Catatan'}</h1></div>
    <button class="btn pressable" data-action="${isStory ? 'new-story' : 'new-note'}">${icon('plus', 18)}${isStory ? 'Cerita baru' : 'Catatan baru'}</button>
  </header>
  <label class="glass search reveal">${icon('search', 18)}<span class="sr-only">Cari</span>
    <input class="search-input" data-search="${kind}" value="${esc(ui.search[kind] || '')}" placeholder="Cari ${isStory ? 'cerita' : 'catatan'}..." autocomplete="off">
  </label>
  <div class="cards ${isStory ? 'stories' : ''}" data-stagger id="list-${kind}">
    ${filtered.length ? filtered.map((x) => `
      <button class="glass card item-card pressable" data-action="${isStory ? 'open-story' : 'open-note'}" data-id="${x.id}">
        ${!isStory && x.fromScan ? `<span class="pill pill-warm">${icon('scan', 13)} Hasil scan</span>` : ''}
        <b class="${isStory ? 'serif big' : ''}">${esc(x.title || 'Tanpa judul')}</b>
        <p class="${isStory ? 'serif' : ''}">${esc(excerpt(x.body, isStory ? 220 : 130))}</p>
        <small>${wordCount(x.body)} kata · ${ago(x.updated)}</small>
      </button>`).join('') : empty(q ? 'Tidak ditemukan.' : `Belum ada ${isStory ? 'cerita' : 'catatan'}.`, q ? '' : (isStory ? 'new-story' : 'new-note'), isStory ? 'Mulai menulis' : 'Buat catatan')}
  </div>`;
}

function scan(s, ui) {
  const sc = ui.scan;
  const left = sc.image
    ? `<div class="scan-preview ${sc.status === 'loading' ? 'is-scanning' : ''}">
        <img src="${sc.image}" alt="Foto tulisan tangan yang akan dirapikan">
        <span class="scan-line" aria-hidden="true"></span>
      </div>
      <div class="row gap">
        <button class="btn pressable" data-action="scan-run" ${sc.status === 'loading' ? 'disabled' : ''}>${icon('sparkle', 18)}${sc.status === 'loading' ? 'Merapikan...' : 'Rapikan dengan AI'}</button>
        <label class="btn btn-glass pressable">${icon('refresh', 18)}Ganti foto<input type="file" accept="image/*" class="sr-only" data-scan-file></label>
      </div>`
    : `<label class="dropzone pressable" data-drop>
        <input type="file" accept="image/*" capture="environment" class="sr-only" data-scan-file>
        <span class="bubble-orb big">${icon('camera', 30)}</span>
        <b>Ambil foto atau pilih gambar</b>
        <span class="muted">Catatan rapat, coretan ide, atau to-do list tulisan tangan. Bisa juga seret gambar ke sini.</span>
      </label>`;

  let right;
  if (sc.status === 'loading') {
    right = `<div class="skeleton"><span></span><span></span><span></span><span class="short"></span></div>`;
  } else if (sc.result) {
    const r = sc.result;
    right = `
      ${sc.demo ? `<p class="notice">${icon('sparkle', 16)} Mode demo. Jalankan server dengan API key agar tulisan dibaca langsung oleh AI.</p>` : ''}
      <h3 class="result-title">${esc(r.title)}</h3>
      ${r.summary ? `<p class="muted">${esc(r.summary)}</p>` : ''}
      ${(r.items || []).length ? `<div class="row-between scan-items-head"><p class="small muted">Poin yang terbaca. Jadikan tugas agar masuk daftar dan bisa ditempatkan ke waktu kosong.</p>
        <button class="btn btn-glass sm pressable" data-action="scan-tasks-all" ${(r.items || []).every((it) => it.added) ? 'disabled' : ''}>${icon('check', 16)}Semua jadi tugas</button></div>` : ''}
      <ul class="result-list">${(r.items || []).map((it, i) => `<li><span>${esc(it.text)}${it.priority ? ' <span class="pill pill-warm">Prioritas</span>' : ''}</span>
        <button class="btn btn-glass sm pressable" data-action="scan-task" data-index="${i}" ${it.added ? 'disabled' : ''}>${it.added ? 'Jadi tugas' : 'Jadikan tugas'}</button></li>`).join('')}</ul>
      ${(r.events || []).length ? `<div class="detected">${(r.events || []).map((e, i) => `
        <div class="detected-row">${icon('calendar', 18)}<span>Terdeteksi jadwal: <b>${esc(e.title)}</b>${e.date ? `, ${esc(fmtShort(e.date))}` : ''}${e.start ? ` pukul ${esc(e.start)}` : ''}</span>
        <button class="btn sm pressable" data-action="scan-add-event" data-index="${i}" ${e.added ? 'disabled' : ''}>${e.added ? 'Ditambahkan' : 'Tambahkan'}</button></div>`).join('')}</div>` : ''}
      <div class="row gap wrap">
        <button class="btn pressable" data-action="scan-save">${icon('note', 18)}Simpan sebagai catatan</button>
        <button class="btn btn-glass pressable" data-action="scan-copy">${icon('copy', 18)}Salin teks</button>
      </div>`;
  } else {
    right = `
      <ol class="steps">
        <li><span>1</span><div><b>Foto tulisanmu</b><small>Pastikan cahaya cukup dan tulisan terlihat jelas.</small></div></li>
        <li><span>2</span><div><b>AI membaca dan merapikan</b><small>Ejaan dirapikan, singkatan dilengkapi, poin disusun.</small></div></li>
        <li><span>3</span><div><b>Simpan atau jadikan jadwal</b><small>Tanggal dan jam yang terdeteksi bisa langsung masuk kalender.</small></div></li>
      </ol>`;
  }
  return `
  <header class="page-head reveal">
    <div><p class="eyebrow">Tulisan tangan menjadi teks rapi</p><h1>Scan Tulisan</h1></div>
    ${sc.image || sc.result ? `<button class="btn btn-glass pressable" data-action="scan-reset">${icon('refresh', 18)}Mulai ulang</button>` : ''}
  </header>
  <div class="grid-2 scan-grid">
    <section class="glass card reveal">${left}</section>
    <section class="glass card reveal" aria-live="polite"><h2>Hasil</h2>${right}</section>
  </div>`;
}

export const WIDGETS = { agenda: 'Agenda hari ini', tasks: 'Tugas', note: 'Catatan cepat', story: 'Editor cerita', pomodoro: 'Timer fokus' };

function widget(type, s, ui, idx) {
  const t = todayISO();
  if (type === 'agenda') {
    const ev = sortedEvents(s, t);
    return `<div class="w-scroll" data-lenis-prevent>${ev.length ? ev.map((e) => eventRow(e, true)).join('') : empty('Belum ada agenda.')}</div>
      <button class="btn btn-glass sm pressable" data-action="new-event">${icon('plus', 16)}Tambah</button>`;
  }
  if (type === 'tasks') {
    return `<form class="inline-form" data-form="task"><label class="sr-only" for="task-mt-${idx}">Tugas baru</label><input id="task-mt-${idx}" name="text" class="input" placeholder="Tugas baru..." autocomplete="off" required><button class="icon-btn solid pressable" aria-label="Tambah tugas">${icon('plus')}</button></form>
      <div class="w-scroll tasks" data-lenis-prevent>${sortTasks(s.tasks).map(taskRow).join('')}</div>`;
  }
  if (type === 'note' || type === 'story') {
    const isStory = type === 'story';
    const list = (isStory ? s.stories : s.notes).slice().sort((a, b) => b.updated - a.updated);
    const cur = list[0];
    if (!cur) return empty(`Belum ada ${isStory ? 'cerita' : 'catatan'}.`, isStory ? 'new-story' : 'new-note', 'Buat');
    return `<label class="sr-only" for="mt-t-${idx}">Judul</label>
      <input id="mt-t-${idx}" class="w-title ${isStory ? 'serif' : ''}" data-bind="${type}:${cur.id}:title" value="${esc(cur.title)}" placeholder="Judul">
      <label class="sr-only" for="mt-b-${idx}">Isi</label>
      <textarea id="mt-b-${idx}" class="w-body ${isStory ? 'serif' : ''}" data-bind="${type}:${cur.id}:body" data-lenis-prevent placeholder="Mulai menulis...">${esc(cur.body)}</textarea>
      <small class="muted" data-wc="${cur.id}">${wordCount(cur.body)} kata · tersimpan otomatis</small>`;
  }
  if (type === 'pomodoro') {
    const p = ui.pomo;
    const mm = String(Math.floor(p.remaining / 60)).padStart(2, '0');
    const ss = String(p.remaining % 60).padStart(2, '0');
    const pct = 1 - p.remaining / p.total;
    return `<div class="pomo">
      <div class="pomo-ring" style="--p:${pct}"><span class="pomo-time" data-pomo-time>${mm}:${ss}</span></div>
      <div class="row gap center">
        <button class="btn pressable" data-action="pomo-toggle">${icon(p.running ? 'pause' : 'play', 18)}${p.running ? 'Jeda' : 'Mulai'}</button>
        <button class="icon-btn pressable" data-action="pomo-reset" aria-label="Ulang timer">${icon('refresh')}</button>
      </div>
      <small class="muted">25 menit fokus, lalu istirahat 5 menit.</small></div>`;
  }
  return '';
}

function multitask(s, ui) {
  const n = ui.mtLayout;
  return `
  <header class="page-head reveal">
    <div><p class="eyebrow">Kerjakan beberapa hal sekaligus</p><h1>Multitasking</h1></div>
    <div class="segmented glass" role="group" aria-label="Jumlah panel">
      ${[1, 2, 3].map((k) => `<button class="seg pressable ${n === k ? 'on' : ''}" data-action="mt-layout" data-value="${k}" aria-pressed="${n === k}">${k} panel</button>`).join('')}
    </div>
  </header>
  <div class="mt-wrap" data-carousel>
  <div class="mt-grid cols-${n}" data-car-track data-stagger>
    ${ui.panels.slice(0, n).map((type, i) => `
      <section class="glass card mt-panel">
        <div class="mt-head">
          <label class="sr-only" for="mt-sel-${i}">Isi panel ${i + 1}</label>
          <select id="mt-sel-${i}" class="select" data-panel="${i}">
            ${Object.entries(WIDGETS).map(([k, l]) => `<option value="${k}" ${k === type ? 'selected' : ''}>${l}</option>`).join('')}
          </select>
        </div>
        <div class="mt-body">${widget(type, s, ui, i)}</div>
      </section>`).join('')}
  </div>
  <div class="mt-mobile-nav">${carNav('panel')}<div class="car-progress" aria-hidden="true"><span></span></div></div>
  </div>`;
}

export const THEMES = [
  ['auto', 'Otomatis', 'Ikuti sistem'],
  ['cream', 'Krem', 'Krem, blush, biru keabuan'],
  ['light', 'Langit', 'Biru langit dan putih'],
  ['dark', 'Gelap', 'Nyaman di malam hari'],
  ['paper', 'Kertas', 'Hangat untuk menulis'],
  ['sunset', 'Senja', 'Jingga hangat'],
  ['aurora', 'Aurora', 'Gelap penuh warna'],
];
const ACCENTS = [['dusty', 'Biru keabuan'], ['sky', 'Langit'], ['sage', 'Sage'], ['teal', 'Teal'], ['photo', 'Dari foto']];

function rangeCtl(key, label, val, min, max, unit = '%') {
  return `<label class="range-label" for="wr-${key}">${label} <output data-out="${key}">${val}${unit}</output></label>
    <input id="wr-${key}" type="range" min="${min}" max="${max}" step="1" value="${val}" class="range" data-wall-set="${key}">`;
}

function wallSettings(s, ui) {
  const w = s.settings.wall;
  let body;
  if (ui.wall.status === 'processing') {
    body = `<div class="wall-processing"><span class="spinner" aria-hidden="true"></span><div><b>Memproses foto...</b><small>Memisahkan objek utama dari latar. Semua diproses di perangkatmu.</small></div></div>`;
  } else if (!ui.wall.bg) {
    body = `<label class="dropzone compact pressable" data-drop="wall">
        <input type="file" accept="image/*" class="sr-only" data-wall-file>
        <span class="bubble-orb big">${icon('camera', 28)}</span>
        <b>Pilih foto</b>
        <span class="muted">Foto dengan orang atau objek yang jelas memberi efek kedalaman terbaik. Pakai foto asli, bukan screenshot layar kunci.</span>
      </label>`;
  } else {
    const seg = (key, val, label) => `<button class="seg pressable ${w[key] === val ? 'on' : ''}" data-action="wall-opt" data-key="${key}" data-value="${val}" aria-pressed="${w[key] === val}">${label}</button>`;
    body = `
    <div class="wall-editor">
      <div class="wall-phone">${wallHero(s, ui, true)}</div>
      <div class="wall-controls">
        ${!ui.wall.fg ? `<p class="notice">${icon('sparkle', 16)} ${esc(ui.wall.note || 'Objek utama tidak terdeteksi, jadi efek kedalaman belum aktif. Foto tetap dipakai sebagai latar.')}</p>` : ''}
        <div class="ctl-grid">
          <div>${rangeCtl('px', 'Geser kiri-kanan', w.px, 0, 100)}</div>
          <div>${rangeCtl('py', 'Geser atas-bawah', w.py, 0, 100)}</div>
          <div>${rangeCtl('zoom', 'Perbesar', w.zoom, 100, 200)}</div>
          <div>${rangeCtl('dim', 'Redupkan', w.dim, 0, 70)}</div>
        </div>
        <div class="ctl-row"><span class="ctl-label">Gaya jam</span><div class="segmented glass" role="group" aria-label="Gaya jam">${seg('clockStyle', 'glass', 'Kaca')}${seg('clockStyle', 'white', 'Putih')}${seg('clockStyle', 'accent', 'Aksen')}</div></div>
        <div class="ctl-row"><span class="ctl-label">Huruf</span><div class="segmented glass" role="group" aria-label="Huruf jam">${seg('clockFont', 'slim', 'Ramping')}${seg('clockFont', 'bold', 'Tegas')}${seg('clockFont', 'serif', 'Serif')}</div></div>
        <label class="toggle ${ui.wall.fg ? '' : 'disabled'}"><span><b>Efek kedalaman</b><small>Jam tampil di belakang objek foto</small></span><input type="checkbox" data-wall-set="depth" ${w.depth && ui.wall.fg ? 'checked' : ''} ${ui.wall.fg ? '' : 'disabled'}><i></i></label>
        <label class="toggle"><span><b>Pakai di semua halaman</b><small>Foto diburamkan di belakang kartu kaca</small></span><input type="checkbox" data-wall-set="all" ${w.all ? 'checked' : ''}><i></i></label>
        <div class="row gap wrap">
          <label class="btn btn-glass pressable">${icon('refresh', 18)}Ganti foto<input type="file" accept="image/*" class="sr-only" data-wall-file></label>
          <button class="btn btn-danger pressable" data-action="wall-remove">${icon('trash', 18)}Hapus foto</button>
        </div>
      </div>
    </div>`;
  }
  return `
  <section class="glass card reveal" id="foto-latar">
    <h2>Foto latar</h2>
    <p class="muted">Pasang fotomu sendiri. Objek utama dipisahkan otomatis sehingga jam tampil di belakangnya, seperti layar kunci iPhone.</p>
    ${body}
  </section>`;
}

function notifySettings(s, ui) {
  const n = s.settings.notify;
  const st = ui.notifyStatus || { key: 'off', text: 'Belum aktif' };
  const on = n.enabled && (st.key === 'push' || st.key === 'local');
  const cloud = ui.auth && ui.auth.mode === 'cloud';
  return `
  <section class="glass card reveal" id="pengingat">
    <div class="row-between"><h2>Pengingat & notifikasi</h2><span class="notif-state st-${st.key}">${icon('bell', 14)}${esc(st.text)}</span></div>
    <p class="muted">Muncul sebagai pop-up di laptop dan notifikasi di HP sesuai waktu pengingat tiap jadwal.</p>
    <div class="row gap wrap notif-actions">
      ${on
    ? `<button class="btn btn-glass pressable" data-action="notify-test">${icon('bell', 18)}Kirim tes</button>
         <button class="btn btn-glass pressable" data-action="notify-off">Matikan</button>`
    : `<button class="btn pressable" data-action="notify-on" ${st.key === 'unsupported' ? 'disabled' : ''}>${icon('bell', 18)}Aktifkan notifikasi</button>`}
    </div>
    ${cloud && !ui.pushConfigured ? '<p class="notice">Notifikasi saat Lembar tertutup belum disiapkan (VITE_VAPID_PUBLIC_KEY di .env). Pop-up saat Lembar terbuka tetap berfungsi.</p>' : ''}
    ${!cloud ? '<p class="muted small">Mode tamu: pengingat hanya muncul saat Lembar terbuka. Masuk dengan akun agar pengingat tetap datang saat aplikasi tertutup.</p>' : ''}

    <div class="notif-grid">
      <div>
        <span class="ctl-label">Pengingat bawaan untuk jadwal baru</span>
        <div class="chips rem-chips">${REMINDER_OPTIONS.map(([m, l]) => `<label class="chip rem"><input type="checkbox" data-notify-default value="${m}" ${n.defaults.includes(m) ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
      </div>
      <div>
        <label class="toggle"><span><b>Rangkuman pagi</b><small>Daftar agenda hari ini</small></span><input type="checkbox" data-notify="morning" ${n.morning ? 'checked' : ''}><i></i></label>
        <label class="field morning-time"><span>Jam rangkuman</span><input class="input" type="time" data-notify="morningTime" value="${esc(n.morningTime)}"></label>
        <label class="toggle"><span><b>Agenda terlambat</b><small>Ingatkan bila belum dicentang setelah selesai</small></span><input type="checkbox" data-notify="overdue" ${n.overdue ? 'checked' : ''}><i></i></label>
      </div>
    </div>
    <p class="muted small">Di iPhone: buka Lembar di Safari, ketuk Share lalu Add to Home Screen, buka dari layar utama, kemudian aktifkan notifikasi di sini. Di Android dan laptop, cukup izinkan notifikasi di browser.</p>
  </section>`;
}

function gcalSettings(s, ui) {
  const g = s.settings.gcal || {};
  const st = ui.gcal || {};
  let body;
  if (!st.configured) {
    body = `<p class="notice">${icon('sparkle', 16)} Isi <code>VITE_GOOGLE_CLIENT_ID</code> di file .env lalu build ulang untuk mengaktifkan fitur ini. Langkah lengkapnya ada di README bagian Google Calendar.</p>`;
  } else if (!g.connected) {
    body = `<p class="muted">Agenda di Google Calendar akan tampil di Lembar, dan agenda yang kamu buat di Lembar ikut masuk ke Google Calendar. Rapat dari klien atau rekan kerja tidak perlu dicatat dua kali.</p>
      <button class="btn pressable" data-action="gcal-connect" ${st.busy ? 'disabled' : ''}>${icon('calendar', 18)}${st.busy ? 'Menghubungkan...' : 'Sambungkan Google Calendar'}</button>
      ${ui.auth && ui.auth.mode !== 'cloud' ? '<p class="muted small">Mode tamu: izin Google berlaku sekitar 1 jam, setelah itu klik "Sinkronkan sekarang" lagi. Masuk dengan akun agar sinkron berjalan otomatis.</p>' : ''}`;
  } else {
    body = `<div class="gcal-state"><span class="dot-ok"></span><span>Terhubung${g.email ? ` ke <b>${esc(g.email)}</b>` : ''}${g.lastSync ? ` · terakhir sinkron ${new Date(g.lastSync).toLocaleString('id-ID', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}</span></div>
      ${st.error ? `<p class="notice warn small">${esc(st.error)}</p>` : ''}
      <label class="toggle"><span><b>Kirim agenda Lembar ke Google Calendar</b><small>Agenda baru dan perubahan di Lembar ikut tersimpan di Google Calendar utama</small></span><input type="checkbox" data-pref="gcal.push" ${g.push !== false ? 'checked' : ''}><i></i></label>
      <div class="row gap wrap"><button class="btn pressable" data-action="gcal-sync" ${st.busy ? 'disabled' : ''}>${icon('refresh', 18)}${st.busy ? 'Menyinkronkan...' : 'Sinkronkan sekarang'}</button>
      <button class="btn btn-glass pressable" data-action="gcal-disconnect">Putuskan</button></div>
      <p class="muted small">Sinkron otomatis setiap 5 menit saat Lembar terbuka, mencakup 2 minggu ke belakang sampai 3 bulan ke depan.</p>`;
  }
  return `
  <section class="glass card reveal" id="gcal">
    <h2>Google Calendar</h2>
    ${body}
  </section>`;
}

function dayPrefs(s) {
  const wh = s.settings.workHours || { start: '08:00', end: '17:00' };
  const pr = s.settings.prayer || { enabled: false, city: 'Jakarta', notify: false };
  const today = todayISO();
  const times = pr.enabled ? prayerTimes(today, pr.city) : [];
  return `
  <section class="glass card reveal">
    <h2>Jam kerja & waktu salat</h2>
    <p class="muted">Dipakai fitur Waktu Kosong untuk mencari celah dan menempatkan tugas.</p>
    <div class="row gap wrap day-prefs">
      <label class="field"><span>Mulai kerja</span><input class="input" type="time" data-pref="workHours.start" value="${esc(wh.start)}"></label>
      <label class="field"><span>Selesai kerja</span><input class="input" type="time" data-pref="workHours.end" value="${esc(wh.end)}"></label>
    </div>
    <label class="toggle"><span><b>Tampilkan waktu salat</b><small>Muncul di jadwal, dihindari saat mengisi waktu kosong, dan memberi peringatan bila agenda bertabrakan</small></span><input type="checkbox" data-pref="prayer.enabled" ${pr.enabled ? 'checked' : ''}><i></i></label>
    ${pr.enabled ? `
      <div class="row gap wrap day-prefs">
        <label class="field"><span>Kota</span><select class="select" data-pref="prayer.city">${CITIES.map(([n]) => `<option ${n === pr.city ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      </div>
      <div class="prayer-strip">${times.map((p) => `<span>${p.label} ${p.time}</span>`).join('')}</div>
      <label class="toggle"><span><b>Ingatkan saat masuk waktu salat</b><small>Lewat notifikasi Lembar</small></span><input type="checkbox" data-pref="prayer.notify" ${pr.notify ? 'checked' : ''}><i></i></label>
      <p class="muted small">Perhitungan memakai standar Kemenag (Subuh 20°, Isya 18°). Bisa berbeda 1 sampai 2 menit dari jadwal masjid setempat.</p>` : ''}
  </section>`;
}

function accountSettings(s, ui) {
  const cloud = ui.auth && ui.auth.mode === 'cloud';
  const name = s.settings.name || 'Pengguna';
  return `
  <section class="glass card reveal account-card">
    <h2>Akun</h2>
    <div class="account">
      <span class="avatar big">${esc(name[0].toUpperCase())}</span>
      <div class="account-info">
        <b>${esc(name)}</b>
        <span class="muted">${cloud ? esc(ui.auth.user.email) : 'Mode tamu: data hanya tersimpan di perangkat ini'}</span>
        ${cloud ? `<span class="sync-pill sync-${ui.syncStatus}" data-sync>${esc(SYNC_LABEL[ui.syncStatus] || 'Tersinkron')}</span>` : ''}
      </div>
      <div class="row gap wrap account-actions">
        ${cloud ? '' : `<a class="btn pressable" href="./login.html">${icon('sparkle', 18)}Masuk atau daftar</a>`}
        <button class="btn btn-glass pressable" data-action="sign-out">${icon('logout', 18)}${cloud ? 'Keluar' : 'Keluar dari mode tamu'}</button>
      </div>
    </div>
    ${cloud ? '' : '<p class="muted small">Setelah masuk pertama kali, data di perangkat ini otomatis dipindahkan ke akunmu sehingga bisa dibuka di HP dan laptop.</p>'}
  </section>`;
}

function pengaturan(s, ui) {
  const st = s.settings;
  return `
  <header class="page-head reveal"><div><p class="eyebrow">Atur sesuai seleramu</p><h1>Pengaturan</h1></div></header>
  ${accountSettings(s, ui)}
  ${notifySettings(s, ui)}
  ${gcalSettings(s, ui)}
  ${dayPrefs(s)}
  ${wallSettings(s, ui)}

  <section class="glass card reveal">
    <h2>Latar & tema</h2>
    <p class="muted">Pilih suasana latar aplikasi.</p>
    <div class="theme-grid">
      ${THEMES.map(([k, l, d]) => `
        <button class="theme-opt pressable ${st.theme === k ? 'on' : ''}" data-action="set-theme" data-value="${k}" aria-pressed="${st.theme === k}">
          <span class="theme-swatch sw-${k}" aria-hidden="true"><i></i><i></i><i></i><em></em></span>
          <b>${l}</b><small>${d}</small>
        </button>`).join('')}
    </div>
  </section>

  <section class="glass card reveal">
    <h2>Liquid Glass</h2>
    <p class="muted">Atur kebeningan kaca pada navigasi, tombol, dan kartu.</p>
    <div class="glass-settings">
      <div class="glass-controls">
        <div class="segmented glass" role="group" aria-label="Mode kaca">
          <button class="seg pressable ${st.glassMode === 'clear' ? 'on' : ''}" data-action="set-glass" data-value="clear" aria-pressed="${st.glassMode === 'clear'}">Bening (Clear)</button>
          <button class="seg pressable ${st.glassMode === 'tinted' ? 'on' : ''}" data-action="set-glass" data-value="tinted" aria-pressed="${st.glassMode === 'tinted'}">Buram (Tinted)</button>
        </div>
        <label class="range-label" for="glass-level">Tingkat buram <output id="glass-out">${st.glassLevel}%</output></label>
        <input id="glass-level" type="range" min="0" max="100" step="1" value="${st.glassLevel}" class="range" data-setting="glassLevel">
        <div class="range-ends"><span>Bening</span><span>Buram</span></div>
      </div>
      <div class="glass-preview" aria-hidden="true">
        <span class="gp-shape s1"></span><span class="gp-shape s2"></span><span class="gp-shape s3"></span>
        <span class="gp-text">Teks di belakang kaca</span>
        <div class="glass gp-pill"><span class="bubble-orb">${icon('sparkle', 22)}</span><div><b>Pratinjau kaca</b><small>Gerakkan kursor di atas kaca</small></div></div>
      </div>
    </div>
  </section>

  <div class="grid-2">
    <section class="glass card reveal">
      <h2>Warna aksen</h2>
      <div class="accent-row">
        ${ACCENTS.filter(([k]) => k !== 'photo' || st.wall.accent).map(([k, l]) => `<button class="accent-opt pressable ${st.accent === k ? 'on' : ''}" data-action="set-accent" data-value="${k}" aria-pressed="${st.accent === k}"><span class="acc acc-${k}" ${k === 'photo' && st.wall.accent ? `style="background:hsl(${st.wall.accent.h} ${st.wall.accent.s}% 45%)"` : ''}></span>${l}</button>`).join('')}
      </div>
    </section>
    <section class="glass card reveal">
      <h2>Gerak & animasi</h2>
      <label class="toggle"><span><b>Smooth scroll</b><small>Gulir halus dengan Lenis</small></span><input type="checkbox" data-setting="smooth" ${st.smooth ? 'checked' : ''}><i></i></label>
      <label class="toggle"><span><b>Kurangi gerakan</b><small>Matikan animasi besar</small></span><input type="checkbox" data-setting="reduceMotion" ${st.reduceMotion ? 'checked' : ''}><i></i></label>
    </section>
  </div>

  <section class="glass card reveal">
    <h2>Profil & data</h2>
    <div class="profile-row">
      <label class="field"><span>Nama panggilan</span><input class="input" data-setting="name" value="${esc(st.name)}" maxlength="30"></label>
      <div class="row gap wrap">
        <button class="btn btn-glass pressable" data-action="export">${icon('download', 18)}Unduh data (JSON)</button>
        <button class="btn btn-glass pressable" data-action="copy-data">${icon('copy', 18)}Salin data</button>
        <button class="btn btn-danger pressable" data-action="reset">${icon('trash', 18)}Reset semua data</button>
      </div>
    </div>
    <p class="muted small">Data tersimpan di perangkat ini. Sinkronisasi antar perangkat bisa ditambahkan dengan database (misalnya Supabase).</p>
  </section>`;
}

export function page(r, s, ui) {
  switch (r) {
    case 'jadwal': return jadwal(s, ui);
    case 'catatan': return listPage(s, ui, 'note');
    case 'cerita': return listPage(s, ui, 'story');
    case 'scan': return scan(s, ui);
    case 'multitask': return multitask(s, ui);
    case 'pengaturan': return pengaturan(s, ui);
    default: return beranda(s, ui);
  }
}

/* Overlay */
export function editorSheet(kind, item) {
  const isStory = kind === 'story';
  return `
  <div class="sheet editor-sheet ${isStory ? 'story-mode' : ''}" role="dialog" aria-modal="true" aria-label="${isStory ? 'Editor cerita' : 'Editor catatan'}">
    <div class="sheet-bar glass">
      <button class="icon-btn pressable" data-action="close-overlay" aria-label="Tutup">${icon('back')}</button>
      <span class="pill ${isStory ? 'pill-warm' : 'pill-accent'}">${isStory ? 'Cerita' : 'Catatan'}</span>
      <span class="muted small" data-editor-wc>${wordCount(item.body)} kata · tersimpan</span>
      <button class="icon-btn pressable ghost" data-action="delete-item" data-kind="${kind}" data-id="${item.id}" aria-label="Hapus">${icon('trash')}</button>
      <button class="btn sm pressable" data-action="close-overlay">Selesai</button>
    </div>
    <div class="editor" data-lenis-prevent>
      <label class="sr-only" for="ed-title">Judul</label>
      <input id="ed-title" class="ed-title ${isStory ? 'serif' : ''}" data-edit="title" value="${esc(item.title)}" placeholder="${isStory ? 'Judul cerita' : 'Judul catatan'}">
      <label class="sr-only" for="ed-body">Isi</label>
      <textarea id="ed-body" class="ed-body ${isStory ? 'serif' : ''}" data-edit="body" placeholder="${isStory ? 'Mulai ceritamu di sini...' : 'Tulis catatan...'}">${esc(item.body)}</textarea>
    </div>
  </div>`;
}

export function attendeeList(list) {
  if (!list.length) return '<p class="muted small att-empty">Belum ada peserta. Tambahkan email anggota tim agar undangan dan pengingat sampai ke mereka.</p>';
  return `<ul class="att-list">${list.map((a) => `
    <li class="att"><span class="att-avatar" aria-hidden="true">${esc(a.email[0].toUpperCase())}</span><span class="att-email">${esc(a.email)}</span>
      <button type="button" class="icon-btn sm ghost pressable" data-action="att-remove" data-email="${esc(a.email)}" aria-label="Hapus peserta ${esc(a.email)}">${icon('close', 16)}</button></li>`).join('')}</ul>`;
}

export function eventSheet(date, ev = null, opts = {}) {
  const e = ev || { title: '', date, start: '09:00', end: '10:00', cat: 'kerja', attendees: [], reminders: opts.defaultReminders || [10] };
  const editing = !!ev;
  const g = e.source === 'google';
  const r = (e.repeat && e.repeat.freq) || '';
  return `
  <div class="sheet form-sheet event-sheet glass" role="dialog" aria-modal="true" aria-labelledby="ev-h">
    <span class="grabber" aria-hidden="true"></span>
    <div class="row-between"><h2 id="ev-h">${editing ? 'Edit jadwal' : 'Jadwal baru'}</h2><button type="button" class="icon-btn pressable" data-action="close-overlay" aria-label="Tutup">${icon('close')}</button></div>
    <form data-form="event" class="form" ${editing ? `data-id="${ev.id}"` : ''} novalidate>
      <label class="field"><span>Judul</span><input class="input" name="title" required maxlength="200" value="${esc(e.title)}" placeholder="Contoh: Meeting mingguan" autocomplete="off"></label>
      ${g ? `<p class="notice small">${icon('calendar', 16)} Agenda dari Google Calendar${e.gcalCal ? ` (${esc(e.gcalCal)})` : ''}. Perubahan judul dan waktu dikirim kembali ke Google.</p>` : ''}
      <label class="field"><span>${r ? 'Mulai tanggal' : 'Tanggal'}</span><input class="input" type="date" name="date" value="${esc(e.date)}" required></label>
      <div class="row gap">
        <label class="field"><span>Mulai</span><input class="input" type="time" name="start" value="${esc(e.start)}" required></label>
        <label class="field"><span>Selesai</span><input class="input" type="time" name="end" value="${esc(e.end)}" required></label>
      </div>
      <p class="clash small" data-clash role="status"></p>
      ${g ? '' : `<div class="row gap repeat-row">
        <label class="field"><span>Ulangi</span><select class="select" name="repeat" data-repeat>${REPEAT_OPTIONS.map(([k, l]) => `<option value="${k}" ${k === r ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="field until-field" ${r ? '' : 'hidden'}><span>Sampai (opsional)</span><input class="input" type="date" name="until" value="${esc((e.repeat && e.repeat.until) || '')}"></label>
      </div>`}
      <fieldset class="field"><legend>Kategori</legend>
        <div class="chips">${Object.entries(CATS).map(([k, c]) => `<label class="chip ${c.cls}"><input type="radio" name="cat" value="${k}" ${e.cat === k ? 'checked' : ''}><span>${c.label}</span></label>`).join('')}</div>
      </fieldset>

      <fieldset class="field">
        <legend>Pengingat</legend>
        <div class="chips rem-chips">${REMINDER_OPTIONS.map(([m, l]) => `<label class="chip rem"><input type="checkbox" name="rem" value="${m}" ${(e.reminders || []).includes(m) ? 'checked' : ''}><span>${icon('bell', 14)}${l}</span></label>`).join('')}</div>
      </fieldset>

      ${g ? '' : `<fieldset class="field attendees">
        <legend>Peserta</legend>
        <div class="att-add">
          <label class="sr-only" for="att-input">Email peserta</label>
          <input class="input" id="att-input" type="email" inputmode="email" placeholder="email@contoh.com, pisahkan dengan koma" autocomplete="off" data-att-input>
          <button type="button" class="btn btn-glass sm pressable" data-action="att-add">${icon('plus', 16)}Tambah</button>
        </div>
        <p class="att-msg small" role="alert"></p>
        <div data-att-list>${attendeeList(e.attendees || [])}</div>
        ${opts.cloud
    ? `<label class="check-line"><input type="checkbox" name="notify" ${opts.notifyDefault ? 'checked' : ''}><span>${editing && ev.invitedAt ? 'Kirim pembaruan ke peserta lewat email' : 'Kirim undangan ke peserta lewat email'}</span></label>`
    : '<p class="muted small">Masuk dengan akun agar undangan email terkirim ke peserta.</p>'}
      </fieldset>`}

      <p class="form-msg" role="alert"></p>
      <div class="row gap sheet-actions">
        ${editing && r && opts.occDate ? `<button type="button" class="btn btn-danger pressable" data-action="delete-occ" data-id="${ev.id}" data-date="${opts.occDate}">${icon('trash', 18)}Hapus tanggal ini</button>` : ''}
        ${editing ? `<button type="button" class="btn btn-danger pressable" data-action="delete-event" data-id="${ev.id}">${icon('trash', 18)}${r ? 'Hapus semua' : 'Hapus'}</button>` : ''}
        <button class="btn block pressable" type="submit">${icon('check', 18)}${editing ? 'Simpan perubahan' : 'Simpan jadwal'}</button>
      </div>
    </form>
  </div>`;
}

export function subList(subs) {
  if (!subs.length) return '<p class="muted small">Belum ada sub-tugas.</p>';
  return subs.map((x, i) => `
    <div class="sub-row ${x.done ? 'is-done' : ''}">
      <button type="button" class="check sm pressable ${x.done ? 'on' : ''}" data-action="sub-toggle" data-index="${i}" aria-pressed="${!!x.done}" aria-label="Tandai sub-tugas: ${esc(x.text)}">${icon('check', 14)}</button>
      <input class="input sub-input" value="${esc(x.text)}" data-sub-edit="${i}" aria-label="Sub-tugas ${i + 1}">
      <button type="button" class="icon-btn sm ghost pressable" data-action="sub-remove" data-index="${i}" aria-label="Hapus sub-tugas">${icon('close', 15)}</button>
    </div>`).join('');
}

export function taskSheet(t) {
  return `
  <div class="sheet form-sheet task-sheet glass" role="dialog" aria-modal="true" aria-labelledby="tk-h">
    <span class="grabber" aria-hidden="true"></span>
    <div class="row-between"><h2 id="tk-h">Ubah tugas</h2><button type="button" class="icon-btn pressable" data-action="close-overlay" aria-label="Tutup">${icon('close')}</button></div>
    <form data-form="task-edit" class="form" novalidate>
      <label class="field"><span>Tugas</span><input class="input" name="text" maxlength="500" value="${esc(t.text)}" required autocomplete="off"></label>
      <p class="muted small">Tambahkan durasi di akhir nama, misal "(30m)" atau "(1j)", agar Isi Waktu Kosong tahu lamanya.</p>
      <div class="row gap">
        <label class="field"><span>Tenggat</span><input class="input" type="date" name="due" value="${esc(t.due || '')}"></label>
      </div>
      <fieldset class="field"><legend>Prioritas</legend>
        <div class="chips">
          <label class="chip"><input type="radio" name="prio" value="" ${!t.prio ? 'checked' : ''}><span>Tanpa</span></label>
          ${PRIOS.map(([k, l]) => `<label class="chip prio-chip p-${k}"><input type="radio" name="prio" value="${k}" ${t.prio === k ? 'checked' : ''}><span>${icon('flag', 13)}${l}</span></label>`).join('')}
        </div>
      </fieldset>
      <fieldset class="field"><legend>Sub-tugas</legend>
        <div data-sub-list>${subList(t.subs || [])}</div>
        <div class="att-add">
          <label class="sr-only" for="sub-new">Sub-tugas baru</label>
          <input class="input" id="sub-new" placeholder="Tambah sub-tugas, lalu Enter" autocomplete="off" data-sub-input>
          <button type="button" class="btn btn-glass sm pressable" data-action="sub-add">${icon('plus', 16)}Tambah</button>
        </div>
      </fieldset>
      <p class="form-msg" role="alert"></p>
      <div class="row gap sheet-actions">
        <button type="button" class="btn btn-danger pressable" data-action="delete-task" data-id="${t.id}">${icon('trash', 18)}Hapus</button>
        <button class="btn block pressable" type="submit">${icon('check', 18)}Simpan tugas</button>
      </div>
    </form>
  </div>`;
}

export function reviewSheet(r) {
  return `
  <div class="sheet form-sheet review-sheet glass" role="dialog" aria-modal="true" aria-labelledby="rv-h">
    <span class="grabber" aria-hidden="true"></span>
    <div class="row-between"><div><p class="eyebrow">${esc(r.title.replace('Tinjauan minggu ', ''))}</p><h2 id="rv-h">Tinjauan minggu lalu</h2></div><button type="button" class="icon-btn pressable" data-action="close-overlay" aria-label="Tutup">${icon('close')}</button></div>
    <div class="review-stats">${r.stats.map(([l, v]) => `<div><b>${esc(v)}</b><small>${esc(l)}</small></div>`).join('')}</div>
    <h3>Saran untuk minggu ini</h3>
    <ul class="review-tips">${r.tips.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
    <div class="row gap sheet-actions">
      <button class="btn block pressable" data-action="review-save">${icon('pen', 18)}Simpan sebagai cerita dan tulis rencana</button>
    </div>
  </div>`;
}

export function menuSheet(type) {
  const items = type === 'create'
    ? [['open-quick', 'Tulis cepat', 'sparkle'], ['new-event', 'Jadwal', 'calendar'], ['new-note', 'Catatan', 'note'], ['new-story', 'Cerita', 'pen'], ['#scan', 'Scan tulisan', 'scan']]
    : [['#cerita', 'Cerita', 'pen'], ['#scan', 'Scan Tulisan', 'scan'], ['#multitask', 'Multitasking', 'columns'], ['#pengaturan', 'Pengaturan', 'settings']];
  return `
  <div class="sheet menu-sheet glass" role="dialog" aria-modal="true" aria-label="${type === 'create' ? 'Buat baru' : 'Menu lainnya'}">
    <span class="grabber" aria-hidden="true"></span>
    <h2>${type === 'create' ? 'Buat baru' : 'Lainnya'}</h2>
    <div class="menu-grid">
      ${items.map(([a, l, i]) => a.startsWith('#')
    ? `<a class="bubble pressable" href="${a}" data-action="close-overlay-nav"><span class="bubble-orb">${icon(i, 24)}</span><span>${l}</span></a>`
    : `<button class="bubble pressable" data-action="${a}"><span class="bubble-orb">${icon(i, 24)}</span><span>${l}</span></button>`).join('')}
    </div>
  </div>`;
}
