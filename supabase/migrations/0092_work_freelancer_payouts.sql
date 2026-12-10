-- Work freelancers need a payout destination and a reviewed withdrawal workflow.
create table if not exists public.work_freelancer_payout_methods (
  id uuid primary key default gen_random_uuid(),
  freelancer_id uuid not null unique references public.profiles(id) on delete cascade,
  method_type text not null check (method_type in ('bank','mobile_money')),
  country_code char(2) not null,
  currency char(3) not null,
  provider_name text not null,
  account_name text not null,
  destination_reference text not null,
  branch_name text,
  updated_at timestamptz not null default now()
);

create table if not exists public.work_freelancer_payout_requests (
  id uuid primary key default gen_random_uuid(),
  freelancer_id uuid not null references public.profiles(id) on delete restrict,
  amount numeric(12,2) not null check (amount > 0),
  currency char(3) not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected','paid')),
  payout_method_snapshot jsonb not null,
  freelancer_note text,
  admin_note text,
  requested_at timestamptz not null default now(),
  reviewed_at timestamptz,
  paid_at timestamptz,
  reviewed_by uuid references public.profiles(id) on delete set null,
  paid_by uuid references public.profiles(id) on delete set null
);

create unique index if not exists work_freelancer_payout_requests_one_active
  on public.work_freelancer_payout_requests(freelancer_id,currency)
  where status in ('pending','approved');
create index if not exists work_freelancer_payout_requests_recent
  on public.work_freelancer_payout_requests(requested_at desc);
create index if not exists work_freelancer_payout_requests_freelancer
  on public.work_freelancer_payout_requests(freelancer_id,requested_at desc);

alter table public.work_freelancer_earnings
  add column if not exists payout_request_id uuid
  references public.work_freelancer_payout_requests(id) on delete set null;
create index if not exists work_freelancer_earnings_payout_request
  on public.work_freelancer_earnings(payout_request_id) where payout_request_id is not null;

alter table public.work_freelancer_payout_methods enable row level security;
alter table public.work_freelancer_payout_requests enable row level security;
revoke all on public.work_freelancer_payout_methods from public, anon, authenticated;
revoke all on public.work_freelancer_payout_requests from public, anon, authenticated;
grant all on public.work_freelancer_payout_methods to service_role;
grant all on public.work_freelancer_payout_requests to service_role;

create or replace function public.request_work_freelancer_payout(
  p_currency text,
  p_freelancer_note text default null
)
returns table(request_id uuid, amount numeric, currency char(3))
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_freelancer_id uuid := auth.uid();
  v_currency char(3);
  v_method public.work_freelancer_payout_methods%rowtype;
  v_available numeric(12,2);
  v_earning_count integer;
  v_updated_count integer;
  v_request_id uuid;
  v_note text := nullif(trim(coalesce(p_freelancer_note,'')), '');
begin
  if v_freelancer_id is null then
    raise exception 'Sign in before requesting a Work payout.';
  end if;
  if length(trim(coalesce(p_currency,''))) <> 3 then
    raise exception 'Choose a valid payout currency.';
  end if;
  v_currency := upper(trim(p_currency))::char(3);
  if length(coalesce(v_note,'')) > 1000 then
    raise exception 'Payout note is too long.';
  end if;

  perform 1 from public.profiles where id = v_freelancer_id for update;
  if not found then raise exception 'Freelancer profile was not found.'; end if;

  select * into v_method
  from public.work_freelancer_payout_methods
  where freelancer_id = v_freelancer_id;

  if not found then raise exception 'Add a payout destination before requesting payment.'; end if;
  if upper(trim(v_method.currency::text)) <> v_currency::text then
    raise exception 'Your saved payout destination must use the same currency as your available Work earnings.';
  end if;

  if exists (
    select 1 from public.work_freelancer_payout_requests
    where freelancer_id = v_freelancer_id and currency = v_currency
      and status in ('pending','approved')
  ) then
    raise exception 'A payout request for this currency is already being processed.';
  end if;

  select coalesce(sum(amount),0)::numeric(12,2), count(*)::integer
  into v_available, v_earning_count
  from public.work_freelancer_earnings
  where freelancer_id = v_freelancer_id and currency = v_currency and status = 'available';

  if v_available <= 0 or v_earning_count = 0 then
    raise exception 'There is no available Work earnings balance in this currency.';
  end if;

  insert into public.work_freelancer_payout_requests(
    freelancer_id,amount,currency,status,payout_method_snapshot,freelancer_note
  ) values (
    v_freelancer_id,v_available,v_currency,'pending',
    jsonb_build_object(
      'method_type',v_method.method_type,
      'country_code',v_method.country_code,
      'currency',v_method.currency,
      'provider_name',v_method.provider_name,
      'account_name',v_method.account_name,
      'destination_reference',v_method.destination_reference,
      'branch_name',v_method.branch_name
    ),
    v_note
  ) returning id into v_request_id;

  update public.work_freelancer_earnings
  set status = 'requested', payout_request_id = v_request_id
  where freelancer_id = v_freelancer_id and currency = v_currency and status = 'available';
  get diagnostics v_updated_count = row_count;
  if v_updated_count <> v_earning_count then
    raise exception 'The available earnings changed while the payout was being requested. Please retry.';
  end if;

  return query select v_request_id,v_available,v_currency;
end;
$$;

revoke all on function public.request_work_freelancer_payout(text,text) from public, anon;
grant execute on function public.request_work_freelancer_payout(text,text) to authenticated;

create or replace function public.review_work_freelancer_payout(
  p_request_id uuid,
  p_action text,
  p_admin_note text,
  p_admin_id uuid,
  p_confirm_external_payment boolean default false
)
returns table(request_id uuid, status text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request public.work_freelancer_payout_requests%rowtype;
  v_admin_role text;
  v_updated_count integer;
  v_note text := nullif(trim(coalesce(p_admin_note,'')), '');
begin
  select role::text into v_admin_role from public.profiles where id = p_admin_id;
  if coalesce(v_admin_role,'') <> 'admin' then raise exception 'Administrator permission is required.'; end if;
  if length(coalesce(v_note,'')) > 1000 then raise exception 'Administrator note is too long.'; end if;

  select * into v_request from public.work_freelancer_payout_requests
  where id = p_request_id for update;
  if not found then raise exception 'Work payout request was not found.'; end if;

  if p_action = 'approve' and v_request.status = 'pending' then
    update public.work_freelancer_payout_requests
    set status = 'approved', admin_note = coalesce(v_note,admin_note),
        reviewed_at = now(), reviewed_by = p_admin_id
    where id = p_request_id;
  elsif p_action = 'reject' and v_request.status = 'pending' then
    update public.work_freelancer_payout_requests
    set status = 'rejected', admin_note = coalesce(v_note,admin_note),
        reviewed_at = now(), reviewed_by = p_admin_id
    where id = p_request_id;
    update public.work_freelancer_earnings
    set status = 'available', payout_request_id = null
    where payout_request_id = p_request_id and status = 'requested';
    get diagnostics v_updated_count = row_count;
    if v_updated_count = 0 then raise exception 'No requested earnings were found to release.'; end if;
  elsif p_action = 'paid' and v_request.status = 'approved' and p_confirm_external_payment then
    update public.work_freelancer_payout_requests
    set status = 'paid', admin_note = coalesce(v_note,admin_note),
        paid_at = now(), paid_by = p_admin_id
    where id = p_request_id;
    update public.work_freelancer_earnings
    set status = 'paid', paid_at = now()
    where payout_request_id = p_request_id and status = 'requested';
    get diagnostics v_updated_count = row_count;
    if v_updated_count = 0 then raise exception 'No requested earnings were found to mark as paid.'; end if;
  else
    raise exception 'This Work payout request cannot move to the requested status.';
  end if;

  return query select r.id,r.status
  from public.work_freelancer_payout_requests r where r.id = p_request_id;
end;
$$;

revoke all on function public.review_work_freelancer_payout(uuid,text,text,uuid,boolean) from public, anon, authenticated;
grant execute on function public.review_work_freelancer_payout(uuid,text,text,uuid,boolean) to service_role;
