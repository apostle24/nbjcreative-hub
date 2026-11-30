-- Keep messaging tables server-write-only; authenticated users read through participant RLS.
revoke all on public.work_application_conversations from anon, authenticated;
revoke all on public.work_application_messages from anon, authenticated;
grant select on public.work_application_conversations to authenticated;
grant select on public.work_application_messages to authenticated;
grant all on public.work_application_conversations to service_role;
grant all on public.work_application_messages to service_role;
