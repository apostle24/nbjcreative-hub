-- Keep Work milestone checkout URLs private to the employer-facing server routes.
create table if not exists public.work_milestone_payment_sessions (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null unique references public.work_milestone_payments(id) on delete cascade,
  authorization_url text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger work_milestone_payment_sessions_updated_at
before update on public.work_milestone_payment_sessions
for each row execute function public.set_updated_at();

alter table public.work_milestone_payment_sessions enable row level security;
revoke all on public.work_milestone_payment_sessions from public, anon, authenticated;
grant all on public.work_milestone_payment_sessions to service_role;
