-- NBJ Work milestone payments and freelancer earnings.
-- Employers prepay each milestone through Paystack before work begins.
-- Earnings are created only after employer approval of a paid milestone. This is not escrow.

create table public.work_milestone_payments (
  id uuid primary key default gen_random_uuid(),
  milestone_id uuid not null unique references public.work_engagement_milestones(id) on delete restrict,
  engagement_id uuid not null references public.work_engagements(id) on delete restrict,
  employer_id uuid not null references public.profiles(id) on delete restrict,
  freelancer_id uuid not null references public.profiles(id) on delete restrict,
  reference text not null unique,
  amount numeric(12,2) not null check (amount > 0),
  currency char(3) not null,
  status text not null default 'pending' check (status in ('pending','paid','failed')),
  paystack_transaction_id text unique,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.work_freelancer_earnings (
  id uuid primary key default gen_random_uuid(),
  milestone_id uuid not null unique references public.work_engagement_milestones(id) on delete restrict,
  payment_id uuid not null unique references public.work_milestone_payments(id) on delete restrict,
  engagement_id uuid not null references public.work_engagements(id) on delete restrict,
  freelancer_id uuid not null references public.profiles(id) on delete restrict,
  currency char(3) not null,
  amount numeric(12,2) not null check (amount > 0),
  status text not null default 'available' check (status in ('available','requested','paid')),
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create index work_milestone_payments_employer_idx on public.work_milestone_payments(employer_id, created_at desc);
create index work_freelancer_earnings_owner_idx on public.work_freelancer_earnings(freelancer_id, currency, status);

create trigger work_milestone_payments_updated_at before update on public.work_milestone_payments
for each row execute function public.set_updated_at();

alter table public.work_milestone_payments enable row level security;
alter table public.work_freelancer_earnings enable row level security;

create policy "Work payment participants can read" on public.work_milestone_payments
for select to authenticated using (employer_id = (select auth.uid()) or freelancer_id = (select auth.uid()) or public.is_admin());
create policy "Freelancers view own Work earnings" on public.work_freelancer_earnings
for select to authenticated using (freelancer_id = (select auth.uid()) or public.is_admin());

revoke all on public.work_milestone_payments from anon, authenticated;
revoke all on public.work_freelancer_earnings from anon, authenticated;
grant select on public.work_milestone_payments to authenticated;
grant select on public.work_freelancer_earnings to authenticated;
grant all on public.work_milestone_payments to service_role;
grant all on public.work_freelancer_earnings to service_role;

create or replace function public.fulfill_work_milestone_payment(
  p_reference text, p_transaction_id text, p_amount_subunits bigint, p_currency text
) returns table(payment_id uuid, milestone_id uuid, already_paid boolean)
language plpgsql security definer set search_path = ''
as $$
declare v_payment public.work_milestone_payments%rowtype;
begin
  if coalesce(auth.role(),'') <> 'service_role' then raise exception 'Not authorised.'; end if;
  if coalesce(trim(p_reference),'') = '' or coalesce(trim(p_transaction_id),'') = ''
     or p_amount_subunits is null or p_amount_subunits < 1
     or char_length(coalesce(trim(p_currency),'')) <> 3 then
    raise exception 'Invalid verified Work payment details.';
  end if;
  select * into v_payment from public.work_milestone_payments
   where reference = trim(p_reference) for update;
  if not found then raise exception 'Work milestone payment reference was not found.'; end if;
  if round(v_payment.amount * 100)::bigint <> p_amount_subunits
     or upper(v_payment.currency) <> upper(trim(p_currency)) then
    raise exception 'Verified payment amount or currency does not match the milestone.';
  end if;
  if v_payment.status = 'failed' then raise exception 'This milestone payment has been marked failed.'; end if;
  if v_payment.status = 'paid' and v_payment.paystack_transaction_id is distinct from trim(p_transaction_id) then
    raise exception 'This payment reference is already linked to another transaction.';
  end if;
  if v_payment.status <> 'paid' then
    update public.work_milestone_payments set status='paid',
      paystack_transaction_id=trim(p_transaction_id), paid_at=coalesce(paid_at,now())
      where id=v_payment.id;
  end if;
  return query select v_payment.id, v_payment.milestone_id, (v_payment.status='paid');
end;
$$;

create or replace function public.approve_work_milestone_and_create_earning(
  p_milestone_id uuid, p_employer_id uuid
) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare v_milestone public.work_engagement_milestones%rowtype;
declare v_engagement public.work_engagements%rowtype;
declare v_payment public.work_milestone_payments%rowtype;
begin
  if auth.uid() is null or auth.uid() <> p_employer_id then raise exception 'Not authorised.'; end if;
  select * into v_milestone from public.work_engagement_milestones where id=p_milestone_id for update;
  if not found then raise exception 'Milestone not found.'; end if;
  select * into v_engagement from public.work_engagements where id=v_milestone.engagement_id for update;
  if not found or v_engagement.employer_owner_id <> p_employer_id or v_engagement.status <> 'accepted' then
    raise exception 'Only the hiring employer can approve this milestone in an accepted engagement.';
  end if;
  if v_milestone.status <> 'submitted' then raise exception 'Only submitted milestones can be approved.'; end if;
  select * into v_payment from public.work_milestone_payments where milestone_id=p_milestone_id for update;
  if not found or v_payment.status <> 'paid' then raise exception 'This milestone must be paid before it can be approved.'; end if;
  if v_payment.amount <> v_milestone.amount or v_payment.currency <> v_engagement.currency
     or v_payment.freelancer_id <> v_engagement.applicant_id then
    raise exception 'Milestone payment details do not match the engagement.';
  end if;
  update public.work_engagement_milestones set status='approved', approved_at=now(), completed_at=now(), revision_note=null
    where id=p_milestone_id and status='submitted';
  if not found then raise exception 'This milestone was already reviewed.'; end if;
  insert into public.work_freelancer_earnings
    (milestone_id,payment_id,engagement_id,freelancer_id,currency,amount)
  values (p_milestone_id,v_payment.id,v_engagement.id,v_engagement.applicant_id,v_payment.currency,v_payment.amount)
  on conflict (milestone_id) do nothing;
  if not exists (select 1 from public.work_engagement_milestones where engagement_id=v_engagement.id and status <> 'approved') then
    update public.work_engagements set status='completed' where id=v_engagement.id and status='accepted';
  end if;
  return true;
end;
$$;

revoke all on function public.fulfill_work_milestone_payment(text,text,bigint,text) from public, anon, authenticated;
grant execute on function public.fulfill_work_milestone_payment(text,text,bigint,text) to service_role;
revoke all on function public.approve_work_milestone_and_create_earning(uuid,uuid) from public, anon;
grant execute on function public.approve_work_milestone_and_create_earning(uuid,uuid) to authenticated;

comment on table public.work_milestone_payments is 'Verified Paystack payments for NBJ Work milestones. Payment recording is not escrow.';
comment on table public.work_freelancer_earnings is 'Freelancer earnings become available only after employer approval of a paid milestone.';
