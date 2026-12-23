-- Preserve public category reads and the existing admin-managed category capability.
-- Wishlist clients need only read, add and remove their own saved products.

revoke all privileges on table public.categories
  from public, anon, authenticated;
grant select on table public.categories to anon, authenticated;
grant insert, update, delete on table public.categories to authenticated;

revoke all privileges on table public.wishlist_items
  from public, anon, authenticated;
grant select, insert, delete on table public.wishlist_items to authenticated;
