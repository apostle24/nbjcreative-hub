-- NBJ Work: remove default table privileges that are not required for applications.
-- RLS remains responsible for row-level access; ordinary users only need
-- SELECT (their own / authorised employer applications) and INSERT (submit own).
revoke all privileges on table public.work_job_applications from anon, authenticated;
grant select, insert on table public.work_job_applications to authenticated;
grant all privileges on table public.work_job_applications to service_role;

comment on table public.work_job_applications is
  'Private NBJ Work applications. Authenticated users may select rows allowed by RLS and submit their own applications; privileged workflow changes are performed through authorised server routes.';
