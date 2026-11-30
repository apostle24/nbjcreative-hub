-- Keep refunded Marketplace orders and line items out of active fulfilment
-- while preserving shipment and service-delivery history.
alter table public.order_items
  drop constraint if exists order_items_item_fulfillment_status_check,
  drop constraint if exists order_items_service_status_check;

alter table public.order_items
  add constraint order_items_item_fulfillment_status_check
    check (item_fulfillment_status in ('unfulfilled','processing','shipped','delivered','fulfilled','refunded')),
  add constraint order_items_service_status_check
    check (service_status in ('not_started','in_progress','submitted','revision_requested','completed','refunded'));

alter table public.customer_notifications
  drop constraint if exists customer_notifications_notification_type_check;
alter table public.customer_notifications
  add constraint customer_notifications_notification_type_check
  check (notification_type in (
    'order_paid','download_ready','review_status','account','announcement',
    'work_application','refund_status'
  ));

alter table public.vendor_notifications
  drop constraint if exists vendor_notifications_notification_type_check;
alter table public.vendor_notifications
  add constraint vendor_notifications_notification_type_check
  check (notification_type in (
    'store_status','product_status','new_order','announcement','order_refunded'
  ));

create or replace function public.notify_marketplace_order_refunded()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v record;
begin
  if new.payment_status = 'refunded'
     and old.payment_status is distinct from 'refunded' then
    if new.customer_id is not null then
      insert into public.customer_notifications(
        customer_id, notification_type, title, message, action_url
      ) values (
        new.customer_id, 'refund_status', 'Your refund has been processed',
        'The refund for order ' || new.reference || ' has been processed and digital access revoked. Shipment and service-delivery history remains in your order record. If a parcel is already in transit, contact the seller or support for next steps.',
        '/account/orders'
      );
    end if;

    for v in
      select distinct vp.id as vendor_id
      from public.order_items oi
      left join public.products p on p.id = oi.product_id
      join public.vendor_profiles vp on vp.id = coalesce(oi.vendor_id, p.vendor_id)
      where oi.order_id = new.id
    loop
      insert into public.vendor_notifications(
        vendor_id, notification_type, title, message, action_url
      ) values (
        v.vendor_id, 'order_refunded', 'A customer order was refunded',
        'Order ' || new.reference || ' has been refunded. Further fulfilment actions are closed in NBJCreative Hub; preserve existing tracking and delivery history and coordinate any in-transit parcel with the customer.',
        '/vendor/orders'
      );
    end loop;
  end if;
  return new;
end;
$$;

revoke all on function public.notify_marketplace_order_refunded() from public, anon, authenticated;

drop trigger if exists marketplace_order_refunded_notification on public.orders;
create trigger marketplace_order_refunded_notification
after update of payment_status on public.orders
for each row execute function public.notify_marketplace_order_refunded();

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
    update public.orders
    set payment_status = 'refunded',
        fulfillment_status = 'cancelled'
    where id = v_refund.order_id and payment_status = 'paid';

    -- Keep carrier, tracking, delivery notes, timestamps and uploaded files.
    -- The explicit item state prevents the order from being mistaken for active work.
    update public.order_items
    set item_fulfillment_status = case
          when product_type = 'physical' then 'refunded'
          else item_fulfillment_status
        end,
        service_status = case
          when product_type = 'online_service' then 'refunded'
          else service_status
        end
    where order_id = v_refund.order_id;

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

comment on function public.finalize_marketplace_refund(uuid,text,text) is
  'Finalizes Paystack refund states. On processed refunds, closes order and item fulfilment, revokes digital entitlements, and preserves physical/service delivery history.';
