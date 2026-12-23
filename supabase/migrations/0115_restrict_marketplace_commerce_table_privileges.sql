-- Preserve public product browsing and approved vendor/admin product management.
-- Order creation, payment, fulfilment and entitlement writes remain server-side.

revoke all privileges on table public.products
  from public, anon, authenticated;
grant select on table public.products to anon, authenticated;
grant insert, update, delete on table public.products to authenticated;

revoke all privileges on table public.orders
  from public, anon, authenticated;
grant select on table public.orders to authenticated;

revoke all privileges on table public.order_items
  from public, anon, authenticated;
grant select on table public.order_items to authenticated;

revoke all privileges on table public.download_entitlements
  from public, anon, authenticated;
grant select on table public.download_entitlements to authenticated;
