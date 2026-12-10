import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

function maskDestination(value: string) {
  const compact = value.replace(/\s+/g, "");
  return "•••• " + compact.slice(-4);
}

async function getUser() {
  const session = await createClient();
  const { data: { user }, error } = await session.auth.getUser();
  return error || !user ? null : user;
}

export async function GET() {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in to manage your Work payout details." }, { status: 401 });
  const admin = createAdminClient();
  const { data, error } = await admin.from("work_freelancer_payout_methods")
    .select("method_type,country_code,currency,provider_name,account_name,destination_reference,branch_name,updated_at")
    .eq("freelancer_id", user.id).maybeSingle();
  if (error) return NextResponse.json({ error: "Could not load your Work payout destination." }, { status: 500 });
  if (!data) return NextResponse.json({ method: null });
  return NextResponse.json({ method: {
    method_type: data.method_type, country_code: data.country_code, currency: data.currency,
    provider_name: data.provider_name, account_name: data.account_name,
    destination_masked: maskDestination(data.destination_reference), branch_name: data.branch_name,
    updated_at: data.updated_at
  } });
}

export async function PUT(request: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in to save your Work payout details." }, { status: 401 });
  try {
    const body = await request.json();
    const methodType = body?.method_type === "bank" || body?.method_type === "mobile_money" ? body.method_type : null;
    const countryCode = String(body?.country_code || "").trim().toUpperCase();
    const currency = String(body?.currency || "").trim().toUpperCase();
    const providerName = String(body?.provider_name || "").trim();
    const accountName = String(body?.account_name || "").trim();
    const destination = String(body?.destination_reference || "").trim();
    const branchName = String(body?.branch_name || "").trim();
    if (!methodType || !/^[A-Z]{2}$/.test(countryCode) || !/^[A-Z]{3}$/.test(currency) ||
        providerName.length < 2 || providerName.length > 100 ||
        accountName.length < 2 || accountName.length > 120 ||
        !/^[A-Za-z0-9 +().\/-]{5,64}$/.test(destination) ||
        branchName.length > 120) {
      return NextResponse.json({ error: "Enter a valid payout method, country, currency, provider, account name and destination reference." }, { status: 400 });
    }
    const admin = createAdminClient();
    const { error } = await admin.from("work_freelancer_payout_methods").upsert({
      freelancer_id: user.id, method_type: methodType, country_code: countryCode,
      currency, provider_name: providerName, account_name: accountName,
      destination_reference: destination, branch_name: branchName || null,
      updated_at: new Date().toISOString()
    }, { onConflict: "freelancer_id" });
    if (error) return NextResponse.json({ error: "Could not save your Work payout destination." }, { status: 500 });
    return NextResponse.json({ ok: true, method: {
      method_type: methodType, country_code: countryCode, currency,
      provider_name: providerName, account_name: accountName,
      destination_masked: maskDestination(destination), branch_name: branchName || null
    } });
  } catch {
    return NextResponse.json({ error: "Could not save your Work payout destination." }, { status: 500 });
  }
}
