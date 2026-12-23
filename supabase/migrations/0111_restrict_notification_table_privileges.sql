-- Restrict direct client access to notification inbox tables.
-- Browser clients only need to read their own notifications and update read_at.
-- Inserts are performed by trusted server routes and SECURITY DEFINER triggers.

revoke all privileges on table public.customer_notifications
  from public, anon, authenticated;
revoke all privileges on table public.vendor_notifications
  from public, anon, authenticated;

grant select on table public.customer_notifications to authenticated;
grant update (read_at) on table public.customer_notifications to authenticated;

grant select on table public.vendor_notifications to authenticated;
grant update (read_at) on table public.vendor_notifications to authenticated;

grant all privileges on table public.customer_notifications to service_role;
grant all privileges on table public.vendor_notifications to service_role;
