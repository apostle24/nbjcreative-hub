-- Fix PL/pgSQL output-column ambiguity in Work freelancer payout requests.
-- The RETURNS TABLE output column names are PL/pgSQL variables. Qualify every
-- referenced table column so the payout request can be created reliably.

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

  perform 1 from public.profiles as profile
  where profile.id = v_freelancer_id
  for update;
  if not found then
    raise exception 'Freelancer profile was not found.';
  end if;

  select method.* into v_method
  from public.work_freelancer_payout_methods as method
  where method.freelancer_id = v_freelancer_id;

  if not found then
    raise exception 'Add a payout destination before requesting payment.';
  end if;
  if upper(trim(v_method.currency::text)) <> v_currency::text then
    raise exception 'Your saved payout destination must use the same currency as your available Work earnings.';
  end if;

  if exists (
    select 1
    from public.work_freelancer_payout_requests as payout_request
    where payout_request.freelancer_id = v_freelancer_id
      and payout_request.currency = v_currency
      and payout_request.status in ('pending','approved')
  ) then
    raise exception 'A payout request for this currency is already being processed.';
  end if;

  select coalesce(sum(earning.amount),0)::numeric(12,2), count(*)::integer
  into v_available, v_earning_count
  from public.work_freelancer_earnings as earning
  where earning.freelancer_id = v_freelancer_id
    and earning.currency = v_currency
    and earning.status = 'available';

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

  update public.work_freelancer_earnings as earning
  set status = 'requested',
      payout_request_id = v_request_id
  where earning.freelancer_id = v_freelancer_id
    and earning.currency = v_currency
    and earning.status = 'available';
  get diagnostics v_updated_count = row_count;

  if v_updated_count <> v_earning_count then
    raise exception 'The available earnings changed while the payout was being requested. Please retry.';
  end if;

  return query select v_request_id,v_available,v_currency;
end;
$$;

revoke all on function public.request_work_freelancer_payout(text,text) from public, anon;
grant execute on function public.request_work_freelancer_payout(text,text) to authenticated;
