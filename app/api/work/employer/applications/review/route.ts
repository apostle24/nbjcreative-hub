import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const allowedStatuses = ["viewed", "shortlisted", "interviewing", "accepted", "rejected"] as const;
const allowedTransitions: Record<string, readonly string[]> = {
  submitted: ["submitted", "viewed", "shortlisted", "interviewing", "accepted", "rejected"],
  viewed: ["viewed", "shortlisted", "interviewing", "accepted", "rejected"],
  shortlisted: ["shortlisted", "interviewing", "accepted", "rejected"],
  interviewing: ["interviewing", "shortlisted", "accepted", "rejected"],
  accepted: ["accepted"],
  rejected: ["rejected"],
  withdrawn: []
};

export async function POST(request: Request) {
  try {
    const session = await createClient();
    const { data: auth, error: authError } = await session.auth.getUser();
    if (authError || !auth.user) {
      return NextResponse.json({ ok: false, error: "Please sign in to manage applications." }, { status: 401 });
    }

    const body = await request.json();
    const applicationId = typeof body?.applicationId === "string" ? body.applicationId.trim() : "";
    const status = typeof body?.status === "string" ? body.status : "";
    const note = typeof body?.employerNote === "string" ? body.employerNote.trim().slice(0, 2000) : "";
    const score = body?.qualityScore === null || body?.qualityScore === "" ? null : Number(body?.qualityScore);
    const hasInterviewAt = body?.interviewAt !== null && body?.interviewAt !== undefined && body?.interviewAt !== "";
    const rawInterviewAt = typeof body?.interviewAt === "string" ? body.interviewAt.trim() : "";
    if (hasInterviewAt && (!rawInterviewAt || !Number.isFinite(Date.parse(rawInterviewAt)))) {
      return NextResponse.json({ ok: false, error: "Enter a valid interview date and time." }, { status: 400 });
    }
    const interviewAt = rawInterviewAt ? new Date(rawInterviewAt).toISOString() : null;
    if (status === "interviewing" && (!interviewAt || Date.parse(interviewAt) <= Date.now())) {
      return NextResponse.json({ ok: false, error: "Set a future date and time before moving this application to Interview." }, { status: 400 });
    }

    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(applicationId)) {
      return NextResponse.json({ ok: false, error: "Invalid application reference." }, { status: 400 });
    }
    if (!allowedStatuses.includes(status as typeof allowedStatuses[number])) {
      return NextResponse.json({ ok: false, error: "Choose a valid hiring decision." }, { status: 400 });
    }
    if (score !== null && (!Number.isInteger(score) || score < 1 || score > 5)) {
      return NextResponse.json({ ok: false, error: "Quality score must be between 1 and 5." }, { status: 400 });
    }
    const admin = createAdminClient();
    const { data: application, error: lookupError } = await admin
      .from("work_job_applications")
      .select("id,job_id,applicant_id,status,interview_at,work_job_posts!inner(title,employer_id,work_employer_profiles!inner(owner_id))")
      .eq("id", applicationId)
      .maybeSingle();

    if (lookupError) return NextResponse.json({ ok: false, error: "Could not verify application ownership." }, { status: 500 });
    if (!application) return NextResponse.json({ ok: false, error: "Application not found." }, { status: 404 });

    const job = Array.isArray(application.work_job_posts) ? application.work_job_posts[0] : application.work_job_posts;
    const employer = job && (Array.isArray(job.work_employer_profiles) ? job.work_employer_profiles[0] : job.work_employer_profiles);
    if (employer?.owner_id !== auth.user.id) {
      return NextResponse.json({ ok: false, error: "You are not authorised to review this application." }, { status: 403 });
    }
    if (!allowedTransitions[application.status]?.includes(status)) {
      return NextResponse.json({
        ok: false,
        error: application.status === "accepted" || application.status === "rejected"
          ? "Accepted and rejected hiring decisions are final and cannot be changed here."
          : "This application can no longer move to the requested hiring status."
      }, { status: 409 });
    }

    const { data: saved, error: saveError } = await admin
      .from("work_job_applications")
      .update({
        status,
        employer_note: note || null,
        quality_score: score,
        interview_at: status === "interviewing" ? interviewAt : null
      })
      .eq("id", applicationId)
      .eq("status", application.status)
      .select("id,status,employer_note,quality_score,interview_at")
      .maybeSingle();

    if (saveError) return NextResponse.json({ ok: false, error: "Could not save the hiring update." }, { status: 500 });
    if (!saved) return NextResponse.json({ ok: false, error: "The application update was not confirmed." }, { status: 409 });

    const previousInterviewAt = application.interview_at ? new Date(application.interview_at).getTime() : null;
    const nextInterviewAt = saved.interview_at ? new Date(saved.interview_at).getTime() : null;
    // The database trigger in migration 0075 sends one notification for each
    // status transition. Send from this route only when the interview time
    // changes without a status transition, avoiding duplicate inbox entries.
    const statusChanged = application.status !== saved.status;
    const interviewChanged = previousInterviewAt !== nextInterviewAt;
    let notificationSent = false;
    if (!statusChanged && interviewChanged) {
      const jobTitle = Array.isArray(job) ? job[0]?.title : job?.title;
      const statusLabel = status === "interviewing" ? "invited to interview" : status;
      const interviewDetail = status === "interviewing" && saved.interview_at
        ? ` Your interview is scheduled for ${new Date(saved.interview_at).toLocaleString("en", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })} (UTC).`
        : "";
      const { error: notificationError } = await admin.from("customer_notifications").insert({
        customer_id: application.applicant_id,
        notification_type: "work_application",
        title: "Your job application has been updated",
        message: `The employer has ${statusLabel} your application for ${jobTitle || "a job opportunity"}.${interviewDetail}`,
        action_url: "/account/work-applications"
      });
      notificationSent = !notificationError;
      if (notificationError) console.error("Could not notify applicant about hiring update:", notificationError);
    }
    return NextResponse.json({ ok: true, application: saved, notificationSent });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected application review error.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
