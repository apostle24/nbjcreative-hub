import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const session = await createClient();
    const { data: auth, error: authError } = await session.auth.getUser();
    if (authError || !auth.user) return NextResponse.json({ ok: false, error: "Please sign in to submit your milestone." }, { status: 401 });

    const body = await request.json();
    const milestoneId = typeof body?.milestoneId === "string" ? body.milestoneId.trim() : "";
    const note = typeof body?.submissionNote === "string" ? body.submissionNote.trim() : "";
    const url = typeof body?.submissionUrl === "string" ? body.submissionUrl.trim() : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(milestoneId))
      return NextResponse.json({ ok: false, error: "Invalid milestone reference." }, { status: 400 });
    if (note.length < 10 || note.length > 10000)
      return NextResponse.json({ ok: false, error: "Add a submission note of at least 10 characters (maximum 10,000)." }, { status: 400 });
    if (url && (!/^https:\/\//i.test(url) || url.length > 2048))
      return NextResponse.json({ ok: false, error: "The deliverable link must be a valid HTTPS URL under 2,048 characters." }, { status: 400 });

    const admin = createAdminClient();
    const { data: milestone, error: milestoneError } = await admin.from("work_engagement_milestones")
      .select("id,engagement_id,title,status").eq("id", milestoneId).maybeSingle();
    if (milestoneError) return NextResponse.json({ ok: false, error: "Could not verify this milestone." }, { status: 500 });
    if (!milestone) return NextResponse.json({ ok: false, error: "Milestone not found." }, { status: 404 });

    const { data: engagement, error: engagementError } = await admin.from("work_engagements")
      .select("id,applicant_id,employer_owner_id,status").eq("id", milestone.engagement_id).maybeSingle();
    if (engagementError || !engagement) return NextResponse.json({ ok: false, error: "Could not verify this engagement." }, { status: 500 });
    if (engagement.applicant_id !== auth.user.id) return NextResponse.json({ ok: false, error: "Only the assigned candidate can submit this milestone." }, { status: 403 });
    if (engagement.status !== "accepted") return NextResponse.json({ ok: false, error: "The engagement must be accepted before work can be submitted." }, { status: 409 });
    const { data: milestonePayment, error: paymentError } = await admin.from("work_milestone_payments")
      .select("status").eq("milestone_id", milestoneId).maybeSingle();
    if (paymentError) return NextResponse.json({ ok: false, error: "Could not verify that this milestone has been paid." }, { status: 503 });
    if (milestonePayment?.status !== "paid") return NextResponse.json({ ok: false, error: "The employer must pay this milestone before you can submit its work." }, { status: 409 });
    if (!["planned", "in_progress", "revision_requested"].includes(milestone.status))
      return NextResponse.json({ ok: false, error: "This milestone is not currently open for submission." }, { status: 409 });

    const { data: saved, error: updateError } = await admin.from("work_engagement_milestones")
      .update({ status: "submitted", submission_note: note, submission_url: url || null, revision_note: null, submitted_at: new Date().toISOString() })
      .eq("id", milestoneId).eq("engagement_id", engagement.id).in("status", ["planned", "in_progress", "revision_requested"])
      .select("id").maybeSingle();
    if (updateError) return NextResponse.json({ ok: false, error: "Could not save your milestone submission." }, { status: 500 });
    if (!saved) return NextResponse.json({ ok: false, error: "This milestone changed while you were submitting. Refresh and try again." }, { status: 409 });

    const { error: notificationError } = await admin.from("customer_notifications").insert({
      customer_id: engagement.employer_owner_id, notification_type: "work_application",
      title: "Milestone submitted for review", message: "The candidate submitted the milestone: " + milestone.title + ".",
      action_url: "/work/employer/applications"
    });
    if (notificationError) console.error("Could not notify employer about milestone submission:", notificationError);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, error: "Unexpected milestone submission error." }, { status: 500 });
  }
}