-- NBJCreative Hub: preserve purchase-time vendor attribution in sales reporting.
-- order_items.vendor_id is the vendor snapshot captured when the order is created.
-- Do not infer historical ownership through the product's current vendor_id.
create or replace function public.get_vendor_sales()
returns table (
  order_reference text,
  product_title text,
  quantity integer,
  unit_price numeric,
  currency text,
  payment_status public.order_payment_status,
  order_created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    o.reference,
    oi.product_title,
    oi.quantity,
    oi.unit_price,
    oi.currency,
    o.payment_status,
    o.created_at
  from public.order_items oi
  join public.orders o on o.id = oi.order_id
  join public.vendor_profiles v on v.id = oi.vendor_id
  where v.owner_id = (select auth.uid())
    and v.status = 'approved'
  order by o.created_at desc
  limit 500;
$$;

revoke all on function public.get_vendor_sales() from public;
revoke all on function public.get_vendor_sales() from anon;
grant execute on function public.get_vendor_sales() to authenticated;

comment on function public.get_vendor_sales() is
  'Returns limited, non-identifying sales rows using the vendor snapshot stored on each order item. Does not expose customer email or personal details.';
