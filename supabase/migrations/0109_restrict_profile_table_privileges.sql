-- Keep profile table access aligned with the customer profile editor.
-- Account creation/profile synchronization is handled by trusted server-side
-- auth triggers; authenticated users only need to read profiles and update
-- their own basic contact fields under the existing RLS policies.

revoke all privileges on table public.profiles from anon, authenticated;

grant select on table public.profiles to authenticated;
grant update (full_name, phone_number) on table public.profiles to authenticated;

comment on table public.profiles is
  'NBJ account profiles. Authenticated users can read rows allowed by RLS and update only full_name and phone_number; privileged role/email changes use trusted server-side paths.';
