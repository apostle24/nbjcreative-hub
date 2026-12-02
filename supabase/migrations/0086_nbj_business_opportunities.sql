-- NBJ Business Growth: public business opportunities and expressions of interest.
-- Extends existing business workspaces; does not alter enquiries, products, or teams.

create table if not exists public.business_opportunities (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.business_workspaces(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete restrict,
  title text not null check (char_length(trim(title)) between 5 and 160),
  opportunity_type text not null check (opportunity_type in ('partnership','supplier_request','buyer_request','distribution','collaboration','service_request','other')),
  industry text,
  summary text not null check (char_length(trim(summary)) between 20 and 300),
  description text not null check (char_length(trim(description)) between 30 and 8000),
  country text,
  city text,
  is_remote boolean not null default false,
  budget_min numeric(14,2) check (budget_min is null or budget_min >= 0),
  budget_max numeric(14,2) check (budget_max is null or budget_max >= 0),
  currency char(3) not null default 'USD',
  status text not null default 'draft' check (status in ('draft','published','paused','closed')),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint business_opportunities_budget_range check (budget_min is null or budget_max is null or budget_max >= budget_min)
);

create index if not exists business_opportunities_public_idx
  on public.business_opportunities(status, created_at desc)
  where status = 'published';
create index if not exists business_opportunities_workspace_idx
  on public.business_opportunities(workspace_id, created_at desc);
create index if not exists business_opportunities_type_country_idx
  on public.business_opportunities(opportunity_type, country)
  where status = 'published';

create table if not exists public.business_opportunity_responses (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.business_opportunities(id) on delete cascade,
  respondent_user_id uuid not null references auth.users(id) on delete cascade,
  respondent_workspace_id uuid references public.business_workspaces(id) on delete set null,
  message text not null check (char_length(trim(message)) between 20 and 3000),
  status text not null default 'new' check (status in ('new','reviewing','accepted','declined','withdrawn')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(opportunity_id, respondent_user_id)
);

create index if not exists business_opportunity_responses_opportunity_idx
  on public.business_opportunity_responses(opportunity_id, created_at desc);
create index if not exists business_opportunity_responses_user_idx
  on public.business_opportunity_responses(respondent_user_id, created_at desc);

drop trigger if exists business_opportunities_updated_at on public.business_opportunities;
create trigger business_opportunities_updated_at
before update on public.business_opportunities
for each row execute function public.set_updated_at();

drop trigger if exists business_opportunity_responses_updated_at on public.business_opportunity_responses;
create trigger business_opportunity_responses_updated_at
before update on public.business_opportunity_responses
for each row execute function public.set_updated_at();

alter table public.business_opportunities enable row level security;
alter table public.business_opportunity_responses enable row level security;

create or replace function public.is_public_active_business_workspace(p_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.business_workspaces b
    where b.id = p_workspace_id and b.status = 'active' and b.is_public = true
  );
$$;
revoke all on function public.is_public_active_business_workspace(uuid) from public;
grant execute on function public.is_public_active_business_workspace(uuid) to anon, authenticated;

drop policy if exists "Public can read published business opportunities" on public.business_opportunities;
create policy "Public can read published business opportunities"
on public.business_opportunities for select
to authenticated
using (
  status = 'published'
  and (expires_at is null or expires_at > now())
  and public.is_public_active_business_workspace(workspace_id)
);

drop policy if exists "Business managers read own opportunities" on public.business_opportunities;
create policy "Business managers read own opportunities"
on public.business_opportunities for select
to authenticated
using (public.can_manage_business_workspace(workspace_id));

drop policy if exists "Business managers create opportunities" on public.business_opportunities;
create policy "Business managers create opportunities"
on public.business_opportunities for insert
to authenticated
with check (
  created_by = (select auth.uid())
  and public.can_manage_business_workspace(workspace_id)
);

drop policy if exists "Business managers update opportunities" on public.business_opportunities;
create policy "Business managers update opportunities"
on public.business_opportunities for update
to authenticated
using (public.can_manage_business_workspace(workspace_id))
with check (public.can_manage_business_workspace(workspace_id));

drop policy if exists "Business managers delete opportunities" on public.business_opportunities;
create policy "Business managers delete opportunities"
on public.business_opportunities for delete
to authenticated
using (public.can_manage_business_workspace(workspace_id));

drop policy if exists "Respondents and opportunity owners read responses" on public.business_opportunity_responses;
create policy "Respondents and opportunity owners read responses"
on public.business_opportunity_responses for select
to authenticated
using (
  respondent_user_id = (select auth.uid())
  or exists (
    select 1 from public.business_opportunities o
    where o.id = opportunity_id
      and public.can_manage_business_workspace(o.workspace_id)
  )
);

drop policy if exists "Signed-in users respond to published opportunities" on public.business_opportunity_responses;
create policy "Signed-in users respond to published opportunities"
on public.business_opportunity_responses for insert
to authenticated
with check (
  respondent_user_id = (select auth.uid())
  and exists (
    select 1 from public.business_opportunities o
    where o.id = opportunity_id
      and o.status = 'published'
      and (o.expires_at is null or o.expires_at > now())
      and not public.is_business_workspace_member(o.workspace_id)
  )
  and (
    respondent_workspace_id is null
    or public.is_business_workspace_member(respondent_workspace_id)
  )
);

drop policy if exists "Respondents withdraw own responses" on public.business_opportunity_responses;
create policy "Respondents withdraw own responses"
on public.business_opportunity_responses for update
to authenticated
using (respondent_user_id = (select auth.uid()) and status in ('new','reviewing'))
with check (respondent_user_id = (select auth.uid()) and status = 'withdrawn');

drop policy if exists "Opportunity owners manage responses" on public.business_opportunity_responses;
create policy "Opportunity owners manage responses"
on public.business_opportunity_responses for update
to authenticated
using (
  exists (
    select 1 from public.business_opportunities o
    where o.id = opportunity_id
      and public.can_manage_business_workspace(o.workspace_id)
  )
)
with check (
  exists (
    select 1 from public.business_opportunities o
    where o.id = opportunity_id
      and public.can_manage_business_workspace(o.workspace_id)
  )
);

revoke all on public.business_opportunities, public.business_opportunity_responses from anon, authenticated;
grant select on public.business_opportunities to authenticated;
grant insert, update, delete on public.business_opportunities to authenticated;
grant select, insert on public.business_opportunity_responses to authenticated;
grant update (status) on public.business_opportunity_responses to authenticated;

comment on table public.business_opportunities is
  'Public and private business-to-business opportunities managed within existing NBJ Business workspaces.';
comment on table public.business_opportunity_responses is
  'Expressions of interest from authenticated NBJ users; visible only to the respondent and the opportunity owner workspace.';


create or replace function public.get_public_business_opportunities()
returns table (
  id uuid,
  workspace_id uuid,
  title text,
  opportunity_type text,
  industry text,
  summary text,
  description text,
  country text,
  city text,
  is_remote boolean,
  budget_min numeric,
  budget_max numeric,
  currency char(3),
  created_at timestamptz,
  expires_at timestamptz,
  business_name text,
  business_slug text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    o.id, o.workspace_id, o.title, o.opportunity_type, o.industry,
    o.summary, o.description, o.country, o.city, o.is_remote,
    o.budget_min, o.budget_max, o.currency, o.created_at, o.expires_at,
    b.business_name, b.business_slug
  from public.business_opportunities o
  join public.business_workspaces b on b.id = o.workspace_id
  where o.status = 'published'
    and (o.expires_at is null or o.expires_at > now())
    and b.status = 'active'
    and b.is_public = true
  order by o.created_at desc;
$$;

revoke all on function public.get_public_business_opportunities() from public;
grant execute on function public.get_public_business_opportunities() to anon, authenticated;

comment on function public.get_public_business_opportunities() is
  'Returns public opportunity details only for published, unexpired listings belonging to active public NBJ Business workspaces.';
