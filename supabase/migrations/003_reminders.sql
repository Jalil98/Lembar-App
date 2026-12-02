-- Lembar: pengingat (push notification)
-- Jalankan setelah 002_attendees.sql (SQL Editor > New query > Run).

-- Tunda pengingat ("Tunda 10 menit")
alter table public.events add column if not exists snooze_until timestamptz;

-- Langganan push per perangkat (laptop, HP, dll.)
create table if not exists public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  device      text,
  created_at  timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
drop policy if exists "langganan milik sendiri" on public.push_subscriptions;
create policy "langganan milik sendiri" on public.push_subscriptions
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Catatan pengingat yang sudah terkirim (agar tidak dikirim dua kali)
create table if not exists public.reminder_log (
  key         text primary key,              -- contoh: "<event_id>:10:2026-11-26" atau "pagi:<user_id>:2026-11-26"
  user_id     uuid not null references auth.users (id) on delete cascade,
  sent_at     timestamptz not null default now()
);
create index if not exists reminder_log_sent_idx on public.reminder_log (sent_at);
alter table public.reminder_log enable row level security;
-- Tidak ada policy: hanya server (service role) yang membaca/menulis tabel ini.

-- Panggil send-reminders tiap menit.
-- Sebelum run, ganti dua nilai ini:
--   PROJECT_REF  -> ref project Supabase kamu (ada di URL dashboard)
--   CRON_SECRET  -> string acak, isi yang sama di secret CRON_SECRET Edge Function
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule('lembar-reminders') where exists (select 1 from cron.job where jobname = 'lembar-reminders');
select cron.schedule(
  'lembar-reminders',
  '* * * * *',
  $$
  select net.http_post(
    url := 'https://PROJECT_REF.supabase.co/functions/v1/send-reminders',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', 'CRON_SECRET'),
    body := '{}'::jsonb
  );
  $$
);

-- Bersihkan log lama setiap hari pukul 03.00 UTC
select cron.unschedule('lembar-reminder-log-cleanup') where exists (select 1 from cron.job where jobname = 'lembar-reminder-log-cleanup');
select cron.schedule('lembar-reminder-log-cleanup', '0 3 * * *', $$ delete from public.reminder_log where sent_at < now() - interval '14 days' $$);
