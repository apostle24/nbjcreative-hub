import { NextResponse } from "next/server";
import { requirePlatformAdmin } from "@/lib/auth/platform-admin";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requirePlatformAdmin();
  if ("response" in auth) return auth.response;
  const { data, error } = await auth.admin.from("work_freelancer_payout_requests")
    .select("id,freelancer_id,amount,currency,status,payout_method_snapshot,freelancer_note,admin_note,requested_at,reviewed_at,paid_at,reviewed_by,paid_by")
    .order("requested_at", { ascending: false }).limit(200);
  if (error) return NextResponse.json({ error: "Could not load Work payout requests." }, { status: 500 });
  const requests = data ?? [];
  const profileIds = [...new Set(requests.flatMap(item => [item.freelancer_id,item.reviewed_by,item.paid_by]).filter((id): id is string => Boolean(id)))];
  const { data: profiles, error: profileError } = profileIds.length
    ? await auth.admin.from("profiles").select("id,full_name,email").in("id",profileIds)
    : { data: [], error: null };
  if (profileError) return NextResponse.json({ error: "Could not load Work payout account identities." }, { status: 500 });
  const profileMap = new Map((profiles ?? []).map(profile => [profile.id,profile]));
  return NextResponse.json({ requests: requests.map(item => ({
    ...item,
    freelancer: profileMap.get(item.freelancer_id) ?? null,
    reviewer: item.reviewed_by ? profileMap.get(item.reviewed_by) ?? null : null,
    payer: item.paid_by ? profileMap.get(item.paid_by) ?? null : null
  })) });
}

export async function PATCH(request: Request) {
  const auth = await requirePlatformAdmin();
  if ("response" in auth) return auth.response;
  try {
    const body = await request.json();
    const requestId = typeof body?.requestId === "string" ? body.requestId.trim() : "";
    const action = body?.action;
    const note = typeof body?.adminNote === "string" ? body.adminNote.trim() : null;
    const confirmExternalPayment = body?.confirmExternalPayment === true;
    if (!/^[0-9a-f-]{36}$/i.test(requestId) || !["approve","reject","paid"].includes(action) || (note && note.length > 1000)) {
      return NextResponse.json({ error: "Invalid Work payout decision." }, { status: 400 });
    }
    if (action === "paid" && !confirmExternalPayment) {
      return NextResponse.json({ error: "Confirm that the external transfer has been completed before marking this payout as paid." }, { status: 400 });
    }
    const { data, error } = await auth.admin.rpc("review_work_freelancer_payout", {
      p_request_id: requestId,
      p_action: action,
      p_admin_note: note,
      p_admin_id: auth.user.id,
      p_confirm_external_payment: confirmExternalPayment
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 409 });
    return NextResponse.json({ ok: true, request: Array.isArray(data) ? data[0] : data });
  } catch {
    return NextResponse.json({ error: "Could not save the Work payout decision." }, { status: 500 });
  }
}
