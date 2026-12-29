-- Keep public Work profile APIs limited to public fields.
-- Candidate directory/profile pages use the dedicated public SECURITY DEFINER
-- functions, so anonymous direct table reads are not required.
ALTER POLICY "Work candidate profile owner and public read"
  ON public.work_candidate_profiles TO authenticated;
REVOKE SELECT ON TABLE public.work_candidate_profiles FROM anon;

-- Employer profiles remain publicly readable, but the internal owner UUID is
-- not needed by public pages. Keep the selected public profile columns available.
REVOKE SELECT ON TABLE public.work_employer_profiles FROM anon;
GRANT SELECT (
  id, company_name, company_slug, description, website_url,
  logo_url, created_at, updated_at, is_verified
) ON TABLE public.work_employer_profiles TO anon;

-- The opportunity page still needs to tell an employer that they own the job.
-- Return only that boolean to a signed-in caller instead of exposing owner_id.
CREATE OR REPLACE FUNCTION public.is_work_job_owner(p_job_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.work_job_posts jp
    JOIN public.work_employer_profiles ep ON ep.id = jp.employer_id
    WHERE jp.id = p_job_id
      AND ep.owner_id = auth.uid()
  );
$function$;

REVOKE ALL ON FUNCTION public.is_work_job_owner(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_work_job_owner(uuid) TO authenticated;
