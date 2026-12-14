import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPaystackMerchantCountry, isPaystackCurrencySupported } from "@/lib/paystack-currency";
import { isWorkMilestonePaymentRetryReady } from "@/lib/work-milestone-payment-retry";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const session = await createClient();
    const { data: auth } = await session.auth.getUser();
    if (!auth.user) return NextResponse.json({ error: "Please sign in as the hiring employer." }, { status: 401 });
    const body = await request.json();
    const milestoneId = typeof body?.milestoneId === "string" ? body.milestoneId.trim() : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(milestoneId))
      return NextResponse.json({ error: "Invalid milestone reference." }, { status: 400 });
    const secret = process.env.PAYSTACK_SECRET_KEY;
    if (!secret) return NextResponse.json({ error: "Paystack is not configured on the server." }, { status: 503 });

    const admin = createAdminClient();
    const { data: milestone, error: milestoneError } = await admin.from("work_engagement_milestones")
      .select("id,engagement_id,title,amount,status,sequence").eq("id", milestoneId).maybeSingle();
    if (milestoneError || !milestone) return NextResponse.json({ error: "Milestone not found." }, { status: 404 });
    const { data: engagement, error: engagementError } = await admin.from("work_engagements")
      .select("id,title,currency,applicant_id,employer_owner_id,status").eq("id", milestone.engagement_id).maybeSingle();
    if (engagementError || !engagement) return NextResponse.json({ error: "Could not verify the engagement." }, { status: 500 });
    if (engagement.employer_owner_id !== auth.user.id) return NextResponse.json({ error: "Only the hiring employer can pay this milestone." }, { status: 403 });
    if (engagement.status !== "accepted") return NextResponse.json({ error: "The candidate must accept the engagement before payment." }, { status: 409 });
    if (!["planned","in_progress","revision_requested"].includes(milestone.status)) return NextResponse.json({ error: "This milestone is not ready for payment." }, { status: 409 });

    const { data: earlier, error: earlierError } = await admin.from("work_engagement_milestones")
      .select("id,status").eq("engagement_id", engagement.id).lt("sequence", milestone.sequence);
    if (earlierError) return NextResponse.json({ error: "Could not validate milestone order." }, { status: 500 });
    if ((earlier || []).some(row => row.status !== "approved")) return NextResponse.json({ error: "Pay and complete earlier milestones before starting this one." }, { status: 409 });

    const { data: existing, error: existingError } = await admin.from("work_milestone_payments")
      .select("id,reference,status,created_at,updated_at").eq("milestone_id", milestone.id).maybeSingle();
    if (existingError) return NextResponse.json({ error: "Could not check milestone payment status." }, { status: 500 });
    if (existing?.status === "paid") return NextResponse.json({ error: "This milestone has already been paid." }, { status: 409 });
    if (existing?.status === "pending") {
      const { data: savedSession, error: sessionReadError } = await admin.from("work_milestone_payment_sessions")
        .select("authorization_url").eq("payment_id", existing.id).maybeSingle();
      if (sessionReadError) return NextResponse.json({ error: "Could not load the existing checkout session." }, { status: 503 });
      if (savedSession?.authorization_url) {
        return NextResponse.json({ authorizationUrl: savedSession.authorization_url, reference: existing.reference, reused: true });
      }
      if (!isWorkMilestonePaymentRetryReady(existing.updated_at)) {
        return NextResponse.json({ error: "The payment session is still being prepared. Wait briefly, then try again." }, { status: 409 });
      }
    }

    const amount = Math.round(Number(milestone.amount) * 100);
    const currency = String(engagement.currency).trim().toUpperCase();
    if (!Number.isSafeInteger(amount) || amount < 1 || !/^[A-Z]{3}$/.test(currency))
      return NextResponse.json({ error: "The stored milestone amount or currency is invalid." }, { status: 400 });

    const merchantCountry = getPaystackMerchantCountry();
    if (!isPaystackCurrencySupported(currency, merchantCountry)) {
      return NextResponse.json({
        error: `${currency} milestone payments are not enabled for the current Paystack merchant market (${merchantCountry}). The engagement needs a supported payment option before this milestone can be funded.`,
        code: "UNSUPPORTED_PAYMENT_CURRENCY"
      }, { status: 422 });
    }
    const { data: employerUser, error: userError } = await admin.auth.admin.getUserById(auth.user.id);
    const email = employerUser?.user?.email;
    if (userError || !email) return NextResponse.json({ error: "Your account needs a valid email address for Paystack checkout." }, { status: 400 });

    const reference = "NBJW-" + crypto.randomUUID().replace(/-/g,"").toUpperCase();
    const paymentRecord = {
      milestone_id: milestone.id, engagement_id: engagement.id, employer_id: auth.user.id,
      freelancer_id: engagement.applicant_id, reference, amount: milestone.amount, currency,
      status: "pending", paystack_transaction_id: null, paid_at: null, updated_at: new Date().toISOString()
    };
    let paymentId = "";
    if (existing) {
      const query = admin.from("work_milestone_payments").update(paymentRecord).eq("id", existing.id);
      const { data: saved, error: saveError } = existing.status === "pending"
        ? await query.eq("status", "pending").lt("updated_at", new Date(Date.now() - 120000).toISOString()).select("id").maybeSingle()
        : await query.eq("status", "failed").select("id").maybeSingle();
      if (saveError) return NextResponse.json({ error: "Could not reset the failed payment attempt." }, { status: 500 });
      if (!saved) return NextResponse.json({ error: "Another request is already preparing this milestone payment. Refresh and try again." }, { status: 409 });

      // Only the request that wins the compare-and-set claim may remove the
      // previous session. Deleting before the claim lets a losing concurrent
      // request erase a checkout URL created by the winner after its own read.
      const { error: deleteSessionError } = await admin.from("work_milestone_payment_sessions").delete().eq("payment_id", existing.id);
      if (deleteSessionError) return NextResponse.json({ error: "Could not reset the previous checkout session. Please contact support." }, { status: 503 });
      paymentId = saved.id;
    } else {
      const { data: created, error: insertError } = await admin.from("work_milestone_payments")
        .insert(paymentRecord).select("id").single();
      if (insertError || !created) return NextResponse.json({ error: "A payment record already exists or could not be created. Refresh before retrying." }, { status: 409 });
      paymentId = created.id;
    }

    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://nbjcreative-hub.onrender.com";
    let response: Response;
    try {
      response = await fetch("https://api.paystack.co/transaction/initialize", {
        method: "POST", headers: { Authorization: "Bearer " + secret, "Content-Type": "application/json" },
        body: JSON.stringify({
          email, amount, currency, reference, callback_url: siteUrl + "/payment/callback",
          metadata: { payment_type: "work_milestone", work_reference: reference, milestone_id: milestone.id, engagement_id: engagement.id, employer_id: auth.user.id }
        }), cache: "no-store", signal: AbortSignal.timeout(20000)
      });
    } catch {
      await admin.from("work_milestone_payments").update({ status: "failed" }).eq("id", paymentId).eq("status", "pending");
      return NextResponse.json({ error: "Paystack could not be reached. The attempt is closed; you can safely retry." }, { status: 502 });
    }
    let result: any;
    try { result = await response.json(); }
    catch {
      await admin.from("work_milestone_payments").update({ status: "failed" }).eq("id", paymentId).eq("status", "pending");
      return NextResponse.json({ error: "Paystack returned an unreadable checkout response. You can safely retry." }, { status: 502 });
    }
    const authorizationUrl = result?.data?.authorization_url;
    if (!response.ok || !result?.status || typeof authorizationUrl !== "string" || !authorizationUrl.startsWith("https://")) {
      await admin.from("work_milestone_payments").update({ status: "failed" }).eq("id", paymentId).eq("status", "pending");
      return NextResponse.json({ error: result?.message || "Paystack could not initialize this milestone payment." }, { status: 502 });
    }
    const { error: sessionSaveError } = await admin.from("work_milestone_payment_sessions").insert({
      payment_id: paymentId, authorization_url: authorizationUrl
    });
    if (sessionSaveError) {
      await admin.from("work_milestone_payments").update({ status: "failed" }).eq("id", paymentId).eq("status", "pending");
      return NextResponse.json({ error: "The checkout link could not be saved. No payment link was released; you can safely retry." }, { status: 503 });
    }
    return NextResponse.json({ authorizationUrl, reference });
  } catch {
    return NextResponse.json({ error: "Unable to start milestone payment. Please try again." }, { status: 500 });
  }
}