-- Lembar 004: blok fokus dari fitur "Isi Waktu Kosong" terhubung ke tugas
alter table public.events add column if not exists task_id uuid;
create index if not exists events_task_id_idx on public.events(task_id);
