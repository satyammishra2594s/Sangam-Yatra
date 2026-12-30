-- Additive schema for Sangam Yatra 2. Run once in a reviewed Supabase project.
-- No access from browser clients. The API narrows records for each caller.
create table if not exists public.sy_records (
  id uuid primary key,
  kind text not null check (kind in ('catalog','trip','application','access','fleet')),
  revision integer not null default 1,
  created_at timestamptz not null default now(),
  payload jsonb not null
);
alter table public.sy_records enable row level security;
revoke all on table public.sy_records from public, anon, authenticated;
grant select, insert, update on table public.sy_records to service_role;
create index if not exists sy_kind_time on public.sy_records(kind, created_at desc);
notify pgrst, 'reload schema';
