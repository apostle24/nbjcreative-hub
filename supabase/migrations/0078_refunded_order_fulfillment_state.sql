-- Keep the parent fulfilment state consistent with a completed full-order refund.
-- Item-level shipment/service history is intentionally retained for audit; access and
-- further fulfilment are already blocked by orders.payment_status = 'refunded'.
create or replace function public.finalize_marketplace_refund(
  p_refund_request_id uuid,
  p_paystack_status text,
  p_paystack_refund_id text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_refund public.marketplace_refund_requests%rowtype;
  v_status text := lower(trim(coalesce(p_paystack_status,'')));
begin
  if p_refund_request_id is null or v_status not in
    ('pending','processing','needs_attention','failed','processed') then
    raise exception 'Invalid refund update.';
  end if;

  select * into v_refund
  from public.marketplace_refund_requests
  where id = p_refund_request_id
  for update;

  if not found then raise exception 'Refund request not found.'; end if;
  if v_refund.status = 'rejected' then raise exception 'Rejected refund cannot be updated.'; end if;
  if v_refund.status = 'processed' and v_status <> 'processed' then
    raise exception 'A processed refund cannot move backwards.';
  end if;

  update public.marketplace_refund_requests
  set status = v_status,
      paystack_status = v_status,
      paystack_refund_id = coalesce(nullif(p_paystack_refund_id,''), paystack_refund_id),
      processed_at = case when v_status = 'processed' then coalesce(processed_at, now()) else processed_at end,
      updated_at = now()
  where id = v_refund.id;

  if v_status = 'processed' then
    -- Full-order refunds cancel the parent fulfilment lifecycle. Preserve each
    -- item's shipment/service timestamps and notes as historical evidence.
    update public.orders
    set payment_status = 'refunded',
        fulfillment_status = 'cancelled'
    where id = v_refund.order_id
      and payment_status in ('paid','refunded');

    update public.download_entitlements
    set revoked_at = coalesce(revoked_at, now())
    where order_item_id in (
      select oi.id from public.order_items oi where oi.order_id = v_refund.order_id
    ) and revoked_at is null;
  end if;

  return v_status;
end;
$$;

revoke all on function public.finalize_marketplace_refund(uuid,text,text) from public, anon, authenticated;
grant execute on function public.finalize_marketplace_refund(uuid,text,text) to service_role;
