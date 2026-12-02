// Edge Function send-reminders. Dipanggil pg_cron tiap menit, kirim push untuk pengingat yang jatuh tempo.
//
// Deploy:   npx supabase functions deploy send-reminders --no-verify-jwt
// Secrets:  npx supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:email@anda.com CRON_SECRET=...

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import webpush from 'npm:web-push@3.6.7';

const GRACE_MIN = 15; // pengingat yang terlambat lebih dari 15 menit (mis. server sempat mati) tidak dikirim

function zonedToUtc(date: string, time: string, tz: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.slice(0, 5).split(':').map(Number);
  const guess = new Date(Date.UTC(y, m - 1, d, hh, mm));
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  }).formatToParts(guess);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asLocal = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'));
  return new Date(guess.getTime() - (asLocal - guess.getTime()));
}

function localParts(d: Date, tz: string) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(d);
  const g = (t: string) => p.find((x) => x.type === t)?.value || '';
  return { date: `${g('year')}-${g('month')}-${g('day')}`, time: `${g('hour')}:${g('minute')}` };
}

const label = (min: number) => (min === 0 ? 'Dimulai sekarang' : min < 60 ? `${min} menit lagi` : min < 1440 ? `${min / 60} jam lagi` : 'Besok');

Deno.serve(async (req) => {
  if (req.headers.get('x-cron-secret') !== Deno.env.get('CRON_SECRET')) return new Response('forbidden', { status: 403 });

  webpush.setVapidDetails(
    Deno.env.get('VAPID_SUBJECT') || 'mailto:admin@example.com',
    Deno.env.get('VAPID_PUBLIC_KEY')!,
    Deno.env.get('VAPID_PRIVATE_KEY')!,
  );
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const now = new Date();

  // Pengguna yang punya perangkat terdaftar
  const { data: subs } = await db.from('push_subscriptions').select('*');
  if (!subs || !subs.length) return Response.json({ sent: 0 });
  const byUser = new Map<string, typeof subs>();
  subs.forEach((s) => { const l = byUser.get(s.user_id) || []; l.push(s); byUser.set(s.user_id, l); });
  const userIds = [...byUser.keys()];

  const { data: profiles } = await db.from('profiles').select('id, timezone, settings').in('id', userIds);
  const prof = new Map((profiles || []).map((p) => [p.id, p]));

  // Jadwal di sekitar hari ini (kemarin sampai 2 hari ke depan, cukup untuk pengingat "1 hari sebelum")
  const from = new Date(now.getTime() - 86400000).toISOString().slice(0, 10);
  const to = new Date(now.getTime() + 2 * 86400000).toISOString().slice(0, 10);
  const COLS = 'id, user_id, title, date, start_time, end_time, done, reminders, snooze_until, repeat, done_dates, ex_dates';
  const [{ data: single }, { data: series }] = await Promise.all([
    db.from('events').select(COLS).in('user_id', userIds).is('repeat', null).gte('date', from).lte('date', to).eq('done', false),
    db.from('events').select(COLS).in('user_id', userIds).not('repeat', 'is', null).lte('date', to),
  ]);
  // uraikan agenda berulang per tanggal (logikanya sama dengan src/home/recur.js)
  const dow = (iso: string) => new Date(`${iso}T12:00:00Z`).getUTCDay();
  const occurs = (e: any, d: string) => {
    const r = e.repeat || {};
    if (d < e.date || (r.until && d > r.until) || (e.ex_dates || []).includes(d)) return false;
    if (r.freq === 'daily') return true;
    if (r.freq === 'weekdays') { const w = dow(d); return w >= 1 && w <= 5; }
    if (r.freq === 'weekly') return dow(d) === dow(e.date);
    if (r.freq === 'monthly') return d.slice(8, 10) === e.date.slice(8, 10);
    return d === e.date;
  };
  const days: string[] = [];
  for (let t = new Date(`${from}T12:00:00Z`); t.toISOString().slice(0, 10) <= to; t = new Date(t.getTime() + 86400000)) days.push(t.toISOString().slice(0, 10));
  const events = [...(single || [])];
  for (const e of series || []) for (const d of days) if (occurs(e, d) && !(e.done_dates || []).includes(d)) events.push({ ...e, date: d });

  type Msg = { userId: string; key: string; payload: Record<string, unknown> };
  const queue: Msg[] = [];

  for (const ev of events || []) {
    const p = prof.get(ev.user_id);
    const tz = p?.timezone || 'Asia/Jakarta';
    const notify = (p?.settings?.notify) || {};
    if (notify.enabled === false) continue;
    const start = zonedToUtc(ev.date, ev.start_time, tz);
    const time = `${String(ev.start_time).slice(0, 5)} - ${String(ev.end_time).slice(0, 5)}`;
    for (const min of (ev.reminders || []) as number[]) {
      const fire = new Date(start.getTime() - min * 60000);
      const late = (now.getTime() - fire.getTime()) / 60000;
      if (late >= 0 && late < GRACE_MIN) {
        queue.push({ userId: ev.user_id, key: `${ev.id}:${min}:${ev.date}:${ev.start_time}`, payload: { title: ev.title, body: `${label(min)} · ${time}`, eventId: ev.id, tag: `ev-${ev.id}` } });
      }
    }
    if (ev.snooze_until) {
      const s = new Date(ev.snooze_until);
      const late = (now.getTime() - s.getTime()) / 60000;
      if (late >= 0 && late < GRACE_MIN) {
        queue.push({ userId: ev.user_id, key: `${ev.id}:snooze:${ev.snooze_until}`, payload: { title: ev.title, body: `Pengingat ulang · ${time}`, eventId: ev.id, tag: `ev-${ev.id}` } });
      }
    }
  }

  // Rangkuman pagi
  for (const uid of userIds) {
    const p = prof.get(uid);
    const tz = p?.timezone || 'Asia/Jakarta';
    const notify = (p?.settings?.notify) || {};
    if (notify.enabled === false || notify.morning === false) continue;
    const at = notify.morningTime || '07:00';
    const local = localParts(now, tz);
    const fire = zonedToUtc(local.date, at, tz);
    const late = (now.getTime() - fire.getTime()) / 60000;
    if (late < 0 || late >= GRACE_MIN) continue;
    const today = (events || []).filter((e) => e.user_id === uid && e.date === local.date).sort((a, b) => a.start_time.localeCompare(b.start_time));
    const body = today.length
      ? `${today.length} agenda hari ini. Pertama: ${today[0].title} pukul ${String(today[0].start_time).slice(0, 5)}`
      : 'Tidak ada agenda hari ini. Waktu yang pas untuk menulis.';
    queue.push({ userId: uid, key: `pagi:${uid}:${local.date}`, payload: { title: 'Rangkuman pagi', body, tag: 'pagi' } });
  }

  let sent = 0;
  for (const m of queue) {
    // Tandai dulu di log; bila kunci sudah ada berarti sudah pernah dikirim
    const { error } = await db.from('reminder_log').insert({ key: m.key, user_id: m.userId });
    if (error) continue;
    for (const s of byUser.get(m.userId) || []) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(m.payload), { TTL: 900, urgency: 'high' });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await db.from('push_subscriptions').delete().eq('id', s.id); // perangkat sudah tidak aktif
        else console.error('push gagal', code, (e as Error).message);
      }
    }
  }
  return Response.json({ checked: (events || []).length, queued: queue.length, sent });
});
