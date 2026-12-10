-- Fix PL/pgSQL output-column ambiguity in customer service revision requests.
-- RETURNS TABLE(service_status, service_revision_count) exposes an output
-- variable with the same name as the order_items column. Qualify the RHS.

create or replace function public.respond_to_service_delivery(
  p_order_item_id uuid,
  p_action text,
  p_note text default null
)
returns table(service_status text, service_revision_count integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item public.order_items%rowtype;
  v_order public.orders%rowtype;
  v_customer uuid := auth.uid();
begin
  if v_customer is null then
    raise exception 'Sign in to respond to this service delivery.';
  end if;
  if p_action not in ('revision_requested','completed') then
    raise exception 'Choose request revision or accept completed work.';
  end if;

  select oi.* into v_item
  from public.order_items as oi
  join public.orders as customer_order on customer_order.id = oi.order_id
  where oi.id = p_order_item_id
    and oi.product_type = 'online_service'
    and customer_order.customer_id = v_customer
  for update of oi;
  if not found then
    raise exception 'This service order was not found in your account.';
  end if;

  select customer_order.* into v_order
  from public.orders as customer_order
  where customer_order.id = v_item.order_id
  for update;
  if v_order.payment_status <> 'paid' then
    raise exception 'Only paid service orders can be reviewed.';
  end if;
  if v_item.service_status <> 'submitted' then
    raise exception 'The seller must submit the work before you can review it.';
  end if;

  if p_action = 'revision_requested' then
    if nullif(trim(coalesce(p_note,'')), '') is null then
      raise exception 'Describe the change you need before requesting a revision.';
    end if;

    update public.order_items as item
    set service_status = 'revision_requested',
        service_customer_note = trim(p_note),
        service_revision_count = item.service_revision_count + 1
    where item.id = p_order_item_id;

    return query
    select 'revision_requested'::text, v_item.service_revision_count + 1;
  else
    update public.order_items as item
    set service_status = 'completed',
        service_customer_note = nullif(trim(coalesce(p_note,'')), ''),
        service_completed_at = now()
    where item.id = p_order_item_id;

    update public.orders as customer_order
    set fulfillment_status = case
      when not exists (
        select 1 from public.order_items as item
        where item.order_id = v_order.id
          and item.product_type <> 'digital'
          and not (
            (item.product_type = 'physical' and item.item_fulfillment_status = 'delivered')
            or (item.product_type = 'online_service' and item.service_status = 'completed')
          )
      ) then 'fulfilled'::public.order_fulfillment_status
      when exists (
        select 1 from public.order_items as item
        where item.order_id = v_order.id
          and item.product_type <> 'digital'
          and (
            (item.product_type = 'physical' and item.item_fulfillment_status <> 'unfulfilled')
            or (item.product_type = 'online_service' and item.service_status <> 'not_started')
          )
      ) then 'partially_fulfilled'::public.order_fulfillment_status
      else 'unfulfilled'::public.order_fulfillment_status
    end
    where customer_order.id = v_order.id;

    return query select 'completed'::text, v_item.service_revision_count;
  end if;
end;
$$;

revoke all on function public.respond_to_service_delivery(uuid,text,text) from public, anon;
grant execute on function public.respond_to_service_delivery(uuid,text,text) to authenticated;
