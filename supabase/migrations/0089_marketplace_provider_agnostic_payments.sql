-- Add provider-aware Marketplace order creation and idempotent payment fulfillment.
-- The existing Paystack functions remain unchanged for backward compatibility.
-- One pending hosted checkout per order prevents accidental duplicate payment sessions.
create table if not exists public.marketplace_payment_attempts (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  provider text not null check (provider in ('flutterwave')),
  tx_ref text not null unique,
  amount numeric(12,2) not null check (amount > 0),
  currency char(3) not null,
  checkout_url text,
  status text not null default 'pending' check (status in ('pending','paid','failed')),
  transaction_id text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists marketplace_payment_attempts_one_pending_per_order
  on public.marketplace_payment_attempts(order_id, provider)
  where status = 'pending';
create index if not exists marketplace_payment_attempts_order_created_idx
  on public.marketplace_payment_attempts(order_id, created_at desc);
alter table public.marketplace_payment_attempts enable row level security;
revoke all on public.marketplace_payment_attempts from public, anon, authenticated;
grant select, insert, update on public.marketplace_payment_attempts to service_role;

create or replace function public.create_pending_order_with_provider(
  p_items jsonb,
  p_shipping jsonb default '{}'::jsonb,
  p_provider text default 'paystack'
)
returns table(
  order_id uuid,
  order_reference text,
  order_amount numeric,
  order_currency char(3),
  payment_provider text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_provider text;
  v_order record;
begin
  v_provider := lower(trim(coalesce(p_provider, '')));
  if v_provider not in ('paystack', 'flutterwave') then
    raise exception 'Unsupported marketplace payment provider.';
  end if;

  for v_order in
    select * from public.create_pending_order(p_items, p_shipping)
  loop
    update public.orders
    set provider = v_provider
    where id = v_order.order_id and payment_status = 'pending';
    if not found then
      raise exception 'Could not assign the payment provider to the new order.';
    end if;
    return query select
      v_order.order_id,
      v_order.order_reference,
      v_order.order_amount,
      v_order.order_currency,
      v_provider;
  end loop;
end;
$$;

revoke all on function public.create_pending_order_with_provider(jsonb,jsonb,text) from public, anon;
grant execute on function public.create_pending_order_with_provider(jsonb,jsonb,text) to authenticated;


CREATE OR REPLACE FUNCTION public.fulfill_marketplace_payment(p_provider text, p_order_reference text, p_transaction_id text, p_event_id text, p_amount_subunits bigint, p_currency text, p_safe_metadata jsonb DEFAULT '{}'::jsonb)
 RETURNS TABLE(order_id uuid, order_reference text, already_paid boolean, entitlement_count integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_order public.orders%rowtype;
  v_provider text;
  v_entitlements integer := 0;
  v_already_paid boolean := false;
  v_item record;
  v_existing_event public.payment_events%rowtype;
begin
  v_provider := lower(trim(coalesce(p_provider, '')));
  if v_provider not in ('paystack', 'flutterwave') then
    raise exception 'Unsupported marketplace payment provider.';
  end if;
  if p_order_reference is null or length(trim(p_order_reference)) = 0
     or p_transaction_id is null or length(trim(p_transaction_id)) = 0
     or p_event_id is null or length(trim(p_event_id)) = 0
     or p_amount_subunits is null or p_amount_subunits < 1
     or p_currency is null or length(trim(p_currency)) <> 3 then
    raise exception 'Invalid verified payment details.';
  end if;

  select * into v_order from public.orders
  where reference = trim(p_order_reference) and provider = v_provider
  for update;
  if not found then raise exception 'Matching order was not found.'; end if;

  if round(v_order.amount * 100)::bigint <> p_amount_subunits
     or upper(trim(v_order.currency)) <> upper(trim(p_currency)) then
    raise exception 'Verified payment amount or currency does not match the order.';
  end if;

  v_already_paid := v_order.payment_status = 'paid';
  if v_already_paid and not exists (
    select 1 from public.payment_events pe
    where pe.provider = v_provider
      and pe.reference = trim(p_order_reference)
      and pe.safe_metadata->>'transaction_id' = trim(p_transaction_id)
  ) then
    raise exception 'This order has already been paid with a different transaction. Manual payment review is required.';
  end if;
  if v_order.payment_status = 'refunded' then raise exception 'This order has been refunded.'; end if;
  if v_order.payment_status = 'failed' then raise exception 'This order is no longer payable.'; end if;

  select * into v_existing_event from public.payment_events
  where provider = v_provider and provider_event_id = trim(p_event_id);
  if found and (v_existing_event.reference <> trim(p_order_reference)
      or coalesce(v_existing_event.safe_metadata->>'transaction_id','') <> trim(p_transaction_id)) then
    raise exception 'This payment event has already been used for a different transaction.';
  end if;

  if not v_already_paid then
    for v_item in
      select oi.product_id, oi.quantity, oi.product_title, oi.product_type
      from public.order_items oi where oi.order_id = v_order.id
      order by oi.product_id
    loop
      if v_item.product_type = 'physical' then
        -- New orders must have a live reservation. Legacy pre-migration orders
        -- without a reservation use a one-time atomic stock deduction.
        update public.marketplace_stock_reservations
        set status = 'committed', updated_at = now()
        where order_id = v_order.id and product_id = v_item.product_id
          and status = 'reserved' and expires_at > now();
        if not found and not exists (
          select 1 from public.marketplace_stock_reservations r
          where r.order_id = v_order.id and r.product_id = v_item.product_id
        ) then
          update public.products
          set inventory_quantity = inventory_quantity - v_item.quantity
          where id = v_item.product_id and product_type = 'physical'
            and inventory_quantity is not null and inventory_quantity >= v_item.quantity;
          if not found then
            raise exception 'Payment received but stock is no longer available for %. Contact support; do not pay again.', v_item.product_title;
          end if;
        elsif not found then
          raise exception 'The stock reservation for % has expired. Contact support before making another payment.', v_item.product_title;
        end if;
      end if;
    end loop;
  end if;

  insert into public.payment_events (provider, provider_event_id, reference, event_type,
    verified, processing_status, safe_metadata, processed_at)
  values (v_provider, trim(p_event_id), trim(p_order_reference), 'charge.success',
    true, 'processed',
    coalesce(p_safe_metadata, '{}'::jsonb) || jsonb_build_object('transaction_id', trim(p_transaction_id)), now())
  on conflict (provider, provider_event_id) do nothing;

  update public.orders
  set payment_status = 'paid',
      paid_at = coalesce(paid_at, now()),
      fulfillment_status = case
        when not exists (
          select 1 from public.order_items oi
          where oi.order_id = v_order.id and oi.product_type <> 'digital'
        ) then 'fulfilled'::public.order_fulfillment_status
        else 'unfulfilled'::public.order_fulfillment_status
      end
  where id = v_order.id and payment_status in ('pending', 'paid');

  insert into public.download_entitlements (order_item_id, customer_id, product_file_id)
  select oi.id, v_order.customer_id, pf.id
  from public.order_items oi
  join public.product_files pf on pf.product_id = oi.product_id
  where oi.order_id = v_order.id
    and oi.product_type = 'digital'
    and v_order.customer_id is not null
  on conflict (order_item_id, product_file_id) do nothing;
  get diagnostics v_entitlements = row_count;

  return query select v_order.id, v_order.reference, v_already_paid, v_entitlements;
end;
$function$;

revoke all on function public.fulfill_marketplace_payment(text,text,text,text,bigint,text,jsonb) from public, anon, authenticated;
grant execute on function public.fulfill_marketplace_payment(text,text,text,text,bigint,text,jsonb) to service_role;
