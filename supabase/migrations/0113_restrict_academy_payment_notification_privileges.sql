-- Preserve Academy student/instructor reads while restricting payment writes to trusted server code.
-- Academy notifications remain readable by recipients; clients may only set read_at.

revoke all privileges on table public.academy_payment_transactions
  from public, anon, authenticated;
grant select on table public.academy_payment_transactions to authenticated;
grant all privileges on table public.academy_payment_transactions to service_role;

revoke all privileges on table public.academy_notifications
  from public, anon, authenticated;
grant select on table public.academy_notifications to authenticated;
grant update (read_at) on table public.academy_notifications to authenticated;
grant all privileges on table public.academy_notifications to service_role;
