-- Lembar: Skema database Supabase
-- Jalankan sekali di Supabase Dashboard > SQL Editor > New query > Run.
-- Aman dijalankan ulang (memakai IF NOT EXISTS / OR REPLACE).

create extension if not exists pgcrypto;

-- ---------- Fungsi bantu: updated_at otomatis ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------- Profil pengguna ----------
create table if not exists public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  display_name  text,
  avatar_url    text,
  timezone      text not null default 'Asia/Jakarta',
  settings      jsonb not null default '{}'::jsonb,   -- tema, Liquid Glass, aksen, foto latar
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- ---------- Jadwal / agenda ----------
create table if not exists public.events (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 200),
  date        date not null,
  start_time  time not null,
  end_time    time not null,
  category    text not null default 'kerja' check (category in ('kerja', 'prioritas', 'personal', 'lainnya')),
  done        boolean not null default false,
  reminders   int[] not null default '{}',   -- menit sebelum mulai, dipakai tahap pengingat (push notification)
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists events_user_date_idx on public.events (user_id, date);

-- ---------- Tugas ----------
create table if not exists public.tasks (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  text        text not null check (char_length(text) between 1 and 500),
  done        boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists tasks_user_idx on public.tasks (user_id, created_at desc);

-- ---------- Catatan ----------
create table if not exists public.notes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title       text not null default '',
  body        text not null default '',
  from_scan   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists notes_user_idx on public.notes (user_id, updated_at desc);

-- ---------- Cerita ----------
create table if not exists public.stories (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title       text not null default '',
  body        text not null default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists stories_user_idx on public.stories (user_id, updated_at desc);

-- ---------- Trigger updated_at ----------
do $$
declare t text;
begin
  foreach t in array array['profiles', 'events', 'tasks', 'notes', 'stories'] loop
    execute format('drop trigger if exists %I_updated_at on public.%I', t, t);
    execute format('create trigger %I_updated_at before update on public.%I for each row execute function public.set_updated_at()', t, t);
  end loop;
end $$;

-- ---------- Profil dibuat otomatis saat pengguna mendaftar ----------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Keamanan: setiap pengguna hanya bisa mengakses datanya sendiri ----------
alter table public.profiles enable row level security;
alter table public.events   enable row level security;
alter table public.tasks    enable row level security;
alter table public.notes    enable row level security;
alter table public.stories  enable row level security;

drop policy if exists "profil milik sendiri" on public.profiles;
create policy "profil milik sendiri" on public.profiles
  for all using (id = auth.uid()) with check (id = auth.uid());

do $$
declare t text;
begin
  foreach t in array array['events', 'tasks', 'notes', 'stories'] loop
    execute format('drop policy if exists "data milik sendiri" on public.%I', t);
    execute format('create policy "data milik sendiri" on public.%I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

-- ---------- Storage: foto latar (privat, per pengguna) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wallpapers', 'wallpapers', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "foto latar: lihat milik sendiri" on storage.objects;
drop policy if exists "foto latar: unggah milik sendiri" on storage.objects;
drop policy if exists "foto latar: ubah milik sendiri" on storage.objects;
drop policy if exists "foto latar: hapus milik sendiri" on storage.objects;

create policy "foto latar: lihat milik sendiri" on storage.objects
  for select using (bucket_id = 'wallpapers' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "foto latar: unggah milik sendiri" on storage.objects
  for insert with check (bucket_id = 'wallpapers' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "foto latar: ubah milik sendiri" on storage.objects
  for update using (bucket_id = 'wallpapers' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "foto latar: hapus milik sendiri" on storage.objects
  for delete using (bucket_id = 'wallpapers' and (storage.foldername(name))[1] = auth.uid()::text);
