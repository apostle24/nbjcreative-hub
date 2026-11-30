import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const session = await createClient();
    const { data: auth, error: authError } = await session.auth.getUser();
    if (authError || !auth.user) return NextResponse.json({ ok: false, error: "Please sign in to respond to this offer." }, { status: 401 });

    const body = await request.json();
    const engagementId = typeof body?.engagementId === "string" ? body.engagementId.trim() : "";
    const decision = body?.decision;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(engagementId))
      return NextResponse.json({ ok: false, error: "Invalid engagement reference." }, { status: 400 });
    if (decision !== "accepted" && decision !== "declined")
      return NextResponse.json({ ok: false, error: "Choose accept or decline." }, { status: 400 });

    const admin = createAdminClient();
    const { data: engagement, error: lookupError } = await admin.from("work_engagements")
      .select("id,title,applicant_id,employer_owner_id,status")
      .eq("id", engagementId).maybeSingle();
    if (lookupError) return NextResponse.json({ ok: false, error: "Could not verify this offer." }, { status: 500 });
    if (!engagement) return NextResponse.json({ ok: false, error: "Engagement offer not found." }, { status: 404 });
    if (engagement.applicant_id !== auth.user.id) return NextResponse.json({ ok: false, error: "Only the invited candidate can respond to this offer." }, { status: 403 });
    if (engagement.status !== "offered") return NextResponse.json({ ok: false, error: "This offer has already been answered or withdrawn." }, { status: 409 });

    const { data: saved, error: updateError } = await admin.from("work_engagements")
      .update({ status: decision, responded_at: new Date().toISOString() })
      .eq("id", engagementId).eq("applicant_id", auth.user.id).eq("status", "offered")
      .select("id,status").maybeSingle();
    if (updateError) return NextResponse.json({ ok: false, error: "Could not save your response." }, { status: 500 });
    if (!saved) return NextResponse.json({ ok: false, error: "This offer was already answered. Refresh and check its status." }, { status: 409 });

    const { error: notificationError } = await admin.from("customer_notifications").insert({
      customer_id: engagement.employer_owner_id, notification_type: "work_application",
      title: decision === "accepted" ? "Candidate accepted the engagement offer" : "Candidate declined the engagement offer",
      message: `The candidate ${decision} the engagement offer: ${engagement.title}.`,
      action_url: "/work/employer/applications"
    });
    if (notificationError) console.error("Could not notify employer about engagement response:", notificationError);
    return NextResponse.json({ ok: true, status: saved.status });
  } catch {
    return NextResponse.json({ ok: false, error: "Unexpected engagement response error." }, { status: 500 });
  }
}
