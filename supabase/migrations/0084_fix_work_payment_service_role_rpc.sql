-- Restrict Paystack fulfilment to the server-side service role. The webhook
-- uses a service-role JWT, for which auth.uid() is intentionally null.
create or replace function public.fulfill_work_milestone_payment(
  p_reference text, p_transaction_id text, p_amount_subunits bigint, p_currency text
) returns table(payment_id uuid, milestone_id uuid, already_paid boolean)
language plpgsql security definer set search_path = ''
as $$
declare v_payment public.work_milestone_payments%rowtype;
begin
  if coalesce(auth.role(),'') <> 'service_role' then raise exception 'Not authorised.'; end if;
  if coalesce(trim(p_reference),'') = '' or coalesce(trim(p_transaction_id),'') = ''
     or p_amount_subunits is null or p_amount_subunits < 1
     or char_length(coalesce(trim(p_currency),'')) <> 3 then raise exception 'Invalid verified Work payment details.'; end if;
  select * into v_payment from public.work_milestone_payments where reference=trim(p_reference) for update;
  if not found then raise exception 'Work milestone payment reference was not found.'; end if;
  if round(v_payment.amount*100)::bigint <> p_amount_subunits or upper(v_payment.currency) <> upper(trim(p_currency)) then
    raise exception 'Verified payment amount or currency does not match the milestone.';
  end if;
  if v_payment.status='failed' then raise exception 'This milestone payment has been marked failed.'; end if;
  if v_payment.status='paid' and v_payment.paystack_transaction_id is distinct from trim(p_transaction_id) then
    raise exception 'This payment reference is already linked to another transaction.';
  end if;
  if v_payment.status <> 'paid' then
    update public.work_milestone_payments set status='paid',paystack_transaction_id=trim(p_transaction_id),paid_at=coalesce(paid_at,now()) where id=v_payment.id;
  end if;
  return query select v_payment.id,v_payment.milestone_id,(v_payment.status='paid');
end;
$$;
revoke all on function public.fulfill_work_milestone_payment(text,text,bigint,text) from public, anon, authenticated;
grant execute on function public.fulfill_work_milestone_payment(text,text,bigint,text) to service_role;