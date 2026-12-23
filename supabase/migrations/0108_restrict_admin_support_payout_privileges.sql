-- NBJ Admin/support and payout tables: remove broad direct privileges while
-- preserving the customer, vendor and instructor journeys protected by RLS.

revoke all privileges on table
  public.support_messages,
  public.support_replies,
  public.vendor_payout_requests,
  public.academy_instructor_payout_requests
from anon, authenticated;

-- Support tickets are created and read by their signed-in owner; administrators
-- can also update ticket status under the existing is_admin() RLS policy.
grant select, insert, update on table public.support_messages to authenticated;

-- Customers and administrators can read/reply to tickets under existing RLS.
grant select, insert on table public.support_replies to authenticated;

-- Vendor and Academy payout requests are created through SECURITY DEFINER RPCs.
-- The signed-in owner only needs SELECT for their own payout history; admin
-- server routes use service_role for review and settlement.
grant select on table public.vendor_payout_requests to authenticated;
grant select on table public.academy_instructor_payout_requests to authenticated;

comment on table public.support_messages is
  'Support tickets. Authenticated ticket owners and platform administrators are constrained by existing RLS; anonymous access and direct delete are disabled.';
comment on table public.support_replies is
  'Support conversation replies. Authenticated ticket owners and platform administrators are constrained by existing RLS; anonymous access and direct mutation beyond insert are disabled.';
comment on table public.vendor_payout_requests is
  'Vendor payout requests. Authenticated owners can read their own requests under RLS; requests are created through the authenticated payout RPC and reviewed through platform-admin server routes.';
comment on table public.academy_instructor_payout_requests is
  'Academy instructor payout requests. Authenticated instructors can read their own requests under RLS; requests are created through the authenticated payout RPC and reviewed through platform-admin server routes.';
