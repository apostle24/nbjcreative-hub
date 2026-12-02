-- NBJ Business: external business-to-business connections.
-- Separate from internal workspace team membership and invitations.

create table if not exists public.business_connections (
  id uuid primary key default gen_random_uuid(),
  requester_workspace_id uuid not null references public.business_workspaces(id) on delete cascade,
  target_workspace_id uuid not null references public.business_workspaces(id) on delete cascade,
  requested_by uuid not null references auth.users(id) on delete restrict,
  status text not null default 'pending'
    check (status in ('pending','accepted','declined','cancelled')),
  message text check (message is null or char_length(trim(message)) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  responded_at timestamptz,
  constraint business_connections_distinct_workspaces
    check (requester_workspace_id <> target_workspace_id)
);

-- Prevent duplicate/reversed requests between the same two workspaces.
create unique index if not exists business_connections_pair_unique
  on public.business_connections (
    least(requester_workspace_id, target_workspace_id),
    greatest(requester_workspace_id, target_workspace_id)
  );
create index if not exists business_connections_requester_idx
  on public.business_connections(requester_workspace_id, status, created_at desc);
create index if not exists business_connections_target_idx
  on public.business_connections(target_workspace_id, status, created_at desc);

drop trigger if exists business_connections_updated_at on public.business_connections;
create trigger business_connections_updated_at
before update on public.business_connections
for each row execute function public.set_updated_at();

alter table public.business_connections enable row level security;

drop policy if exists "Workspace managers view own connections" on public.business_connections;
create policy "Workspace participants view own connections"
on public.business_connections for select
to authenticated
using (
  public.is_business_workspace_member(requester_workspace_id)
  or public.is_business_workspace_member(target_workspace_id)
);

drop policy if exists "Workspace managers request business connections" on public.business_connections;
create policy "Workspace managers request business connections"
on public.business_connections for insert
to authenticated
with check (
  requested_by = (select auth.uid())
  and status = 'pending'
  and public.can_manage_business_workspace(requester_workspace_id)
  and exists (
    select 1 from public.business_workspaces target
    where target.id = target_workspace_id
      and target.status = 'active'
      and target.is_public = true
  )
);

drop policy if exists "Connection participants respond or cancel" on public.business_connections;
create policy "Connection participants respond or cancel"
on public.business_connections for update
to authenticated
using (
  (status = 'pending' and (
    public.can_manage_business_workspace(target_workspace_id)
    or public.can_manage_business_workspace(requester_workspace_id)
  ))
)
with check (
  (status = 'accepted' and public.can_manage_business_workspace(target_workspace_id))
  or (status = 'declined' and public.can_manage_business_workspace(target_workspace_id))
  or (status = 'cancelled' and public.can_manage_business_workspace(requester_workspace_id))
);

revoke all on public.business_connections from anon, authenticated;
grant select, insert on public.business_connections to authenticated;
grant update (status, responded_at) on public.business_connections to authenticated;

comment on table public.business_connections is
  'External connection requests between distinct NBJ Business workspaces; not internal team membership.';
