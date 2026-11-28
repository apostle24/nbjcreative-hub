-- 0072: make the database administrator predicate match the single-owner policy.
-- This protects every existing RLS policy that calls public.is_admin(), not only API routes.

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    join auth.users u on u.id = p.id
    where p.id = (select auth.uid())
      and p.role = 'admin'
      and lower(coalesce(u.email, '')) = 'nbjoshua8@gmail.com'
  );
$$;

revoke all on function public.is_admin() from public, anon;
-- Anonymous policies also call this predicate when evaluating public catalogue reads.
-- It safely returns false for anonymous users because auth.uid() is NULL.
grant execute on function public.is_admin() to anon, authenticated;
