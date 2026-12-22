-- NBJ Work: grant only the table privileges required by the current
-- candidate, employer and job-listing flows. RLS continues to enforce rows.
-- Keep public reads only on the three public directory/listing tables.

revoke all privileges on table
  public.work_candidate_documents,
  public.work_candidate_profiles,
  public.work_employer_profiles,
  public.work_job_posts
from anon, authenticated;

-- Candidate CV metadata: candidates read/upload/delete their own records.
grant select, insert, delete on table public.work_candidate_documents
  to authenticated;

-- Candidate profiles: public read is filtered by the existing is_public RLS policy.
grant select on table public.work_candidate_profiles to anon;
grant select, insert, update, delete on table public.work_candidate_profiles
  to authenticated;

-- Employer profiles and job listings have public read policies; mutations remain
-- authenticated and are restricted by the existing owner/admin RLS policies.
grant select on table public.work_employer_profiles to anon;
grant select, insert, update, delete on table public.work_employer_profiles
  to authenticated;

grant select on table public.work_job_posts to anon;
grant select, insert, update, delete on table public.work_job_posts
  to authenticated;

comment on table public.work_candidate_documents is
  'Private NBJ Work candidate document metadata. Authenticated candidates may read, add and delete records allowed by RLS; CV file access is separately controlled by private storage policies.';
comment on table public.work_candidate_profiles is
  'NBJ Work candidate profiles. Public reads are limited by the is_public RLS policy; authenticated changes are owner/admin constrained.';
comment on table public.work_employer_profiles is
  'NBJ Work employer profiles. Public reads are governed by existing RLS; authenticated changes are owner/admin constrained.';
comment on table public.work_job_posts is
  'NBJ Work opportunity listings. Public reads are governed by published-job RLS; authenticated changes are employer-owner/admin constrained.';
