-- The Business opportunities and connections pages perform participant-scoped
-- status updates through the authenticated Supabase client. Matching RLS UPDATE
-- policies already exist; grant the table privilege needed for those policies
-- to be evaluated. No INSERT/DELETE or anonymous permissions are added.

grant update on public.business_opportunity_responses to authenticated;
grant update on public.business_connections to authenticated;
