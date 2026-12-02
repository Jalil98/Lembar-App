// Sinkron data lokal ke Supabase. Simpan lokal dulu, kirim yang berubah saja.
import * as repo from './repo.js';

const isUUID = (s) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(s));
const newId = () => crypto.randomUUID();
const sig = (c, x) => JSON.stringify(repo.MAP[c].toDb(x, ''));
// event dari Google tidak ikut dikirim ke database
const local = (c, list) => (c === 'events' ? list.filter((x) => x.source !== 'google') : list);

export const sync = {
  enabled: false,
  uid: null,
  store: null,
  snap: {},
  settingsSig: '',
  timer: null,
  busy: false,
  again: false,
  status: 'offline', // offline | syncing | pending | synced | error
  lastError: null,
  listeners: new Set(),

  onStatus(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
  setStatus(s) { this.status = s; this.listeners.forEach((f) => f(s)); },

  snapshot() {
    const st = this.store.state;
    this.snap = {};
    repo.COLLECTIONS.forEach((c) => { this.snap[c] = new Map(local(c, st[c]).map((x) => [x.id, sig(c, x)])); });
    this.settingsSig = JSON.stringify(st.settings);
  },

  // Dipanggil sekali setelah login berhasil
  async start(user, store) {
    this.uid = user.id;
    this.store = store;
    this.enabled = true;
    this.setStatus('syncing');
    const [profile, cloud] = await Promise.all([repo.fetchProfile(user.id), repo.fetchAll()]);
    const st = store.state;
    const cloudEmpty = repo.COLLECTIONS.every((c) => !cloud[c].length);
    const firstTime = !(profile && profile.settings && profile.settings.cloudSynced);

    if (cloudEmpty && firstTime) {
      // Akun baru: data di perangkat (mode tamu atau contoh awal) diunggah ke akun
      repo.COLLECTIONS.forEach((c) => { local(c, st[c]).forEach((x) => { if (!isUUID(x.id)) x.id = newId(); }); this.snap[c] = new Map(); });
      this.settingsSig = '';
      if (profile && profile.display_name) st.settings.name = profile.display_name;
    } else {
      // Akun lama: data cloud menjadi acuan
      repo.COLLECTIONS.forEach((c) => { st[c] = c === 'events' ? [...cloud[c], ...st[c].filter((x) => x.source === 'google')] : cloud[c]; });
      if (profile && profile.settings && Object.keys(profile.settings).length) {
        const cs = profile.settings;
        st.settings = { ...st.settings, ...cs, wall: { ...st.settings.wall, ...(cs.wall || {}) }, notify: { ...st.settings.notify, ...(cs.notify || {}) }, workHours: { ...st.settings.workHours, ...(cs.workHours || {}) }, prayer: { ...st.settings.prayer, ...(cs.prayer || {}) }, gcal: { ...st.settings.gcal, ...(cs.gcal || {}) } };
      }
      if (profile && profile.display_name) st.settings.name = profile.display_name;
      this.snapshot();
      this.settingsSig = '';
    }
    st.settings.cloudSynced = true;
    store.save(true);
    await this.push();
    window.addEventListener('online', () => this.schedule());
    return { isNew: cloudEmpty && firstTime };
  },

  schedule(delay = 900) {
    if (!this.enabled) return;
    clearTimeout(this.timer);
    this.setStatus('pending');
    this.timer = setTimeout(() => this.push(), delay);
  },

  async push() {
    if (!this.enabled) return;
    if (this.busy) { this.again = true; return; }
    if (!navigator.onLine) { this.setStatus('error'); return; }
    this.busy = true;
    this.setStatus('syncing');
    try {
      const st = this.store.state;
      for (const c of repo.COLLECTIONS) {
        const prev = this.snap[c] || new Map();
        const now = new Map();
        const changed = [];
        for (const x of local(c, st[c])) {
          if (!isUUID(x.id)) x.id = newId();
          const s = sig(c, x);
          now.set(x.id, s);
          if (prev.get(x.id) !== s) changed.push(x);
        }
        const removed = [...prev.keys()].filter((id) => !now.has(id));
        await repo.upsert(c, changed, this.uid);
        await repo.remove(c, removed);
        this.snap[c] = now;
      }
      const ss = JSON.stringify(st.settings);
      if (ss !== this.settingsSig) {
        await repo.saveProfile(this.uid, { displayName: st.settings.name, settings: st.settings, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone });
        this.settingsSig = ss;
      }
      this.lastError = null;
      this.setStatus('synced');
    } catch (e) {
      console.error('Sinkronisasi gagal', e);
      // Kolom belum ada di database: migrasi SQL terbaru belum dijalankan
      this.lastError = (e && (e.code === 'PGRST204' || e.code === '42703')) ? 'migration' : 'other';
      this.setStatus('error');
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.push(), 8000);
    } finally {
      this.busy = false;
      if (this.again) { this.again = false; this.push(); }
    }
  },

  stop() {
    this.enabled = false;
    clearTimeout(this.timer);
    this.uid = null;
    this.setStatus('offline');
  },
};
