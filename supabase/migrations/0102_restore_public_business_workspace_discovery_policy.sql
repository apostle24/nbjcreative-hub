-- Restore the public workspace discovery policy when replaying the repository
-- migration set into a fresh validation project. Production already has this
-- exact policy; keep the migration idempotent to avoid replacing it.

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'business_workspaces'
      and policyname = 'Public active businesses are discoverable'
  ) then
    execute $policy$
      create policy "Public active businesses are discoverable"
      on public.business_workspaces
      for select
      to anon, authenticated
      using (status = 'active' and is_public = true)
    $policy$;
  end if;
end;
$$;
