-- Secure invitation records for NBJ Business workspace teams.
create table if not exists public.business_workspace_invitations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.business_workspaces(id) on delete cascade,
  email text not null,
  role text not null check (role in ('admin','manager','member')),
  invited_by uuid not null references auth.users(id) on delete restrict,
  invitee_user_id uuid references auth.users(id) on delete set null,
  status text not null default 'pending' check (status in ('pending','accepted','revoked','expired')),
  expires_at timestamptz not null default (now() + interval '7 days'),
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists business_workspace_invitations_one_pending_email
  on public.business_workspace_invitations(workspace_id, lower(email))
  where status = 'pending';
create index if not exists business_workspace_invitations_invitee_idx
  on public.business_workspace_invitations(invitee_user_id, status);
alter table public.business_workspace_invitations enable row level security;
revoke all on public.business_workspace_invitations from public, anon, authenticated;
grant all on public.business_workspace_invitations to service_role;

-- Invitation acceptance is performed only by the server after matching the
-- authenticated user's verified email to the pending invitation.
