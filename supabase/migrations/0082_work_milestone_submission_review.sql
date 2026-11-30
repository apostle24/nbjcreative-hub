alter table public.work_engagement_milestones
  add column if not exists submission_note text,
  add column if not exists submission_url text,
  add column if not exists revision_note text;

alter table public.work_engagement_milestones
  drop constraint if exists work_engagement_milestones_submission_note_length,
  add constraint work_engagement_milestones_submission_note_length
    check (submission_note is null or char_length(submission_note) <= 10000),
  drop constraint if exists work_engagement_milestones_submission_url_https,
  add constraint work_engagement_milestones_submission_url_https
    check (submission_url is null or submission_url ~ '^https://'),
  drop constraint if exists work_engagement_milestones_revision_note_length,
  add constraint work_engagement_milestones_revision_note_length
    check (revision_note is null or char_length(revision_note) <= 5000);

comment on column public.work_engagement_milestones.submission_note is
  'Candidate-provided summary of the submitted milestone deliverable.';
comment on column public.work_engagement_milestones.submission_url is
  'Optional HTTPS link to the candidate milestone deliverable; access is controlled by the parties.';
comment on column public.work_engagement_milestones.revision_note is
  'Employer feedback requesting changes to a submitted milestone deliverable.';