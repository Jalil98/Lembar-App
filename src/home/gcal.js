// Sinkron dua arah dengan kalender utama Google.
// Akun cloud: refresh token disimpan di Edge Function google-calendar, jadi tidak perlu login ulang.
// Mode tamu: token cuma sekitar 1 jam.
// Event dari Google disimpan lokal saja (source: 'google'), event Lembar dikirim ke Google.
import { supabase, hasSupabase } from '../db/supabase.js';
import { toRRule, shift } from './recur.js';

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const SCOPE = 'openid email https://www.googleapis.com/auth/calendar.events';
const API = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
const DEL_KEY = 'lembar:gcal-del';
const z = (n) => String(n).padStart(2, '0');
const localISO = (d) => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
const localHM = (d) => `${z(d.getHours())}:${z(d.getMinutes())}`;
const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta';

class NeedAuth extends Error {}

let gisPromise = null;
function loadGis() {
  if (window.google && window.google.accounts && window.google.accounts.oauth2) return Promise.resolve();
  if (!gisPromise) {
    gisPromise = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.onload = () => res();
      s.onerror = () => { gisPromise = null; rej(new Error('Gagal memuat layanan Google. Periksa koneksi internet.')); };
      document.head.appendChild(s);
    });
  }
  return gisPromise;
}

async function callFn(action, body = {}) {
  const { data, error } = await supabase.functions.invoke('google-calendar', { body: { action, ...body } });
  if (error) {
    let msg = error.message; let code = '';
    try { const c = await error.context.json(); msg = c.error || msg; code = c.code || ''; } catch (e) { /* abaikan */ }
    const err = new Error(msg); err.code = code; throw err;
  }
  return data;
}

export const gcal = {
  configured: Boolean(CLIENT_ID),
  token: null,
  exp: 0,
  ctx: null, // { state(), save(), refresh(), isCloud(), status(obj) }
  timer: null,
  busy: false,
  needAuth: false,
  error: '',

  init(ctx) {
    this.ctx = ctx;
    const g = ctx.state().settings.gcal || {};
    if (!this.configured || !g.connected) return;
    clearInterval(this.timer);
    this.timer = setInterval(() => this.sync().catch(() => {}), 5 * 60000);
    setTimeout(() => this.sync().catch(() => {}), 1500);
    if (this.bound) return;
    this.bound = true;
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && Date.now() - (this.ctx.state().settings.gcal.lastSync || 0) > 2 * 60000) this.sync().catch(() => {});
    });
    window.addEventListener('online', () => this.sync().catch(() => {}));
  },

  report() { this.ctx && this.ctx.status({ busy: this.busy, needAuth: this.needAuth, error: this.error, configured: this.configured }); },

  // Minta izin lewat popup Google. Harus dipanggil dari klik pengguna.
  async connect() {
    if (!this.configured) throw new Error('VITE_GOOGLE_CLIENT_ID belum diisi.');
    await loadGis();
    const cloud = this.ctx.isCloud() && hasSupabase;
    if (cloud) {
      const code = await new Promise((res, rej) => {
        const client = window.google.accounts.oauth2.initCodeClient({
          client_id: CLIENT_ID, scope: SCOPE, ux_mode: 'popup',
          callback: (r) => (r.error ? rej(new Error(r.error_description || r.error)) : res(r.code)),
          error_callback: (e) => rej(new Error(e && e.type === 'popup_closed' ? 'Jendela Google ditutup sebelum selesai.' : 'Izin Google gagal.')),
        });
        client.requestCode();
      });
      const r = await callFn('exchange', { code });
      this.token = r.access_token; this.exp = Date.now() + (r.expires_in - 60) * 1000;
    } else {
      await this.tokenPopup('consent');
    }
    const info = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: `Bearer ${this.token}` } }).then((r) => r.json()).catch(() => ({}));
    const st = this.ctx.state();
    st.settings.gcal = { ...st.settings.gcal, connected: true, email: info.email || '', push: st.settings.gcal.push !== false };
    this.ctx.save();
    this.needAuth = false; this.error = '';
    const r = await this.sync({ interactive: true });
    this.init(this.ctx);
    return r;
  },

  tokenPopup(prompt = '') {
    return new Promise((res, rej) => {
      const client = window.google.accounts.oauth2.initTokenClient({
        client_id: CLIENT_ID, scope: SCOPE, prompt,
        callback: (r) => {
          if (r.error) return rej(new Error(r.error_description || r.error));
          this.token = r.access_token; this.exp = Date.now() + (Number(r.expires_in) - 60) * 1000;
          return res();
        },
        error_callback: () => rej(new Error('Izin Google gagal atau jendela ditutup.')),
      });
      client.requestAccessToken();
    });
  },

  async getToken(interactive = false) {
    if (this.token && Date.now() < this.exp) return this.token;
    if (this.ctx.isCloud() && hasSupabase) {
      try {
        const r = await callFn('token');
        this.token = r.access_token; this.exp = Date.now() + (r.expires_in - 60) * 1000;
        return this.token;
      } catch (e) {
        if (e.code === 'not_connected') throw new NeedAuth('Izin Google Calendar sudah tidak berlaku. Sambungkan ulang.');
        throw e;
      }
    }
    if (!interactive) throw new NeedAuth('Izin Google berakhir. Klik "Sinkronkan sekarang" untuk memperbarui.');
    await loadGis();
    await this.tokenPopup('');
    return this.token;
  },

  async api(path, { method = 'GET', body, interactive = false } = {}) {
    const token = await this.getToken(interactive);
    const res = await fetch(`${API}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 401) { this.token = null; throw new NeedAuth('Izin Google berakhir.'); }
    if (res.status === 204) return null;
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error((data.error && data.error.message) || `Google Calendar error ${res.status}`); err.status = res.status; throw err; }
    return data;
  },

  // Bentuk agenda Lembar untuk Google
  toGoogle(e) {
    const zone = tz();
    const rule = toRRule(e);
    const ex = rule && (e.exDates || []).length ? [`EXDATE;TZID=${zone}:${e.exDates.map((d) => `${d.replace(/-/g, '')}T${e.start.replace(':', '')}00`).join(',')}`] : [];
    return {
      summary: e.title,
      start: { dateTime: `${e.date}T${e.start}:00`, timeZone: zone },
      end: { dateTime: `${e.date}T${e.end > e.start ? e.end : e.start}:00`, timeZone: zone },
      recurrence: rule ? [rule, ...ex] : [],
      extendedProperties: { private: { lembarId: e.id } },
    };
  },

  // Agenda Google -> agenda lokal
  fromGoogle(it, prev, defaults) {
    let date; let start; let end; let allDay = false;
    if (it.start.date) {
      allDay = true; date = it.start.date; start = '00:00'; end = '23:59';
    } else {
      const s = new Date(it.start.dateTime); const e = new Date(it.end.dateTime);
      date = localISO(s); start = localHM(s); end = localISO(e) === date ? localHM(e) : '23:59';
    }
    return {
      id: `g_${it.id}`, source: 'google', gcalId: it.id, title: it.summary || '(Tanpa judul)', date, start, end, allDay,
      cat: 'lainnya', done: prev ? prev.done : false, reminders: prev ? prev.reminders : (allDay ? [] : defaults), attendees: [],
      htmlLink: it.htmlLink || '',
    };
  },

  queueDelete(gcalId) {
    if (!gcalId) return;
    try { const l = JSON.parse(localStorage.getItem(DEL_KEY) || '[]'); l.push(gcalId); localStorage.setItem(DEL_KEY, JSON.stringify([...new Set(l)])); } catch (e) { /* abaikan */ }
  },

  // Perubahan pada agenda milik Google langsung dikirim
  async patchExternal(e) {
    await this.api(`/${encodeURIComponent(e.gcalId)}`, { method: 'PATCH', body: { summary: e.title, start: { dateTime: `${e.date}T${e.start}:00`, timeZone: tz() }, end: { dateTime: `${e.date}T${e.end}:00`, timeZone: tz() } } });
  },
  async deleteExternal(e) {
    try { await this.api(`/${encodeURIComponent(e.gcalId)}`, { method: 'DELETE' }); } catch (err) { if (![404, 410].includes(err.status)) throw err; }
  },

  async sync({ interactive = false } = {}) {
    if (!this.configured || this.busy) return null;
    const st = this.ctx.state();
    const g = st.settings.gcal || {};
    if (!g.connected) return null;
    if (!navigator.onLine) return null;
    this.busy = true; this.error = ''; this.report();
    const stats = { pulled: 0, pushed: 0, removed: 0 };
    try {
      const today = localISO(new Date());
      const from = shift(today, -14); const to = shift(today, 90);
      // 1. Hapus di Google agenda yang sudah dihapus di Lembar
      let dels = [];
      try { dels = JSON.parse(localStorage.getItem(DEL_KEY) || '[]'); } catch (e) { dels = []; }
      const left = [];
      for (const id of dels) {
        try { await this.api(`/${encodeURIComponent(id)}`, { method: 'DELETE', interactive }); } catch (e) { if (e instanceof NeedAuth) throw e; if (![404, 410].includes(e.status)) left.push(id); }
      }
      localStorage.setItem(DEL_KEY, JSON.stringify(left));

      // 2. Ambil agenda Google
      const items = [];
      let pageToken = '';
      do {
        const q = new URLSearchParams({ singleEvents: 'true', orderBy: 'startTime', maxResults: '250', timeMin: new Date(`${from}T00:00:00`).toISOString(), timeMax: new Date(`${to}T23:59:59`).toISOString() });
        if (pageToken) q.set('pageToken', pageToken);
        const r = await this.api(`?${q}`, { interactive });
        items.push(...(r.items || []));
        pageToken = r.nextPageToken || '';
      } while (pageToken && items.length < 2500);

      const defaults = ((st.settings.notify || {}).defaults) || [10];
      const prevG = new Map(st.events.filter((e) => e.source === 'google').map((e) => [e.id, e]));
      const external = []; const seenOwn = new Set();
      for (const it of items) {
        if (it.status === 'cancelled') continue;
        const own = it.extendedProperties && it.extendedProperties.private && it.extendedProperties.private.lembarId;
        if (own) {
          seenOwn.add(it.recurringEventId || it.id);
          // Diubah langsung di Google (bukan agenda berulang): ambil perubahannya
          const mine = st.events.find((e) => e.id === own);
          if (mine && !it.recurringEventId && mine.gcalPushedAt && Date.parse(it.updated) > mine.gcalPushedAt + 5000) {
            const x = this.fromGoogle(it, null, []);
            Object.assign(mine, { title: x.title, date: x.date, start: x.start, end: x.end });
            mine.gcalSig = JSON.stringify(this.toGoogle(mine)); mine.gcalPushedAt = Date.parse(it.updated);
          }
          continue;
        }
        external.push(this.fromGoogle(it, prevG.get(`g_${it.id}`), defaults));
      }
      stats.pulled = external.length;

      // Agenda Lembar yang sudah dihapus di Google ikut dihapus (hanya yang sekali jalan, dalam rentang)
      const before = st.events.length;
      st.events = st.events.filter((e) => !(e.source !== 'google' && e.gcalId && e.gcalSig && !(e.repeat && e.repeat.freq) && e.date >= from && e.date <= to && !seenOwn.has(e.gcalId)));
      stats.removed = before - st.events.length;
      // Ganti salinan agenda Google
      st.events = [...st.events.filter((e) => e.source !== 'google'), ...external];

      // 3. Kirim agenda Lembar ke Google
      if (g.push !== false) {
        for (const e of st.events) {
          if (e.source === 'google') continue;
          const inRange = (e.repeat && e.repeat.freq) ? (!e.repeat.until || e.repeat.until >= from) : e.date >= from;
          if (!inRange) continue;
          const body = this.toGoogle(e);
          const sig = JSON.stringify(body);
          if (e.gcalId && e.gcalSig === sig) continue;
          try {
            if (!e.gcalId) {
              const r = await this.api('', { method: 'POST', body, interactive });
              e.gcalId = r.id;
            } else {
              await this.api(`/${encodeURIComponent(e.gcalId)}`, { method: 'PATCH', body, interactive });
            }
            e.gcalSig = sig; e.gcalPushedAt = Date.now(); stats.pushed++;
          } catch (err) {
            if (err instanceof NeedAuth) throw err;
            if ([404, 410].includes(err.status)) { e.gcalId = null; e.gcalSig = null; } else console.warn('Gagal kirim ke Google', e.title, err.message);
          }
        }
      }
      st.settings.gcal = { ...st.settings.gcal, lastSync: Date.now() };
      this.needAuth = false;
      this.ctx.save();
      this.ctx.refresh();
      return stats;
    } catch (e) {
      if (e instanceof NeedAuth) this.needAuth = true;
      this.error = e.message;
      throw e;
    } finally {
      this.busy = false;
      this.report();
    }
  },

  async disconnect() {
    try { if (this.ctx.isCloud() && hasSupabase) await callFn('disconnect'); else if (this.token && window.google) window.google.accounts.oauth2.revoke(this.token, () => {}); } catch (e) { /* abaikan */ }
    clearInterval(this.timer);
    this.token = null; this.exp = 0; this.needAuth = false; this.error = '';
    const st = this.ctx.state();
    st.events = st.events.filter((e) => e.source !== 'google');
    st.events.forEach((e) => { delete e.gcalSig; delete e.gcalPushedAt; });
    st.settings.gcal = { ...st.settings.gcal, connected: false, email: '', lastSync: 0 };
    this.ctx.save(); this.report(); this.ctx.refresh();
  },
};
