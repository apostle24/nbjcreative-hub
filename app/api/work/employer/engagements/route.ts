import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPaystackMerchantCountry, getPaystackSupportedCurrencies, isPaystackCurrencySupported } from "@/lib/paystack-currency";
import { isValidDateOnly } from "@/lib/work/date-validation";

export const dynamic = "force-dynamic";

type MilestoneInput = { title?: unknown; description?: unknown; amount?: unknown; dueDate?: unknown };

export async function POST(request: Request) {
  try {
    const session = await createClient();
    const { data: auth, error: authError } = await session.auth.getUser();
    if (authError || !auth.user) return NextResponse.json({ ok: false, error: "Please sign in to make an engagement offer." }, { status: 401 });

    const body = await request.json();
    const applicationId = typeof body?.applicationId === "string" ? body.applicationId.trim() : "";
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    const scope = typeof body?.scopeOfWork === "string" ? body.scopeOfWork.trim() : "";
    const currency = typeof body?.currency === "string" ? body.currency.trim().toUpperCase() : "";
    const amount = Number(body?.totalAmount);
    const terms = typeof body?.terms === "string" ? body.terms.trim() : "";
    const startDate = typeof body?.startDate === "string" && body.startDate ? body.startDate : null;
    const targetDate = typeof body?.targetCompletionDate === "string" && body.targetCompletionDate ? body.targetCompletionDate : null;
    const milestones = Array.isArray(body?.milestones) ? body.milestones as MilestoneInput[] : [];

    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(applicationId))
      return NextResponse.json({ ok: false, error: "Invalid application reference." }, { status: 400 });
    if (title.length < 3 || title.length > 180 || scope.length < 20 || scope.length > 10000)
      return NextResponse.json({ ok: false, error: "Enter an engagement title and a scope of work (20–10,000 characters)." }, { status: 400 });
    const merchantCountry = getPaystackMerchantCountry();
    if (!isPaystackCurrencySupported(currency, merchantCountry) || !Number.isFinite(amount) || amount <= 0 || Math.round(amount * 100) !== amount * 100) {
      const supported = getPaystackSupportedCurrencies(merchantCountry).join(", ") || "none";
      return NextResponse.json({
        ok: false,
        error: `The current Paystack merchant market (${merchantCountry}) supports ${supported} only. Choose an enabled currency and enter an amount with up to two decimal places.`
      }, { status: 400 });
    }
    if (terms.length > 10000 || milestones.length < 1 || milestones.length > 20)
      return NextResponse.json({ ok: false, error: "Add between 1 and 20 milestones. Terms may not exceed 10,000 characters." }, { status: 400 });
    if (startDate && !/^\d{4}-\d{2}-\d{2}$/.test(startDate) || targetDate && !/^\d{4}-\d{2}-\d{2}$/.test(targetDate))
      return NextResponse.json({ ok: false, error: "Enter valid project dates." }, { status: 400 });
    if (startDate && targetDate && targetDate < startDate)
      return NextResponse.json({ ok: false, error: "The target completion date must be on or after the start date." }, { status: 400 });

    if (milestones.some(m => m.dueDate !== undefined && m.dueDate !== null && m.dueDate !== "" && typeof m.dueDate !== "string"))\n      return NextResponse.json({ ok: false, error: "Enter a valid due date for each milestone." }, { status: 400 });\n\n    const cleanMilestones = milestones.map((m, index) => ({
      title: typeof m.title === "string" ? m.title.trim() : "",
      description: typeof m.description === "string" ? m.description.trim() : "",
      amount: Number(m.amount),
      sequence: index + 1,
      due_date: typeof m.dueDate === "string" && m.dueDate.trim() ? m.dueDate.trim() : null
    }));
    if (cleanMilestones.some(m => m.title.length < 3 || m.title.length > 180 || !Number.isFinite(m.amount) || m.amount <= 0 || Math.round(m.amount * 100) !== m.amount * 100 || m.description.length > 5000 || (m.due_date !== null && !isValidDateOnly(m.due_date)) || (m.due_date !== null && startDate !== null && m.due_date < startDate) || (m.due_date !== null && targetDate !== null && m.due_date > targetDate)))
      return NextResponse.json({ ok: false, error: "Check each milestone title, description and amount." }, { status: 400 });
    const milestoneTotal = Math.round(cleanMilestones.reduce((sum, m) => sum + m.amount, 0) * 100);
    if (milestoneTotal !== Math.round(amount * 100))
      return NextResponse.json({ ok: false, error: "Milestone amounts must add up exactly to the total engagement amount." }, { status: 400 });

    const admin = createAdminClient();
    const { data: application, error: lookupError } = await admin.from("work_job_applications")
      .select("id,applicant_id,status,job_id,work_job_posts!inner(title,employer_id,work_employer_profiles!inner(id,owner_id))")
      .eq("id", applicationId).maybeSingle();
    if (lookupError) return NextResponse.json({ ok: false, error: "Could not verify this application." }, { status: 500 });
    if (!application) return NextResponse.json({ ok: false, error: "Application not found." }, { status: 404 });
    const job = Array.isArray(application.work_job_posts) ? application.work_job_posts[0] : application.work_job_posts;
    const employer = job && (Array.isArray(job.work_employer_profiles) ? job.work_employer_profiles[0] : job.work_employer_profiles);
    if (employer?.owner_id !== auth.user.id) return NextResponse.json({ ok: false, error: "You are not authorised to make an offer for this application." }, { status: 403 });
    if (application.status !== "accepted") return NextResponse.json({ ok: false, error: "Only accepted applications can receive an engagement offer." }, { status: 409 });

    const { data: existing } = await admin.from("work_engagements").select("id").eq("application_id", applicationId).maybeSingle();
    if (existing) return NextResponse.json({ ok: false, error: "An engagement offer already exists for this application." }, { status: 409 });

    const { data: engagement, error: insertError } = await admin.from("work_engagements").insert({
      application_id: applicationId, employer_id: employer.id, employer_owner_id: auth.user.id,
      applicant_id: application.applicant_id, title, scope_of_work: scope, currency,
      total_amount: amount, terms: terms || null, start_date: startDate,
      target_completion_date: targetDate, status: "offered"
    }).select("id").single();
    if (insertError || !engagement) return NextResponse.json({ ok: false, error: insertError?.code === "23505" ? "An engagement offer already exists for this application." : "Could not create the engagement offer." }, { status: 500 });

    const { error: milestoneError } = await admin.from("work_engagement_milestones").insert(cleanMilestones.map(m => ({ ...m, engagement_id: engagement.id })));
    if (milestoneError) {
      await admin.from("work_engagements").delete().eq("id", engagement.id);
      return NextResponse.json({ ok: false, error: "The offer could not save its milestones. Please try again." }, { status: 500 });
    }

    const { error: notificationError } = await admin.from("customer_notifications").insert({
      customer_id: application.applicant_id, notification_type: "work_application",
      title: "You received a paid-work engagement offer",
      message: `The employer sent you an engagement offer for ${title}.`,
      action_url: "/account/work-applications"
    });
    if (notificationError) console.error("Could not notify candidate about engagement offer:", notificationError);
    return NextResponse.json({ ok: true, engagementId: engagement.id });
  } catch {
    return NextResponse.json({ ok: false, error: "Unexpected engagement offer error." }, { status: 500 });
  }
}
