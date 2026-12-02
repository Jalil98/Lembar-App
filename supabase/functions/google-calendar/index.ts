// Edge Function google-calendar. Simpan refresh token Google dan kasih access token ke aplikasi.
// Refresh token tidak pernah keluar ke browser.
//
// Deploy:   npx supabase functions deploy google-calendar
// Secrets:  npx supabase secrets set GOOGLE_CLIENT_ID=xxx.apps.googleusercontent.com GOOGLE_CLIENT_SECRET=xxx
//           (nilai sama dengan yang dipakai di Authentication > Providers > Google)
//
// Body: { action: "exchange", code } | { action: "token" } | { action: "disconnect" }

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const TOKEN_URL = 'https://oauth2.googleapis.com/token';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const CLIENT_ID = Deno.env.get('GOOGLE_CLIENT_ID');
    const CLIENT_SECRET = Deno.env.get('GOOGLE_CLIENT_SECRET');
    if (!CLIENT_ID || !CLIENT_SECRET) return json({ error: 'GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET belum diset di Supabase secrets.' }, 500);

    // Pastikan yang memanggil adalah pengguna yang login
    const jwt = (req.headers.get('Authorization') || '').replace('Bearer ', '');
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data: { user } } = await db.auth.getUser(jwt);
    if (!user) return json({ error: 'Harus login.' }, 401);

    const { action, code } = await req.json();

    if (action === 'exchange') {
      const r = await fetch(TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ code, client_id: CLIENT_ID, client_secret: CLIENT_SECRET, redirect_uri: 'postmessage', grant_type: 'authorization_code' }),
      });
      const t = await r.json();
      if (!r.ok) return json({ error: t.error_description || t.error || 'Gagal menukar kode Google.' }, 400);
      if (t.refresh_token) {
        const { error } = await db.from('google_tokens').upsert({ user_id: user.id, refresh_token: t.refresh_token, updated_at: new Date().toISOString() });
        if (error) return json({ error: `Gagal menyimpan izin: ${error.message}. Sudah menjalankan migrasi 005?` }, 500);
      } else {
        const { data: row } = await db.from('google_tokens').select('user_id').eq('user_id', user.id).maybeSingle();
        if (!row) {
          return json({ error: 'Google tidak memberi izin jangka panjang. Buka myaccount.google.com/permissions, hapus akses Lembar, lalu sambungkan lagi.', code: 'no_refresh' }, 400);
        }
      }
      return json({ access_token: t.access_token, expires_in: t.expires_in });
    }

    if (action === 'token') {
      const { data: row } = await db.from('google_tokens').select('refresh_token').eq('user_id', user.id).maybeSingle();
      if (!row) return json({ error: 'Google Calendar belum tersambung.', code: 'not_connected' }, 400);
      const r = await fetch(TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ refresh_token: row.refresh_token, client_id: CLIENT_ID, client_secret: CLIENT_SECRET, grant_type: 'refresh_token' }),
      });
      const t = await r.json();
      if (!r.ok) {
        if (t.error === 'invalid_grant') {
          await db.from('google_tokens').delete().eq('user_id', user.id);
          return json({ error: 'Izin Google sudah dicabut atau kedaluwarsa.', code: 'not_connected' }, 400);
        }
        return json({ error: t.error_description || t.error || 'Gagal memperbarui izin Google.' }, 400);
      }
      return json({ access_token: t.access_token, expires_in: t.expires_in });
    }

    if (action === 'disconnect') {
      const { data: row } = await db.from('google_tokens').select('refresh_token').eq('user_id', user.id).maybeSingle();
      if (row) {
        await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(row.refresh_token)}`, { method: 'POST' }).catch(() => {});
        await db.from('google_tokens').delete().eq('user_id', user.id);
      }
      return json({ ok: true });
    }

    return json({ error: 'Aksi tidak dikenal.' }, 400);
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
