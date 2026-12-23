-- Payment provider event records are consumed only by trusted server routes.
-- They include webhook verification and processing metadata and are not read by browser clients.

revoke all privileges on table public.payment_events
  from public, anon, authenticated;

grant all privileges on table public.payment_events to service_role;
