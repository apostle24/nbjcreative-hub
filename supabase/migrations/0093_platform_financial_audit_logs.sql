-- A central, admin-only audit trail for payout and payout-destination events.
create table if not exists public.platform_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  before_data jsonb,
  after_data jsonb,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists platform_audit_logs_created_at_idx
  on public.platform_audit_logs(created_at desc);
create index if not exists platform_audit_logs_actor_idx
  on public.platform_audit_logs(actor_id,created_at desc) where actor_id is not null;
create index if not exists platform_audit_logs_entity_idx
  on public.platform_audit_logs(entity_type,entity_id,created_at desc);

alter table public.platform_audit_logs enable row level security;
revoke all on public.platform_audit_logs from public,anon,authenticated;
grant all on public.platform_audit_logs to service_role;

create or replace function public.capture_payout_audit_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid;
  v_action text;
  v_entity_type text;
  v_entity_id text;
  v_before jsonb;
  v_after jsonb;
  v_metadata jsonb := '{}'::jsonb;
begin
  if tg_table_name = 'vendor_payout_requests' then
    v_entity_type := 'vendor_payout_request';
    v_entity_id := new.id::text;
    if tg_op = 'INSERT' then
      select owner_id into v_actor_id from public.vendor_profiles where id = new.vendor_id;
      v_action := 'vendor_payout.requested';
      v_after := jsonb_build_object('status',new.status,'amount',new.amount,'currency',new.currency);
      v_metadata := jsonb_build_object('method_type',new.payout_method_snapshot->>'method_type');
    elsif old.status is distinct from new.status then
      v_actor_id := coalesce(new.paid_by,new.reviewed_by);
      v_action := 'vendor_payout.' || new.status;
      v_before := jsonb_build_object('status',old.status);
      v_after := jsonb_build_object('status',new.status,'amount',new.amount,'currency',new.currency);
      v_metadata := jsonb_build_object('method_type',new.payout_method_snapshot->>'method_type');
    else
      return new;
    end if;
  elsif tg_table_name = 'work_freelancer_payout_requests' then
    v_entity_type := 'work_freelancer_payout_request';
    v_entity_id := new.id::text;
    if tg_op = 'INSERT' then
      v_actor_id := new.freelancer_id;
      v_action := 'work_freelancer_payout.requested';
      v_after := jsonb_build_object('status',new.status,'amount',new.amount,'currency',new.currency);
      v_metadata := jsonb_build_object('method_type',new.payout_method_snapshot->>'method_type');
    elsif old.status is distinct from new.status then
      v_actor_id := coalesce(new.paid_by,new.reviewed_by);
      v_action := 'work_freelancer_payout.' || new.status;
      v_before := jsonb_build_object('status',old.status);
      v_after := jsonb_build_object('status',new.status,'amount',new.amount,'currency',new.currency);
      v_metadata := jsonb_build_object('method_type',new.payout_method_snapshot->>'method_type');
    else
      return new;
    end if;
  elsif tg_table_name = 'vendor_payout_methods' then
    v_entity_type := 'vendor_payout_method';
    v_entity_id := new.vendor_id::text;
    select owner_id into v_actor_id from public.vendor_profiles where id = new.vendor_id;
    v_action := case when tg_op = 'INSERT' then 'vendor_payout_method.created' else 'vendor_payout_method.updated' end;
    if tg_op = 'UPDATE' then
      v_before := jsonb_build_object('method_type',old.method_type,'country_code',old.country_code,'currency',old.currency,'provider_name',old.provider_name);
    end if;
    v_after := jsonb_build_object('method_type',new.method_type,'country_code',new.country_code,'currency',new.currency,'provider_name',new.provider_name);
  elsif tg_table_name = 'work_freelancer_payout_methods' then
    v_entity_type := 'work_freelancer_payout_method';
    v_entity_id := new.freelancer_id::text;
    v_actor_id := new.freelancer_id;
    v_action := case when tg_op = 'INSERT' then 'work_freelancer_payout_method.created' else 'work_freelancer_payout_method.updated' end;
    if tg_op = 'UPDATE' then
      v_before := jsonb_build_object('method_type',old.method_type,'country_code',old.country_code,'currency',old.currency,'provider_name',old.provider_name);
    end if;
    v_after := jsonb_build_object('method_type',new.method_type,'country_code',new.country_code,'currency',new.currency,'provider_name',new.provider_name);
  else
    return new;
  end if;

  insert into public.platform_audit_logs(actor_id,action,entity_type,entity_id,before_data,after_data,metadata)
  values (v_actor_id,v_action,v_entity_type,v_entity_id,v_before,v_after,coalesce(v_metadata,'{}'::jsonb));
  return new;
end;
$$;

revoke all on function public.capture_payout_audit_event() from public,anon,authenticated;
grant execute on function public.capture_payout_audit_event() to service_role;

drop trigger if exists vendor_payout_requests_audit on public.vendor_payout_requests;
create trigger vendor_payout_requests_audit
after insert or update of status on public.vendor_payout_requests
for each row execute function public.capture_payout_audit_event();

drop trigger if exists work_freelancer_payout_requests_audit on public.work_freelancer_payout_requests;
create trigger work_freelancer_payout_requests_audit
after insert or update of status on public.work_freelancer_payout_requests
for each row execute function public.capture_payout_audit_event();

drop trigger if exists vendor_payout_methods_audit on public.vendor_payout_methods;
create trigger vendor_payout_methods_audit
after insert or update on public.vendor_payout_methods
for each row execute function public.capture_payout_audit_event();

drop trigger if exists work_freelancer_payout_methods_audit on public.work_freelancer_payout_methods;
create trigger work_freelancer_payout_methods_audit
after insert or update on public.work_freelancer_payout_methods
for each row execute function public.capture_payout_audit_event();
