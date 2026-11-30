-- Private employer/applicant messaging, one conversation per application.
create table public.work_application_conversations (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null unique references public.work_job_applications(id) on delete cascade,
  employer_id uuid not null references public.work_employer_profiles(id) on delete cascade,
  applicant_id uuid not null references auth.users(id) on delete cascade,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint work_application_conversations_distinct_participants check (employer_id is not null and applicant_id is not null)
);

create index work_application_conversations_employer_last_idx
  on public.work_application_conversations(employer_id, last_message_at desc);
create index work_application_conversations_applicant_last_idx
  on public.work_application_conversations(applicant_id, last_message_at desc);

create table public.work_application_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.work_application_conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  constraint work_application_messages_distinct_participants check (sender_id <> recipient_id)
);

create index work_application_messages_conversation_created_idx
  on public.work_application_messages(conversation_id, created_at asc);
create index work_application_messages_unread_idx
  on public.work_application_messages(recipient_id, read_at)
  where read_at is null;

alter table public.work_application_conversations enable row level security;
alter table public.work_application_messages enable row level security;

revoke all on public.work_application_conversations from anon, authenticated;
revoke all on public.work_application_messages from anon, authenticated;
grant select on public.work_application_conversations to authenticated;
grant select on public.work_application_messages to authenticated;
grant all on public.work_application_conversations to service_role;
grant all on public.work_application_messages to service_role;

create policy "Application participants can view their conversations"
on public.work_application_conversations
for select to authenticated
using (
  applicant_id = (select auth.uid())
  or exists (
    select 1 from public.work_employer_profiles ep
    where ep.id = employer_id and ep.owner_id = (select auth.uid())
  )
);

create policy "Application participants can view their messages"
on public.work_application_messages
for select to authenticated
using (
  exists (
    select 1
    from public.work_application_conversations c
    left join public.work_employer_profiles ep on ep.id = c.employer_id
    where c.id = conversation_id
      and (
        c.applicant_id = (select auth.uid())
        or ep.owner_id = (select auth.uid())
      )
  )
);
