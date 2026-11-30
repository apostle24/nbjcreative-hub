import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const session = await createClient();
    const { data: auth, error: authError } = await session.auth.getUser();
    if (authError || !auth.user) {
      return NextResponse.json({ ok: false, error: "Please sign in to view candidate profiles." }, { status: 401 });
    }

    const body = await request.json();
    const applicationId = typeof body?.applicationId === "string" ? body.applicationId.trim() : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(applicationId)) {
      return NextResponse.json({ ok: false, error: "Invalid application reference." }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data: application, error: lookupError } = await admin
      .from("work_job_applications")
      .select("id,applicant_id,work_job_posts!inner(work_employer_profiles!inner(owner_id))")
      .eq("id", applicationId)
      .maybeSingle();

    if (lookupError) return NextResponse.json({ ok: false, error: "Could not verify application access." }, { status: 500 });
    if (!application) return NextResponse.json({ ok: false, error: "Application not found." }, { status: 404 });

    const job = Array.isArray(application.work_job_posts) ? application.work_job_posts[0] : application.work_job_posts;
    const employer = job && (Array.isArray(job.work_employer_profiles) ? job.work_employer_profiles[0] : job.work_employer_profiles);
    if (employer?.owner_id !== auth.user.id) {
      return NextResponse.json({ ok: false, error: "You are not authorised to view this candidate profile." }, { status: 403 });
    }

    const [{ data: profile }, { data: candidate }] = await Promise.all([
      admin.from("profiles").select("full_name").eq("id", application.applicant_id).maybeSingle(),
      admin.from("work_candidate_profiles")
        .select("professional_headline,professional_summary,location,country,skills,experience_years,education,certifications,website_url,linkedin_url,portfolio_url")
        .eq("user_id", application.applicant_id).maybeSingle()
    ]);

    return NextResponse.json({
      ok: true,
      profile: candidate ? {
        fullName: profile?.full_name?.trim() || "NBJ Work candidate",
        professionalHeadline: candidate.professional_headline,
        professionalSummary: candidate.professional_summary,
        location: candidate.location,
        country: candidate.country,
        skills: candidate.skills || [],
        experienceYears: candidate.experience_years,
        education: candidate.education,
        certifications: candidate.certifications,
        websiteUrl: candidate.website_url,
        linkedinUrl: candidate.linkedin_url,
        portfolioUrl: candidate.portfolio_url
      } : null
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Unexpected candidate profile access error." }, { status: 500 });
  }
}
