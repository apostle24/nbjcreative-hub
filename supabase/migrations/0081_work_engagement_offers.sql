-- NBJ Work: paid-work engagement offers and milestone foundations.
-- This migration records agreed commercial terms; it does NOT hold funds or provide escrow.

create table if not exists public.work_engagements (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null unique references public.work_job_applications(id) on delete restrict,
  employer_id uuid not null references public.work_employer_profiles(id) on delete restrict,
  employer_owner_id uuid not null references public.profiles(id) on delete restrict,
  applicant_id uuid not null references public.profiles(id) on delete restrict,
  title text not null check (char_length(trim(title)) between 3 and 180),
  scope_of_work text not null check (char_length(trim(scope_of_work)) between 20 and 10000),
  currency char(3) not null,
  total_amount numeric(12,2) not null check (total_amount > 0),
  terms text check (terms is null or char_length(terms) <= 10000),
  start_date date,
  target_completion_date date,
  status text not null default 'offered'
    check (status in ('offered','accepted','declined','cancelled','completed')),
  offered_at timestamptz not null default now(),
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (target_completion_date is null or start_date is null or target_completion_date >= start_date)
);

create table if not exists public.work_engagement_milestones (
  id uuid primary key default gen_random_uuid(),
  engagement_id uuid not null references public.work_engagements(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 3 and 180),
  description text check (description is null or char_length(description) <= 5000),
  amount numeric(12,2) not null check (amount > 0),
  sequence integer not null check (sequence > 0),
  due_date date,
  status text not null default 'planned'
    check (status in ('planned','in_progress','submitted','revision_requested','approved','completed')),
  submitted_at timestamptz,
  approved_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (engagement_id, sequence)
);

create index if not exists work_engagements_employer_idx
  on public.work_engagements(employer_owner_id, created_at desc);
create index if not exists work_engagements_applicant_idx
  on public.work_engagements(applicant_id, created_at desc);
create index if not exists work_engagement_milestones_engagement_idx
  on public.work_engagement_milestones(engagement_id, sequence);

drop trigger if exists work_engagements_updated_at on public.work_engagements;
create trigger work_engagements_updated_at
before update on public.work_engagements
for each row execute function public.set_updated_at();

drop trigger if exists work_engagement_milestones_updated_at on public.work_engagement_milestones;
create trigger work_engagement_milestones_updated_at
before update on public.work_engagement_milestones
for each row execute function public.set_updated_at();

alter table public.work_engagements enable row level security;
alter table public.work_engagement_milestones enable row level security;

drop policy if exists "Work engagement participants can read" on public.work_engagements;
create policy "Work engagement participants can read"
on public.work_engagements for select to authenticated
using (
  employer_owner_id = (select auth.uid())
  or applicant_id = (select auth.uid())
  or public.is_admin()
);

drop policy if exists "Work engagement participants can read milestones" on public.work_engagement_milestones;
create policy "Work engagement participants can read milestones"
on public.work_engagement_milestones for select to authenticated
using (
  exists (
    select 1 from public.work_engagements e
    where e.id = engagement_id
      and (e.employer_owner_id = (select auth.uid())
        or e.applicant_id = (select auth.uid())
        or public.is_admin())
  )
);

revoke all on public.work_engagements from anon, authenticated;
revoke all on public.work_engagement_milestones from anon, authenticated;
grant select on public.work_engagements to authenticated;
grant select on public.work_engagement_milestones to authenticated;
grant all on public.work_engagements to service_role;
grant all on public.work_engagement_milestones to service_role;

comment on table public.work_engagements is
  'NBJ Work engagement offer between an employer and an accepted applicant. Terms are recorded here; payments are handled separately and no escrow is implied.';
comment on table public.work_engagement_milestones is
  'Agreed work deliverables and milestone values for an NBJ Work engagement. Milestone completion does not itself confirm payment.';
