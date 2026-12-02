// Baca tulis tabel Supabase.
import { supabase } from './supabase.js';

const hm = (t) => (t ? String(t).slice(0, 5) : '09:00');
const ms = (iso) => (iso ? new Date(iso).getTime() : Date.now());

// mapping field aplikasi ke kolom database
export const MAP = {
  events: {
    toDb: (e, uid) => ({
      id: e.id, user_id: uid, title: e.title, date: e.date, start_time: e.start, end_time: e.end, category: e.cat, done: !!e.done,
      reminders: e.reminders || [], attendees: e.attendees || [], snooze_until: e.snoozeUntil || null, task_id: e.taskId || null,
      repeat: e.repeat && e.repeat.freq ? e.repeat : null, done_dates: e.doneDates || [], ex_dates: e.exDates || [], gcal_id: e.gcalId || null,
    }),
    fromDb: (r) => ({
      id: r.id, title: r.title, date: r.date, start: hm(r.start_time), end: hm(r.end_time), cat: r.category, done: r.done,
      reminders: r.reminders || [], attendees: Array.isArray(r.attendees) ? r.attendees : [], invitedAt: r.invited_at || null,
      snoozeUntil: r.snooze_until || null, taskId: r.task_id || null, repeat: r.repeat || null,
      doneDates: Array.isArray(r.done_dates) ? r.done_dates : [], exDates: Array.isArray(r.ex_dates) ? r.ex_dates : [], gcalId: r.gcal_id || null,
    }),
    order: ['date', { ascending: true }],
  },
  tasks: {
    toDb: (t, uid) => ({
      id: t.id, user_id: uid, text: t.text, done: !!t.done, due: t.due || null, priority: t.prio || null,
      subtasks: t.subs || [], done_at: t.doneAt ? new Date(t.doneAt).toISOString() : null,
    }),
    fromDb: (r) => ({
      id: r.id, text: r.text, done: r.done, due: r.due || null, prio: r.priority || null, subs: Array.isArray(r.subtasks) ? r.subtasks : [],
      doneAt: r.done_at ? ms(r.done_at) : null, created: r.created_at ? ms(r.created_at) : null,
    }),
    order: ['created_at', { ascending: false }],
  },
  notes: {
    toDb: (n, uid) => ({ id: n.id, user_id: uid, title: n.title || '', body: n.body || '', from_scan: !!n.fromScan }),
    fromDb: (r) => ({ id: r.id, title: r.title, body: r.body, fromScan: r.from_scan, updated: ms(r.updated_at) }),
    order: ['updated_at', { ascending: false }],
  },
  stories: {
    toDb: (s, uid) => ({ id: s.id, user_id: uid, title: s.title || '', body: s.body || '' }),
    fromDb: (r) => ({ id: r.id, title: r.title, body: r.body, updated: ms(r.updated_at) }),
    order: ['updated_at', { ascending: false }],
  },
};
export const COLLECTIONS = Object.keys(MAP);

function check({ data, error }) {
  if (error) throw error;
  return data;
}

export async function fetchProfile(uid) {
  return check(await supabase.from('profiles').select('*').eq('id', uid).maybeSingle());
}

export async function saveProfile(uid, { displayName, settings, timezone }) {
  const row = { id: uid };
  if (timezone) row.timezone = timezone;
  if (displayName !== undefined) row.display_name = displayName;
  if (settings !== undefined) row.settings = settings;
  return check(await supabase.from('profiles').upsert(row));
}

export async function fetchAll() {
  const out = {};
  await Promise.all(COLLECTIONS.map(async (c) => {
    const [col, opt] = MAP[c].order;
    const rows = check(await supabase.from(c).select('*').order(col, opt).limit(5000));
    out[c] = rows.map(MAP[c].fromDb);
  }));
  return out;
}

export async function upsert(collection, items, uid) {
  if (!items.length) return;
  const rows = items.map((x) => MAP[collection].toDb(x, uid));
  check(await supabase.from(collection).upsert(rows));
}

export async function remove(collection, ids) {
  if (!ids.length) return;
  check(await supabase.from(collection).delete().in('id', ids));
}

// Foto latar (Storage, bucket privat "wallpapers")
const path = (uid, name) => `${uid}/${name}`;

export async function uploadWallpaper(uid, bg, fg) {
  check(await supabase.storage.from('wallpapers').upload(path(uid, 'bg.jpg'), bg, { upsert: true, contentType: 'image/jpeg' }));
  if (fg) check(await supabase.storage.from('wallpapers').upload(path(uid, 'fg.png'), fg, { upsert: true, contentType: 'image/png' }));
  else await supabase.storage.from('wallpapers').remove([path(uid, 'fg.png')]);
}

export async function downloadWallpaper(uid, withFg) {
  const bg = check(await supabase.storage.from('wallpapers').download(path(uid, 'bg.jpg')));
  let fg = null;
  if (withFg) {
    const r = await supabase.storage.from('wallpapers').download(path(uid, 'fg.png'));
    if (!r.error) fg = r.data;
  }
  return { bg, fg };
}

export async function deleteWallpaper(uid) {
  await supabase.storage.from('wallpapers').remove([path(uid, 'bg.jpg'), path(uid, 'fg.png')]);
}

// Langganan push notification (per perangkat)
export async function savePushSubscription(uid, sub, device) {
  const j = sub.toJSON();
  check(await supabase.from('push_subscriptions').upsert(
    { user_id: uid, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, device },
    { onConflict: 'endpoint' },
  ));
}

export async function deletePushSubscription(endpoint) {
  check(await supabase.from('push_subscriptions').delete().eq('endpoint', endpoint));
}
