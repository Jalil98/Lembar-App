-- Lembar: Peserta jadwal & undangan email
-- Jalankan setelah 001_schema.sql (SQL Editor > New query > Run).

-- Daftar peserta per jadwal: [{ "email": "...", "name": "..." }]
alter table public.events add column if not exists attendees jsonb not null default '[]'::jsonb;
-- Nomor urut revisi undangan kalender (dinaikkan setiap kali undangan diperbarui)
alter table public.events add column if not exists ics_sequence int not null default 0;
-- Waktu terakhir undangan dikirim
alter table public.events add column if not exists invited_at timestamptz;

alter table public.events drop constraint if exists events_attendees_is_array;
alter table public.events add constraint events_attendees_is_array check (jsonb_typeof(attendees) = 'array' and jsonb_array_length(attendees) <= 50);
