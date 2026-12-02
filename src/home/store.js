// Data lokal di localStorage. Sinkron ke Supabase ada di db/sync.js.
const KEY = 'lembar:v1';

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16); }));

export function toISO(d) {
  const z = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}

export function addDays(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + n);
  return toISO(dt);
}

export const todayISO = () => toISO(new Date());

function seed() {
  const t = todayISO();
  const now = Date.now();
  return {
    settings: {
      name: 'Jali',
      theme: 'cream', // cream | auto | light | dark | paper | sunset | aurora
      glassMode: 'tinted', // clear | tinted
      glassLevel: 68, // 0 - 100
      accent: 'dusty', // dusty | sky | sage | teal | photo
      smooth: true,
      reduceMotion: false,
      notify: { enabled: false, defaults: [10], morning: true, morningTime: '07:00', overdue: true },
      workHours: { start: '08:00', end: '17:00' },
      prayer: { enabled: false, city: 'Jakarta', notify: false },
      gcal: { connected: false, email: '', push: true, lastSync: 0 },
      review: { notify: true, seen: '' },
      wall: {
        has: false, hasFg: false, depth: true, all: true,
        px: 50, py: 35, zoom: 100, dim: 22,
        clockStyle: 'glass', // glass | white | accent
        clockFont: 'slim', // slim | bold | serif
        accent: null, // { h, s } dari foto
      },
    },
    events: [
      { id: uid(), title: 'Meeting tim marketing', date: t, start: '09:00', end: '10:00', cat: 'kerja', done: false, reminders: [10], repeat: { freq: 'weekly' } },
      { id: uid(), title: 'Review konten agency', date: t, start: '13:00', end: '14:00', cat: 'prioritas', done: false, reminders: [30, 10] },
      { id: uid(), title: 'Menulis cerita: Bab 3', date: t, start: '16:00', end: '17:00', cat: 'personal', done: false },
      { id: uid(), title: 'Kunjungan ke toko', date: addDays(t, 1), start: '15:00', end: '16:00', cat: 'kerja', done: false },
    ],
    tasks: [
      { id: uid(), text: 'Draf caption Instagram', done: true, doneAt: now - 3600000, created: now - 86400000 * 2 },
      { id: uid(), text: 'Cek budget iklan minggu depan (30m)', done: false, due: addDays(t, 2), prio: 'sedang', created: now - 86400000 },
      { id: uid(), text: 'Balas email penting', done: false, due: t, prio: 'tinggi', created: now - 86400000 * 9, subs: [{ id: uid(), text: 'Email agency', done: true }, { id: uid(), text: 'Email klien', done: false }] },
    ],
    notes: [
      {
        id: uid(), title: 'Ide konten Desember',
        body: 'Series behind the scene proses jahit.\nTips memilih kain untuk acara formal.\nKolaborasi dengan kreator lokal.',
        updated: now - 1000 * 60 * 40, fromScan: false,
      },
      {
        id: uid(), title: 'Notulen rapat',
        body: '- Konten Desember: behind the scene dan tips memilih kain\n- Cek budget iklan minggu depan\n- Kunjungan ke toko, Kamis pukul 15:00',
        updated: now - 1000 * 60 * 60 * 5, fromScan: true,
      },
    ],
    stories: [
      {
        id: uid(), title: 'Jahitan Pertama',
        body: 'Pagi itu toko masih sepi. Aroma kain wol baru memenuhi ruangan, bercampur dengan bunyi gunting yang beradu pelan di meja potong.\n\nIa menatap pola di depannya lama sekali. Satu sentimeter saja meleset, pikirnya, dan semuanya harus diulang dari awal.\n\nDi luar, hujan mulai turun.',
        updated: now - 1000 * 60 * 60 * 26,
      },
    ],
  };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const data = JSON.parse(raw);
      const base = seed();
      const st = { ...base.settings, ...(data.settings || {}) };
      st.wall = { ...base.settings.wall, ...((data.settings || {}).wall || {}) };
      st.notify = { ...base.settings.notify, ...((data.settings || {}).notify || {}) };
      st.workHours = { ...base.settings.workHours, ...((data.settings || {}).workHours || {}) };
      st.prayer = { ...base.settings.prayer, ...((data.settings || {}).prayer || {}) };
      st.gcal = { ...base.settings.gcal, ...((data.settings || {}).gcal || {}) };
      st.review = { ...base.settings.review, ...((data.settings || {}).review || {}) };
      return { ...base, ...data, settings: st };
    }
  } catch (e) { /* storage tidak tersedia */ }
  return seed();
}

let timer = null;
export const store = {
  state: load(),
  onChange: null, // diisi oleh sinkronisasi cloud
  save(immediate = false) {
    clearTimeout(timer);
    if (this.onChange) this.onChange();
    const write = () => {
      try { localStorage.setItem(KEY, JSON.stringify(this.state)); } catch (e) { /* abaikan */ }
    };
    if (immediate) write(); else timer = setTimeout(write, 250);
  },
  reset() {
    try { localStorage.removeItem(KEY); } catch (e) { /* abaikan */ }
    this.state = seed();
    this.save(true);
  },
  // Hapus semua data di perangkat ini (dipakai saat keluar dari akun)
  clearLocal() {
    try { localStorage.removeItem(KEY); } catch (e) { /* abaikan */ }
  },
};

export const wordCount = (s = '') => (s.trim() ? s.trim().split(/\s+/).length : 0);
