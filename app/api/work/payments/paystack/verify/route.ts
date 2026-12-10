import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const session = await createClient();
    const { data: auth } = await session.auth.getUser();
    if (!auth.user) return NextResponse.json({ error: "Please sign in to verify this payment." }, { status: 401 });
    const body = await request.json();
    const reference = typeof body?.reference === "string" ? body.reference.trim() : "";
    if (!reference) return NextResponse.json({ error: "Payment reference is missing." }, { status: 400 });
    const secret = process.env.PAYSTACK_SECRET_KEY;
    if (!secret) return NextResponse.json({ error: "Paystack is not configured." }, { status: 503 });

    const response = await fetch("https://api.paystack.co/transaction/verify/" + encodeURIComponent(reference), {
      headers: { Authorization: "Bearer " + secret }, cache: "no-store"
    });
    const result = await response.json();
    const payment = result?.data;
    if (!response.ok || !result?.status || !payment || payment.reference !== reference)
      return NextResponse.json({ error: "We could not retrieve this Paystack transaction." }, { status: 502 });
    const metadata = payment.metadata || {};
    if (metadata.payment_type !== "work_milestone" || metadata.work_reference !== reference || metadata.employer_id !== auth.user.id)
      return NextResponse.json({ error: "This payment does not match your NBJ Work milestone." }, { status: 403 });
    const admin = createAdminClient();
    const { data: record, error: lookupError } = await admin.from("work_milestone_payments")
      .select("id,employer_id,reference").eq("reference", reference).maybeSingle();
    if (lookupError || !record || record.employer_id !== auth.user.id)
      return NextResponse.json({ error: "No matching milestone payment was found in your account." }, { status: 404 });
    if (payment.status !== "success") {
      if (payment.status === "failed" || payment.status === "abandoned") {
        await admin.from("work_milestone_payments").update({ status: "failed" }).eq("id", record.id).eq("status", "pending");
        await admin.from("work_milestone_payment_sessions").delete().eq("payment_id", record.id);
      }
      return NextResponse.json({ error: payment.status === "pending" ? "Paystack is still processing this payment. Check again shortly." : "Paystack did not complete this payment. You may start a new attempt." }, { status: 409 });
    }
    if (metadata.payment_type !== "work_milestone" || metadata.work_reference !== reference || metadata.employer_id !== auth.user.id)
      return NextResponse.json({ error: "This payment does not match your NBJ Work milestone." }, { status: 403 });

    const { data, error } = await admin.rpc("fulfill_work_milestone_payment", {
      p_reference: reference, p_transaction_id: String(payment.id),
      p_amount_subunits: Number(payment.amount), p_currency: String(payment.currency)
    });
    if (error || !data?.[0]) return NextResponse.json({ error: "Payment was verified but could not be recorded. Contact support and do not pay again." }, { status: 500 });
    await admin.from("work_milestone_payment_sessions").delete().eq("payment_id", record.id);
    return NextResponse.json({ ok: true, type: "work_milestone", milestoneId: data[0].milestone_id, alreadyPaid: data[0].already_paid });
  } catch {
    return NextResponse.json({ error: "Unable to verify this payment. Please try again." }, { status: 500 });
  }
}