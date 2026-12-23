-- NBJ Admin/support and payout tables: remove broad direct privileges while
-- preserving the customer and vendor journeys protected by existing RLS.

revoke all privileges on table
  public.support_messages,
  public.support_replies,
  public.vendor_payout_requests
from anon, authenticated;

-- Support tickets are created and read by their signed-in owner; administrators
-- can also update ticket status under the existing is_admin() RLS policy.
grant select, insert, update on table public.support_messages to authenticated;

-- Customers and administrators can read/reply to tickets under existing RLS.
grant select, insert on table public.support_replies to authenticated;

-- Vendor payout requests are created through a SECURITY DEFINER RPC. Signed-in
-- vendors need SELECT for their own payout history; admin routes use service_role.
grant select on table public.vendor_payout_requests to authenticated;

-- Academy payout requests are also RPC-created and owner-read only. Some isolated
-- validation snapshots do not include Academy tables, so guard this optional
-- table without weakening the fresh/full schema migration path.
do $$
begin
  if to_regclass('public.academy_instructor_payout_requests') is not null then
    execute 'revoke all privileges on table public.academy_instructor_payout_requests from anon, authenticated';
    execute 'grant select on table public.academy_instructor_payout_requests to authenticated';
    comment on table public.academy_instructor_payout_requests is
      'Academy instructor payout requests. Authenticated instructors can read their own requests under RLS; requests are created through the authenticated payout RPC and reviewed through platform-admin server routes.';
  end if;
end;
$$;

comment on table public.support_messages is
  'Support tickets. Authenticated ticket owners and platform administrators are constrained by existing RLS; anonymous access and direct delete are disabled.';
comment on table public.support_replies is
  'Support conversation replies. Authenticated ticket owners and platform administrators are constrained by existing RLS; anonymous access and direct mutation beyond insert are disabled.';
comment on table public.vendor_payout_requests is
  'Vendor payout requests. Authenticated owners can read their own requests under RLS; requests are created through the authenticated payout RPC and reviewed through platform-admin server routes.';
