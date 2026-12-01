-- Prevent an employer account from applying to its own published NBJ Work opportunity.
-- Enforced in RLS so direct Supabase inserts cannot bypass the rule.

drop policy if exists "Work applications submit own" on public.work_job_applications;
create policy "Work applications submit own"
on public.work_job_applications for insert to authenticated
with check (
  applicant_id = (select auth.uid())
  and status = 'submitted'
  and employer_note is null
  and exists (
    select 1
    from public.work_job_posts j
    join public.work_employer_profiles e on e.id = j.employer_id
    where j.id = job_id
      and j.status = 'published'
      and (j.application_deadline is null or j.application_deadline >= current_date)
      and e.owner_id <> (select auth.uid())
  )
);
