-- Fix PL/pgSQL output-column ambiguity in Work freelancer payout review.
-- RETURNS TABLE(status text) creates a PL/pgSQL output variable named status.
-- Qualify earnings columns in both release and paid-settlement updates.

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
  select profile.role::text into v_admin_role
  from public.profiles as profile
  where profile.id = p_admin_id;
  if coalesce(v_admin_role,'') <> 'admin' then
    raise exception 'Administrator permission is required.';
  end if;
  if length(coalesce(v_note,'')) > 1000 then
    raise exception 'Administrator note is too long.';
  end if;

  select payout_request.* into v_request
  from public.work_freelancer_payout_requests as payout_request
  where payout_request.id = p_request_id
  for update;
  if not found then
    raise exception 'Work payout request was not found.';
  end if;

  if p_action = 'approve' and v_request.status = 'pending' then
    update public.work_freelancer_payout_requests as payout_request
    set status = 'approved',
        admin_note = coalesce(v_note,payout_request.admin_note),
        reviewed_at = now(),
        reviewed_by = p_admin_id
    where payout_request.id = p_request_id;

  elsif p_action = 'reject' and v_request.status = 'pending' then
    update public.work_freelancer_payout_requests as payout_request
    set status = 'rejected',
        admin_note = coalesce(v_note,payout_request.admin_note),
        reviewed_at = now(),
        reviewed_by = p_admin_id
    where payout_request.id = p_request_id;

    update public.work_freelancer_earnings as earning
    set status = 'available',
        payout_request_id = null
    where earning.payout_request_id = p_request_id
      and earning.status = 'requested';
    get diagnostics v_updated_count = row_count;
    if v_updated_count = 0 then
      raise exception 'No requested earnings were found to release.';
    end if;

  elsif p_action = 'paid' and v_request.status = 'approved' and p_confirm_external_payment then
    update public.work_freelancer_payout_requests as payout_request
    set status = 'paid',
        admin_note = coalesce(v_note,payout_request.admin_note),
        paid_at = now(),
        paid_by = p_admin_id
    where payout_request.id = p_request_id;

    update public.work_freelancer_earnings as earning
    set status = 'paid',
        paid_at = now()
    where earning.payout_request_id = p_request_id
      and earning.status = 'requested';
    get diagnostics v_updated_count = row_count;
    if v_updated_count = 0 then
      raise exception 'No requested earnings were found to mark as paid.';
    end if;

  else
    raise exception 'This Work payout request cannot move to the requested status.';
  end if;

  return query
  select payout_request.id,payout_request.status
  from public.work_freelancer_payout_requests as payout_request
  where payout_request.id = p_request_id;
end;
$$;

revoke all on function public.review_work_freelancer_payout(uuid,text,text,uuid,boolean) from public, anon, authenticated;
grant execute on function public.review_work_freelancer_payout(uuid,text,text,uuid,boolean) to service_role;
