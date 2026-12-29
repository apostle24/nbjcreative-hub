-- Restrict workspace membership/management predicates to signed-in callers.
-- These helpers are used by authenticated RLS policies and authenticated
-- business workflows; anonymous callers have no legitimate use for them.
-- Revoke both PUBLIC and anon because Supabase default function ACLs may
-- grant anon independently of PUBLIC.
revoke all on function public.can_manage_business_workspace(uuid) from public, anon;
grant execute on function public.can_manage_business_workspace(uuid) to authenticated;

revoke all on function public.is_business_workspace_member(uuid) from public, anon;
grant execute on function public.is_business_workspace_member(uuid) to authenticated;
