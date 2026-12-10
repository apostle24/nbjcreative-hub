-- Customer acknowledgement is separate from seller shipment delivery.
-- This does not change payment or order-level fulfilment state.

alter table public.order_items
  add column if not exists customer_received_at timestamptz,
  add column if not exists customer_received_by uuid references auth.users(id) on delete set null;

comment on column public.order_items.customer_received_at is
  'Timestamp when the authenticated customer confirmed receipt of this physical order item.';
comment on column public.order_items.customer_received_by is
  'Auth user who confirmed receipt; may be null if that account is later deleted.';

create or replace function public.confirm_physical_order_receipt(
  p_order_item_id uuid
)
returns table(received_at timestamptz, already_confirmed boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_item public.order_items%rowtype;
  v_order public.orders%rowtype;
  v_received_at timestamptz;
begin
  if v_user_id is null then
    raise exception 'Sign in to confirm receipt of your order.';
  end if;

  -- Lock the item first, matching the seller fulfilment RPC lock order.
  select oi.* into v_item
  from public.order_items oi
  where oi.id = p_order_item_id
  for update;

  if not found then
    raise exception 'This order item could not be found.';
  end if;

  select o.* into v_order
  from public.orders o
  where o.id = v_item.order_id
  for update;

  if v_order.customer_id is distinct from v_user_id then
    raise exception 'You can only confirm receipt for your own order.';
  end if;

  if v_order.payment_status <> 'paid' then
    raise exception 'Receipt can only be confirmed for a paid order.';
  end if;

  if v_item.product_type <> 'physical' then
    raise exception 'Receipt confirmation is available only for physical products.';
  end if;

  if v_item.item_fulfillment_status <> 'delivered' then
    raise exception 'The seller must mark this item as delivered before you can confirm receipt.';
  end if;

  -- Idempotent retry: never overwrite the original confirmation timestamp or actor.
  if v_item.customer_received_at is not null then
    return query select v_item.customer_received_at, true;
    return;
  end if;

  update public.order_items oi
  set customer_received_at = now(),
      customer_received_by = v_user_id
  where oi.id = p_order_item_id
  returning oi.customer_received_at into v_received_at;

  return query select v_received_at, false;
end;
$$;

revoke all on function public.confirm_physical_order_receipt(uuid)
  from public, anon, authenticated;
grant execute on function public.confirm_physical_order_receipt(uuid)
  to authenticated;
