import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

function maskDestination(value: unknown) {
  if (typeof value !== "string" || !value) return null;
  const compact = value.replace(/\s+/g, "");
  return "•••• " + compact.slice(-4);
}

export async function GET() {
  const session = await createClient();
  const { data: { user }, error: authError } = await session.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Sign in to view your Work payouts." }, { status: 401 });
  const admin = createAdminClient();
  const [earningsResult, requestsResult, methodResult] = await Promise.all([
    admin.from("work_freelancer_earnings").select("currency,amount,status").eq("freelancer_id", user.id),
    admin.from("work_freelancer_payout_requests").select("id,amount,currency,status,freelancer_note,admin_note,requested_at,reviewed_at,paid_at,payout_method_snapshot").eq("freelancer_id", user.id).order("requested_at", { ascending: false }).limit(50),
    admin.from("work_freelancer_payout_methods").select("method_type,country_code,currency,provider_name,account_name,destination_reference,branch_name,updated_at").eq("freelancer_id", user.id).maybeSingle()
  ]);
  if (earningsResult.error || requestsResult.error || methodResult.error) {
    return NextResponse.json({ error: "Could not load your Work payout information." }, { status: 500 });
  }
  const balances = new Map<string,{currency:string;available:number;requested:number;paid:number}>();
  for (const item of earningsResult.data ?? []) {
    const code = String(item.currency).trim().toUpperCase();
    const balance = balances.get(code) || { currency: code, available: 0, requested: 0, paid: 0 };
    const amount = Number(item.amount) || 0;
    if (item.status === "available") balance.available += amount;
    if (item.status === "requested") balance.requested += amount;
    if (item.status === "paid") balance.paid += amount;
    balances.set(code,balance);
  }
  const method = methodResult.data ? {
    method_type: methodResult.data.method_type,
    country_code: methodResult.data.country_code,
    currency: methodResult.data.currency,
    provider_name: methodResult.data.provider_name,
    account_name: methodResult.data.account_name,
    destination_masked: maskDestination(methodResult.data.destination_reference),
    branch_name: methodResult.data.branch_name,
    updated_at: methodResult.data.updated_at
  } : null;
  const requests = (requestsResult.data ?? []).map(item => {
    const snapshot = item.payout_method_snapshot && typeof item.payout_method_snapshot === "object"
      ? { ...(item.payout_method_snapshot as Record<string,unknown>) } : {};
    if (typeof snapshot.destination_reference === "string") {
      snapshot.destination_reference = maskDestination(snapshot.destination_reference);
    }
    return { ...item, payout_method_snapshot: snapshot };
  });
  return NextResponse.json({ balances: [...balances.values()], method, requests });
}

export async function POST(request: Request) {
  const session = await createClient();
  const { data: { user }, error: authError } = await session.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Sign in to request a Work payout." }, { status: 401 });
  try {
    const body = await request.json();
    const currency = typeof body?.currency === "string" ? body.currency.trim().toUpperCase() : "";
    const note = typeof body?.note === "string" ? body.note.trim() : null;
    if (!/^[A-Z]{3}$/.test(currency) || (note && note.length > 1000)) {
      return NextResponse.json({ error: "Choose a valid currency and keep your note under 1,000 characters." }, { status: 400 });
    }
    const { data, error } = await session.rpc("request_work_freelancer_payout", {
      p_currency: currency, p_freelancer_note: note
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true, request: Array.isArray(data) ? data[0] : data });
  } catch {
    return NextResponse.json({ error: "Could not submit your Work payout request." }, { status: 500 });
  }
}
