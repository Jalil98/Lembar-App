// Edge Function send-invites. Kirim undangan email ke peserta, lengkap dengan file .ics
// supaya bisa langsung masuk ke kalender mereka.
//
// Deploy:   npx supabase functions deploy send-invites
// Secrets:  npx supabase secrets set RESEND_API_KEY=re_xxx INVITE_FROM="Lembar <undangan@domainanda.com>"
//
// Body permintaan: { eventId: string, action: "request" | "cancel", removed?: string[] }
//   request -> kirim undangan / pembaruan ke semua peserta
//   cancel  -> kirim pembatalan ke semua peserta (dipakai sebelum jadwal dihapus)
//   removed -> email peserta yang dikeluarkan dari jadwal (mereka menerima pembatalan)

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CATEGORY: Record<string, string> = { kerja: 'Kerja', prioritas: 'Prioritas', personal: 'Personal', lainnya: 'Lainnya' };

// Ubah tanggal + jam lokal (zona pengguna) menjadi waktu UTC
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

const icsDate = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const icsText = (s: string) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
// Baris ICS maksimal 75 oktet, lanjutan diawali spasi
const fold = (line: string) => {
  const out: string[] = [];
  let s = line;
  while (s.length > 74) { out.push(s.slice(0, 74)); s = ' ' + s.slice(74); }
  out.push(s);
  return out.join('\r\n');
};

function buildIcs(opts: {
  uid: string; seq: number; method: 'REQUEST' | 'CANCEL'; title: string; start: Date; end: Date;
  organizer: { name: string; email: string }; attendees: { email: string; name?: string }[]; description: string;
}) {
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Lembar//Jadwal//ID', 'CALSCALE:GREGORIAN', `METHOD:${opts.method}`,
    'BEGIN:VEVENT',
    `UID:${opts.uid}@lembar`,
    `SEQUENCE:${opts.seq}`,
    `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(opts.start)}`,
    `DTEND:${icsDate(opts.end)}`,
    `SUMMARY:${icsText(opts.title)}`,
    `DESCRIPTION:${icsText(opts.description)}`,
    `ORGANIZER;CN=${icsText(opts.organizer.name)}:mailto:${opts.organizer.email}`,
    ...opts.attendees.map((a) => `ATTENDEE;CN=${icsText(a.name || a.email)};ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:${a.email}`),
    `STATUS:${opts.method === 'CANCEL' ? 'CANCELLED' : 'CONFIRMED'}`,
    // Pengingat bawaan di kalender peserta: 30 dan 10 menit sebelum mulai
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(opts.title)}`, 'TRIGGER:-PT30M', 'END:VALARM',
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(opts.title)}`, 'TRIGGER:-PT10M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ];
  return lines.map(fold).join('\r\n') + '\r\n';
}

const esc = (s: string) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

function emailHtml(o: { cancel: boolean; update: boolean; organizer: string; title: string; when: string; category: string; others: string[] }) {
  const head = o.cancel ? 'Jadwal dibatalkan' : o.update ? 'Jadwal diperbarui' : 'Undangan jadwal';
  const intro = o.cancel
    ? `${esc(o.organizer)} membatalkan jadwal berikut.`
    : o.update ? `${esc(o.organizer)} memperbarui jadwal berikut.` : `${esc(o.organizer)} mengundang Anda ke jadwal berikut.`;
  return `<!doctype html><html lang="id"><body style="margin:0;background:#EEF7FD;font-family:Inter,Segoe UI,Arial,sans-serif;color:#141A2E">
  <div style="max-width:520px;margin:0 auto;padding:28px 16px">
    <div style="background:#ffffff;border-radius:22px;padding:28px;border:1px solid #E3E6EF">
      <div style="font-size:13px;font-weight:600;color:#0A78BA;letter-spacing:.02em">${head.toUpperCase()}</div>
      <p style="margin:10px 0 18px;font-size:15px;color:#555D73">${intro}</p>
      <div style="font-size:22px;font-weight:800;line-height:1.25;${o.cancel ? 'text-decoration:line-through;color:#8A90A2' : ''}">${esc(o.title)}</div>
      <div style="margin-top:12px;font-size:15px"><b>${esc(o.when)}</b></div>
      <div style="margin-top:4px;font-size:14px;color:#555D73">Kategori: ${esc(o.category)}</div>
      ${o.others.length ? `<div style="margin-top:14px;font-size:14px;color:#555D73">Peserta: ${o.others.map(esc).join(', ')}</div>` : ''}
      ${o.cancel ? '' : '<p style="margin:22px 0 0;font-size:14px;color:#555D73">Buka lampiran <b>undangan.ics</b> atau tekan tombol tambah ke kalender di email ini agar pengingat muncul di HP Anda.</p>'}
    </div>
    <p style="text-align:center;font-size:12px;color:#8A90A2;margin-top:16px">Dikirim melalui Lembar</p>
  </div></body></html>`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Metode tidak didukung' }, 405);

  const RESEND = Deno.env.get('RESEND_API_KEY');
  const FROM = Deno.env.get('INVITE_FROM') || 'Lembar <onboarding@resend.dev>';
  if (!RESEND) return json({ error: 'RESEND_API_KEY belum diatur di Supabase secrets' }, 500);

  // pakai token user supaya RLS tetap jalan
  const authHeader = req.headers.get('Authorization') || '';
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userErr } = await sb.auth.getUser();
  if (userErr || !userData.user) return json({ error: 'Harus masuk terlebih dahulu' }, 401);
  const user = userData.user;

  let body: { eventId?: string; action?: string; removed?: string[] };
  try { body = await req.json(); } catch { return json({ error: 'Format permintaan salah' }, 400); }
  const action = body.action === 'cancel' ? 'cancel' : 'request';

  const { data: ev, error: evErr } = await sb.from('events').select('*').eq('id', body.eventId).maybeSingle();
  if (evErr || !ev) return json({ error: 'Jadwal tidak ditemukan' }, 404);

  const { data: profile } = await sb.from('profiles').select('display_name, timezone').eq('id', user.id).maybeSingle();
  const organizer = { name: profile?.display_name || user.email!.split('@')[0], email: user.email! };
  const tz = profile?.timezone || 'Asia/Jakarta';

  const attendees: { email: string; name?: string }[] = (Array.isArray(ev.attendees) ? ev.attendees : [])
    .filter((a: { email?: string }) => a && EMAIL_RE.test(String(a.email || '')))
    .slice(0, 50);
  const removed = (body.removed || []).filter((e) => EMAIL_RE.test(e)).slice(0, 50);

  const start = zonedToUtc(ev.date, ev.start_time, tz);
  const end = zonedToUtc(ev.date, ev.end_time, tz);
  const seq = (ev.ics_sequence || 0) + 1;
  const isUpdate = Boolean(ev.invited_at) && action === 'request';
  const when = `${new Intl.DateTimeFormat('id-ID', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(start)}, `
    + `${String(ev.start_time).slice(0, 5)} - ${String(ev.end_time).slice(0, 5)} (${tz === 'Asia/Jakarta' ? 'WIB' : tz})`;

  async function send(to: string, method: 'REQUEST' | 'CANCEL', list: { email: string; name?: string }[]) {
    const ics = buildIcs({
      uid: ev.id, seq, method, title: ev.title, start, end, organizer, attendees: list,
      description: `Jadwal dari ${organizer.name} melalui Lembar.`,
    });
    const cancel = method === 'CANCEL';
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${RESEND}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: FROM,
        to: [to],
        reply_to: organizer.email,
        subject: `${cancel ? 'Dibatalkan' : isUpdate ? 'Diperbarui' : 'Undangan'}: ${ev.title} (${when})`,
        html: emailHtml({ cancel, update: isUpdate, organizer: organizer.name, title: ev.title, when, category: CATEGORY[ev.category] || ev.category, others: list.map((a) => a.email).filter((e) => e !== to) }),
        attachments: [{ filename: 'undangan.ics', content: btoa(unescape(encodeURIComponent(ics))), content_type: `text/calendar; charset=utf-8; method=${method}` }],
      }),
    });
    return { email: to, ok: res.ok, error: res.ok ? undefined : (await res.text()).slice(0, 200) };
  }

  // Kirim satu per satu dengan jeda singkat agar tidak melewati batas kecepatan Resend
  const wait = () => new Promise((r) => setTimeout(r, 550));
  const jobs: [string, 'REQUEST' | 'CANCEL', { email: string; name?: string }[]][] = action === 'cancel'
    ? attendees.map((a) => [a.email, 'CANCEL', attendees])
    : [...attendees.map((a) => [a.email, 'REQUEST', attendees] as [string, 'REQUEST', typeof attendees]),
      ...removed.map((e) => [e, 'CANCEL', [{ email: e }]] as [string, 'CANCEL', { email: string }[]])];
  const results = [];
  for (const [to, method, list] of jobs) {
    results.push(await send(to, method, list));
    await wait();
  }

  if (action === 'request') {
    await sb.from('events').update({ ics_sequence: seq, invited_at: new Date().toISOString() }).eq('id', ev.id);
  }

  const failed = results.filter((r) => !r.ok);
  return json({ sent: results.length - failed.length, failed });
});
