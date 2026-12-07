import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await createClient();
    const { data: auth, error: authError } = await session.auth.getUser();
    if (authError || !auth.user) {
      return NextResponse.json({ ok: false, error: "Please sign in to review applications." }, { status: 401 });
    }

    const admin = createAdminClient();
    const { data: employer, error: employerError } = await admin
      .from("work_employer_profiles")
      .select("id,company_name,company_slug,is_verified")
      .eq("owner_id", auth.user.id)
      .maybeSingle();

    if (employerError) {
      console.error("Employer application dashboard profile lookup failed:", employerError);
      return NextResponse.json({ ok: false, error: "We couldn't load the employer profile for this signed-in account." }, { status: 500 });
    }

    if (!employer) {
      return NextResponse.json({
        ok: true,
        accountEmail: auth.user.email ?? null,
        employer: null,
        applications: []
      });
    }

    const { data: jobs, error: jobsError } = await admin
      .from("work_job_posts")
      .select("id,title,slug")
      .eq("employer_id", employer.id);

    if (jobsError) {
      console.error("Employer application dashboard jobs lookup failed:", jobsError);
      return NextResponse.json({ ok: false, error: "We couldn't load opportunities for this employer account." }, { status: 500 });
    }

    const jobRows = jobs ?? [];
    if (jobRows.length === 0) {
      return NextResponse.json({
        ok: true,
        accountEmail: auth.user.email ?? null,
        employer,
        applications: []
      });
    }

    const { data: rows, error: applicationsError } = await admin
      .from("work_job_applications")
      .select("id,job_id,applicant_id,cover_letter,status,employer_note,quality_score,interview_at,created_at,resume_storage_path,resume_file_name")
      .in("job_id", jobRows.map((job) => job.id))
      .order("created_at", { ascending: false });

    if (applicationsError) {
      console.error("Employer application dashboard applications lookup failed:", applicationsError);
      return NextResponse.json({ ok: false, error: "We couldn't load applications for this employer account." }, { status: 500 });
    }

    const jobMap = new Map(jobRows.map((job) => [job.id, { title: job.title, slug: job.slug }]));
    const applications = (rows ?? []).map((application) => ({
      ...application,
      job: jobMap.get(application.job_id) ?? null
    }));

    return NextResponse.json({
      ok: true,
      accountEmail: auth.user.email ?? null,
      employer,
      applications
    });
  } catch (error) {
    console.error("Unexpected employer application dashboard error:", error);
    return NextResponse.json({ ok: false, error: "Unexpected error while loading employer applications." }, { status: 500 });
  }
}
