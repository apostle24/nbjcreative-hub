-- Persistent per-user hourly AI quota; server service role only.
create table public.nbj_ai_usage (
 user_id uuid not null,
 hour_start timestamptz not null,
 requests integer not null check (requests between 1 and 10),
 primary key (user_id, hour_start)
);
alter table public.nbj_ai_usage enable row level security;
revoke all on public.nbj_ai_usage from public, anon, authenticated;
grant select, insert, update, delete on public.nbj_ai_usage to service_role;

create function public.claim_nbj_ai_request(p_user_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare claimed integer;
begin
 if p_user_id is null then return false; end if;
 -- Retain only the current and recent usage buckets for this active user.
 delete from public.nbj_ai_usage where user_id = p_user_id and hour_start < date_trunc('hour', now()) - interval '24 hours';
 insert into public.nbj_ai_usage as usage (user_id, hour_start, requests)
 values (p_user_id, date_trunc('hour', now()), 1)
 on conflict (user_id, hour_start) do update set requests = usage.requests + 1
 where usage.requests < 10
 returning requests into claimed;
 return claimed is not null;
end $$;
revoke all on function public.claim_nbj_ai_request(uuid) from public, anon, authenticated;
grant execute on function public.claim_nbj_ai_request(uuid) to service_role;
