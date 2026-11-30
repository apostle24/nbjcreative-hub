import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const session = await createClient();
    const { data: auth, error: authError } = await session.auth.getUser();
    if (authError || !auth.user) {
      return NextResponse.json({ ok: false, error: "Please sign in to manage your applications." }, { status: 401 });
    }

    const body = await request.json();
    const applicationId = typeof body?.applicationId === "string" ? body.applicationId.trim() : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(applicationId)) {
      return NextResponse.json({ ok: false, error: "Invalid application reference." }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data: application, error: lookupError } = await admin
      .from("work_job_applications")
      .select("id,applicant_id,status,work_job_posts!inner(title,work_employer_profiles!inner(owner_id))")
      .eq("id", applicationId)
      .maybeSingle();

    if (lookupError) return NextResponse.json({ ok: false, error: "Could not verify application ownership." }, { status: 500 });
    if (!application) return NextResponse.json({ ok: false, error: "Application not found." }, { status: 404 });
    if (application.applicant_id !== auth.user.id) {
      return NextResponse.json({ ok: false, error: "You can only withdraw your own applications." }, { status: 403 });
    }
    if (!["submitted", "viewed", "shortlisted", "interviewing"].includes(application.status)) {
      return NextResponse.json({ ok: false, error: "This application can no longer be withdrawn here. Please contact the employer if you need to discuss it." }, { status: 409 });
    }

    const { data: saved, error: saveError } = await admin
      .from("work_job_applications")
      .update({ status: "withdrawn", interview_at: null })
      .eq("id", applicationId)
      .eq("applicant_id", auth.user.id)
      .in("status", ["submitted", "viewed", "shortlisted", "interviewing"])
      .select("id,status")
      .maybeSingle();

    if (saveError) return NextResponse.json({ ok: false, error: "Could not withdraw this application." }, { status: 500 });
    if (!saved) return NextResponse.json({ ok: false, error: "The application changed before it could be withdrawn. Refresh and try again." }, { status: 409 });

    const job = Array.isArray(application.work_job_posts) ? application.work_job_posts[0] : application.work_job_posts;
    const employer = job && (Array.isArray(job.work_employer_profiles) ? job.work_employer_profiles[0] : job.work_employer_profiles);
    if (employer?.owner_id) {
      const { error: notificationError } = await admin.from("customer_notifications").insert({
        customer_id: employer.owner_id,
        notification_type: "work_application",
        title: "A candidate withdrew an application",
        message: "A candidate has withdrawn their application for " + (job?.title || "your opportunity") + ".",
        action_url: "/work/employer/applications"
      });
      if (notificationError) console.error("Could not notify employer about application withdrawal:", notificationError);
    }

    return NextResponse.json({ ok: true, application: saved });
  } catch {
    return NextResponse.json({ ok: false, error: "Unexpected application withdrawal error." }, { status: 500 });
  }
}
