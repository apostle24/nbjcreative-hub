import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const session = await createClient();
    const { data: auth, error: authError } = await session.auth.getUser();
    if (authError || !auth.user) return NextResponse.json({ ok: false, error: "Please sign in to review this milestone." }, { status: 401 });

    const body = await request.json();
    const milestoneId = typeof body?.milestoneId === "string" ? body.milestoneId.trim() : "";
    const decision = body?.decision;
    const revisionNote = typeof body?.revisionNote === "string" ? body.revisionNote.trim() : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(milestoneId))
      return NextResponse.json({ ok: false, error: "Invalid milestone reference." }, { status: 400 });
    if (decision !== "approve" && decision !== "request_revision")
      return NextResponse.json({ ok: false, error: "Choose approve or request revision." }, { status: 400 });
    if (decision === "request_revision" && (revisionNote.length < 5 || revisionNote.length > 5000))
      return NextResponse.json({ ok: false, error: "Explain the requested changes (5–5,000 characters)." }, { status: 400 });

    const admin = createAdminClient();
    const { data: milestone, error: milestoneError } = await admin.from("work_engagement_milestones")
      .select("id,engagement_id,title,status").eq("id", milestoneId).maybeSingle();
    if (milestoneError) return NextResponse.json({ ok: false, error: "Could not verify this milestone." }, { status: 500 });
    if (!milestone) return NextResponse.json({ ok: false, error: "Milestone not found." }, { status: 404 });

    const { data: engagement, error: engagementError } = await admin.from("work_engagements")
      .select("id,applicant_id,employer_owner_id,status").eq("id", milestone.engagement_id).maybeSingle();
    if (engagementError || !engagement) return NextResponse.json({ ok: false, error: "Could not verify this engagement." }, { status: 500 });
    if (engagement.employer_owner_id !== auth.user.id) return NextResponse.json({ ok: false, error: "Only the hiring employer can review this milestone." }, { status: 403 });
    if (engagement.status !== "accepted" || milestone.status !== "submitted")
      return NextResponse.json({ ok: false, error: "Only submitted milestones in an accepted engagement can be reviewed." }, { status: 409 });

    if (decision === "approve") {
      // Use the authenticated session so the SECURITY DEFINER RPC receives auth.uid().
      // The RPC independently verifies employer ownership, engagement state, and payment.
      const { data: approved, error: approvalError } = await session.rpc("approve_work_milestone_and_create_earning", {
        p_milestone_id: milestoneId, p_employer_id: auth.user.id
      });
      if (approvalError || approved !== true) return NextResponse.json({ ok: false, error: approvalError?.message || "Milestone approval could not be recorded. Confirm the milestone has been paid." }, { status: 409 });
    } else {
      const { data: saved, error: updateError } = await admin.from("work_engagement_milestones")
        .update({ status: "revision_requested", revision_note: revisionNote, approved_at: null, completed_at: null })
        .eq("id", milestoneId).eq("engagement_id", engagement.id).eq("status", "submitted")
        .select("id").maybeSingle();
      if (updateError) return NextResponse.json({ ok: false, error: "Could not save the milestone review." }, { status: 500 });
      if (!saved) return NextResponse.json({ ok: false, error: "This milestone was already reviewed. Refresh and check its status." }, { status: 409 });
    }

    const { error: notificationError } = await admin.from("customer_notifications").insert({
      customer_id: engagement.applicant_id, notification_type: "work_application",
      title: decision === "approve" ? "Milestone approved" : "Changes requested on a milestone",
      message: decision === "approve" ? "Your milestone was approved: " + milestone.title + "." : "The employer requested changes to: " + milestone.title + ". " + revisionNote,
      action_url: "/account/work-applications"
    });
    if (notificationError) console.error("Could not notify candidate about milestone review:", notificationError);
    return NextResponse.json({ ok: true, status: decision === "approve" ? "approved" : "revision_requested" });
  } catch {
    return NextResponse.json({ ok: false, error: "Unexpected milestone review error." }, { status: 500 });
  }
}
