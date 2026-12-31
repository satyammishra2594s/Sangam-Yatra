-- Separate from the existing private booking and credential store.
create table if not exists public.sy_analytics (
  id uuid primary key,
  kind text not null check (kind in ('visits','tourism')),
  revision integer not null default 1,
  created_at timestamptz not null default now(),
  payload jsonb not null
);
alter table public.sy_analytics enable row level security;
revoke all on public.sy_analytics from public, anon, authenticated;
grant select, insert, update on public.sy_analytics to service_role;
create index if not exists sy_analytics_time on public.sy_analytics(kind,created_at desc,id desc);
create schema if not exists sy_metrics_private;
revoke all on schema sy_metrics_private from public, anon, authenticated;
create table if not exists sy_metrics_private.keys(name text primary key, verifier bytea not null);
alter table sy_metrics_private.keys enable row level security;
revoke all on sy_metrics_private.keys from public, anon, authenticated;
create or replace function public.sy_metrics_bridge(token text, bucket text, record_id uuid default null, body jsonb default null, expected integer default 0, skip_rows integer default 0)
returns table(id uuid,kind text,revision integer,payload jsonb)
language plpgsql security definer set search_path = '' as $$
begin
 if bucket is null or bucket not in ('visits','tourism') or not exists
  (select 1 from sy_metrics_private.keys k where k.name='production' and k.verifier=sha256(convert_to(token,'UTF8')))
 then raise insufficient_privilege; end if;
 if body is null then
  return query select a.id,a.kind,a.revision,a.payload from public.sy_analytics a
   where a.kind=bucket and (record_id is null or a.id=record_id)
   order by a.created_at desc,a.id desc limit 100 offset greatest(skip_rows,0);
 elsif expected=0 then
  return query insert into public.sy_analytics as a (id,kind,payload)
   values (record_id,bucket,body) returning a.id,a.kind,a.revision,a.payload;
 else
  return query update public.sy_analytics a set payload=body,revision=a.revision+1
   where a.id=record_id and a.kind=bucket and a.revision=expected
   returning a.id,a.kind,a.revision,a.payload;
 end if;
end;
$$;
revoke all on function public.sy_metrics_bridge from public, authenticated;
grant execute on function public.sy_metrics_bridge to anon;
notify pgrst, 'reload schema';
