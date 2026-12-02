// Pengingat. Kalau aplikasi terbuka, dicek di sini tiap 15 detik.
// Kalau tertutup, yang kirim push adalah Edge Function send-reminders.
import * as repo from '../db/repo.js';
import { prayerTimes } from './prayer.js';
import { eventsOn, shift } from './recur.js';
import { hasSupabase } from '../db/supabase.js';

const VAPID = import.meta.env.VITE_VAPID_PUBLIC_KEY;
const FIRED_KEY = 'lembar:fired';
const GRACE = 15 * 60000; // pengingat yang terlewat lebih dari 15 menit tidak dimunculkan lagi

export const REMINDER_OPTIONS = [[0, 'Saat mulai'], [5, '5 menit'], [10, '10 menit'], [30, '30 menit'], [60, '1 jam'], [1440, '1 hari']];
export const NOTIFY_DEFAULTS = { enabled: false, defaults: [10], morning: true, morningTime: '07:00', overdue: true };

export function reminderText(min) {
  if (min === 0) return 'Dimulai sekarang';
  if (min < 60) return `${min} menit lagi`;
  if (min < 1440) return `${min / 60} jam lagi`;
  return 'Besok';
}

const at = (date, hm) => { const [y, m, d] = date.split('-').map(Number); const [h, mi] = hm.split(':').map(Number); return new Date(y, m - 1, d, h, mi).getTime(); };
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

function urlB64ToUint8(base64) {
  const pad = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

function deviceName() {
  const ua = navigator.userAgent;
  const os = /iPhone|iPad/.test(ua) ? 'iPhone/iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'Perangkat';
  const br = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  return `${os} · ${br}`;
}

// bunyi ding kecil pakai Web Audio
function chime() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();
    [880, 1320].forEach((f, i) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      const t = ctx.currentTime + i * 0.14;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.18, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.65);
    });
    setTimeout(() => ctx.close(), 1500);
  } catch (e) { /* audio tidak tersedia */ }
}

export const reminders = {
  ctx: null, // { state(), user(), card(payload), action(action, eventId) }
  swReg: null,
  pushOn: false,
  pushConfigured: Boolean(VAPID) && hasSupabase,

  get supported() { return 'Notification' in window; },
  get permission() { return this.supported ? Notification.permission : 'unsupported'; },
  get standalone() { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; },
  get isIOS() { return /iPhone|iPad|iPod/.test(navigator.userAgent); },

  async init(ctx) {
    this.ctx = ctx;
    await this.registerSW();
    if (navigator.serviceWorker) {
      navigator.serviceWorker.addEventListener('message', (e) => {
        const d = e.data || {};
        if (d.type === 'reminder') { this.ctx.card(d); chime(); }
        if (d.type === 'reminder-action') this.ctx.action(d.action, d.eventId);
      });
    }
    // Aksi dari notifikasi saat aplikasi sebelumnya tertutup
    const q = new URLSearchParams(location.search);
    if (q.get('reminder') && q.get('event')) {
      const act = q.get('reminder'); const id = q.get('event');
      history.replaceState(null, '', location.pathname + location.hash);
      setTimeout(() => this.ctx.action(act, id), 600);
    }
    this.tick();
    setInterval(() => this.tick(), 15000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.tick(); });
  },

  async registerSW() {
    if (!('serviceWorker' in navigator)) return;
    try {
      this.swReg = await navigator.serviceWorker.register('./sw.js', { scope: './' });
      await navigator.serviceWorker.ready;
      const sub = this.swReg.pushManager ? await this.swReg.pushManager.getSubscription() : null;
      this.pushOn = Boolean(sub);
    } catch (e) { this.swReg = null; }
  },

  // Dipanggil dari tombol "Aktifkan notifikasi"
  async enable() {
    if (!this.supported) {
      throw new Error(this.isIOS && !this.standalone
        ? 'Di iPhone, pasang Lembar dulu: Share > Add to Home Screen, lalu buka dari layar utama.'
        : 'Browser ini tidak mendukung notifikasi.');
    }
    const p = await Notification.requestPermission();
    if (p !== 'granted') throw new Error('Izin notifikasi ditolak. Izinkan lewat ikon gembok di samping alamat situs.');
    const user = this.ctx.user();
    let push = false;
    let pushError = null;
    if (user && this.pushConfigured && this.swReg && this.swReg.pushManager) {
      try {
        const sub = (await this.swReg.pushManager.getSubscription())
          || (await this.swReg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToUint8(VAPID) }));
        await repo.savePushSubscription(user.id, sub, deviceName());
        push = true;
        this.pushOn = true;
      } catch (e) {
        console.error('Langganan push gagal', e);
        pushError = e.message || 'gagal';
      }
    }
    return { push, pushError };
  },

  async disable() {
    if (this.swReg && this.swReg.pushManager) {
      const sub = await this.swReg.pushManager.getSubscription();
      if (sub) {
        try { if (this.ctx.user()) await repo.deletePushSubscription(sub.endpoint); } catch (e) { /* abaikan */ }
        await sub.unsubscribe();
      }
    }
    this.pushOn = false;
  },

  status() {
    const st = this.ctx.state().settings.notify || NOTIFY_DEFAULTS;
    if (!this.supported) return { key: 'unsupported', text: this.isIOS && !this.standalone ? 'Pasang Lembar ke layar utama iPhone untuk menerima notifikasi' : 'Browser ini tidak mendukung notifikasi' };
    if (this.permission === 'denied') return { key: 'denied', text: 'Diblokir browser. Izinkan lewat ikon gembok di samping alamat situs.' };
    if (!st.enabled || this.permission !== 'granted') return { key: 'off', text: 'Belum aktif' };
    if (this.pushOn) return { key: 'push', text: 'Aktif di perangkat ini, termasuk saat Lembar tertutup' };
    return { key: 'local', text: 'Aktif saat Lembar terbuka' };
  },

  fired() {
    try {
      const m = JSON.parse(localStorage.getItem(FIRED_KEY)) || {};
      const cut = Date.now() - 3 * 86400000;
      Object.keys(m).forEach((k) => { if (m[k] < cut) delete m[k]; });
      return m;
    } catch (e) { return {}; }
  },
  mark(m, key) { m[key] = Date.now(); try { localStorage.setItem(FIRED_KEY, JSON.stringify(m)); } catch (e) { /* abaikan */ } },

  // Cek jadwal setiap 15 detik
  tick() {
    if (!this.ctx) return;
    const s = this.ctx.state();
    const n = { ...NOTIFY_DEFAULTS, ...(s.settings.notify || {}) };
    if (!n.enabled) return;
    const now = Date.now();
    const fired = this.fired();
    const due = (t) => now >= t && now - t < GRACE;
    // push dari server pakai tag yang sama, jadi tidak muncul dobel
    const local = true;

    const t0 = todayISO();
    const list = [shift(t0, -1), t0, shift(t0, 1), shift(t0, 2)].flatMap((d) => eventsOn(s.events, d));
    list.forEach((ev) => {
      if (ev.done || ev.allDay) return;
      const start = at(ev.date, ev.start);
      if (local) {
        (ev.reminders || []).forEach((min) => {
          const key = `${ev.id}:${min}:${ev.date}:${ev.start}`;
          if (!fired[key] && due(start - min * 60000)) {
            this.mark(fired, key);
            this.notify({ title: ev.title, body: `${reminderText(min)} · ${ev.start} - ${ev.end}`, eventId: ev.id, tag: `ev-${ev.id}` });
          }
        });
        if (ev.snoozeUntil) {
          const key = `${ev.id}:snooze:${ev.snoozeUntil}`;
          if (!fired[key] && due(new Date(ev.snoozeUntil).getTime())) {
            this.mark(fired, key);
            this.notify({ title: ev.title, body: `Pengingat ulang · ${ev.start} - ${ev.end}`, eventId: ev.id, tag: `ev-${ev.id}` });
          }
        }
      }
      if (n.overdue) {
        const end = at(ev.date, ev.end);
        const key = `late:${ev.id}:${ev.date}:${ev.end}`;
        if (!fired[key] && now >= end && now - end < 60 * 60000) {
          this.mark(fired, key);
          this.notify({ title: `Terlambat: ${ev.title}`, body: `Seharusnya selesai pukul ${ev.end}. Tandai selesai atau tunda.`, eventId: ev.id, tag: `ev-${ev.id}` });
        }
      }
    });

    const pr = s.settings.prayer || {};
    if (pr.enabled && pr.notify) {
      const t = todayISO();
      prayerTimes(t, pr.city).forEach((p) => {
        const key = `salat:${t}:${p.key}`;
        if (!fired[key] && due(at(t, p.time))) {
          this.mark(fired, key);
          this.notify({ title: `Waktu ${p.label}`, body: `Sudah masuk waktu ${p.label} untuk ${pr.city} (${p.time}).`, tag: `salat-${p.key}` });
        }
      });
    }

    // Senin pagi: tinjauan minggu lalu siap
    const rv = s.settings.review || {};
    if (rv.notify !== false && new Date().getDay() === 1) {
      const t = todayISO();
      const key = `tinjauan:${t}`;
      if (!fired[key] && due(at(t, n.morningTime || '07:00') + 5 * 60000)) {
        this.mark(fired, key);
        this.notify({ title: 'Tinjauan minggu lalu siap', body: 'Lihat apa yang sudah beres, tugas yang tertunda, dan saran untuk minggu ini di Beranda.', tag: 'tinjauan' });
      }
    }

    if (local && n.morning) {
      const t = todayISO();
      const key = `pagi:${t}`;
      if (!fired[key] && due(at(t, n.morningTime || '07:00'))) {
        this.mark(fired, key);
        const today = eventsOn(s.events, t);
        const open = s.tasks.filter((x) => !x.done).length;
        this.notify({
          title: 'Rangkuman pagi',
          body: today.length ? `${today.length} agenda dan ${open} tugas hari ini. Pertama: ${today[0].title} pukul ${today[0].start}.` : `Tidak ada agenda hari ini. ${open} tugas menunggu.`,
          tag: 'pagi',
        });
      }
    }
  },

  notify(payload) {
    this.ctx.card(payload);
    chime();
    if (this.permission !== 'granted') return;
    if (this.swReg && this.swReg.active) {
      this.swReg.active.postMessage({ type: 'show-notification', payload });
    } else {
      try { new Notification(payload.title, { body: payload.body, tag: payload.tag, icon: './icons/icon-192.png' }); } catch (e) { /* abaikan */ }
    }
  },

  test() {
    this.notify({ title: 'Tes pengingat Lembar', body: 'Notifikasi sudah berfungsi di perangkat ini.', tag: 'tes' });
  },
};
