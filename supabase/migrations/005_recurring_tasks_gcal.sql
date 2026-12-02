-- Lembar 005: agenda berulang, tugas bertenggat/prioritas/sub-tugas, dan sinkron Google Calendar.
-- Jalankan sekali di Supabase > SQL Editor. Aman dijalankan ulang.

-- Agenda berulang + penanda Google Calendar
alter table public.events add column if not exists repeat      jsonb;
alter table public.events add column if not exists done_dates  jsonb not null default '[]'::jsonb;
alter table public.events add column if not exists ex_dates    jsonb not null default '[]'::jsonb;
alter table public.events add column if not exists gcal_id     text;
alter table public.events add column if not exists task_id     uuid;

-- Tugas: tenggat, prioritas, sub-tugas, waktu selesai
alter table public.tasks add column if not exists due       date;
alter table public.tasks add column if not exists priority  text check (priority in ('tinggi', 'sedang', 'rendah'));
alter table public.tasks add column if not exists subtasks  jsonb not null default '[]'::jsonb;
alter table public.tasks add column if not exists done_at   timestamptz;

-- Token Google Calendar (refresh token). Hanya bisa dibaca oleh Edge Function (service role), tidak oleh browser.
create table if not exists public.google_tokens (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  refresh_token  text not null,
  email          text,
  updated_at     timestamptz not null default now()
);
alter table public.google_tokens enable row level security;
-- Sengaja tanpa policy: browser tidak bisa membaca/menulis tabel ini.

notify pgrst, 'reload schema';
