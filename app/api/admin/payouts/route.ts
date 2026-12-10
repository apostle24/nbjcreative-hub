import { NextResponse } from "next/server";
import { requirePlatformAdmin } from "@/lib/auth/platform-admin";

export const dynamic = "force-dynamic";

async function requireAdmin() {
  const access = await requirePlatformAdmin();
  if ("response" in access) return { error: access.response };
  return { admin: access.admin, userId: access.user.id };
}
export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const { data, error } = await auth.admin!.from("vendor_payout_requests")
    .select("id,vendor_id,amount,currency,status,vendor_note,admin_note,payout_method_snapshot,requested_at,reviewed_at,paid_at,reviewed_by,paid_by,vendor_profiles(store_name,store_slug,contact_email)")
    .order("requested_at", { ascending: false }).limit(500);
  if (error) return NextResponse.json({ error: "Could not load payout requests: " + error.message }, { status: 500 });
  const requests = data ?? [];
  const reviewerIds = [...new Set(requests.flatMap(item => [item.reviewed_by, item.paid_by]).filter((id): id is string => Boolean(id)))];
  const { data: reviewers, error: reviewersError } = reviewerIds.length
    ? await auth.admin!.from("profiles").select("id,full_name,email").in("id", reviewerIds)
    : { data: [], error: null };
  if (reviewersError) return NextResponse.json({ error: "Could not load payout reviewer identities." }, { status: 500 });
  const reviewerMap = new Map((reviewers ?? []).map(profile => [profile.id, profile]));
  return NextResponse.json({
    requests: requests.map(item => ({
      ...item,
      reviewed_by_profile: item.reviewed_by ? reviewerMap.get(item.reviewed_by) ?? null : null,
      paid_by_profile: item.paid_by ? reviewerMap.get(item.paid_by) ?? null : null
    }))
  });
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  try {
    const body = await request.json();
    const id = typeof body?.id === "string" ? body.id.trim() : "";
    const status = body?.status;
    const adminNote = typeof body?.adminNote === "string" ? body.adminNote.trim().slice(0, 1000) : "";
    const confirmsExternalPayment = body?.confirmsExternalPayment === true;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      return NextResponse.json({ error: "Invalid payout request ID." }, { status: 400 });
    }
    if (!["approved", "rejected", "paid"].includes(status)) {
      return NextResponse.json({ error: "Choose approve, reject or mark paid." }, { status: 400 });
    }
    if (status === "paid" && !confirmsExternalPayment) {
      return NextResponse.json({ error: "Confirm that the transfer has already been completed outside NBJCreative Hub." }, { status: 400 });
    }
    const { data: current, error: readError } = await auth.admin!.from("vendor_payout_requests")
      .select("id,status,admin_note").eq("id", id).maybeSingle();
    if (readError) return NextResponse.json({ error: "Could not read payout request." }, { status: 500 });
    if (!current) return NextResponse.json({ error: "Payout request not found." }, { status: 404 });
    if (current.status === "rejected" || current.status === "paid") {
      return NextResponse.json({ error: "This payout request is already closed." }, { status: 409 });
    }
    if (status === "paid" && current.status !== "approved") {
      return NextResponse.json({ error: "Approve the request before marking it paid." }, { status: 409 });
    }
    if (status !== "paid" && current.status !== "pending") {
      return NextResponse.json({ error: "Only pending payout requests can be approved or rejected." }, { status: 409 });
    }
    const now = new Date().toISOString();
    const update: Record<string, unknown> = { status, admin_note: adminNote || current.admin_note || null, reviewed_at: now };
    if (status === "paid") { update.paid_at = now; update.paid_by = auth.userId; }
    else update.reviewed_by = auth.userId;
    const { data: saved, error: updateError } = await auth.admin!.from("vendor_payout_requests")
      .update(update)
      .eq("id", id)
      .eq("status", current.status)
      .select("id,status,admin_note,reviewed_at,paid_at,reviewed_by,paid_by")
      .maybeSingle();
    if (updateError) return NextResponse.json({ error: "Could not save payout decision: " + updateError.message }, { status: 500 });
    if (!saved || saved.status !== status) return NextResponse.json({ error: "The database did not confirm the payout decision." }, { status: 409 });
    return NextResponse.json({ ok: true, request: saved });
  } catch {
    return NextResponse.json({ error: "Invalid payout request." }, { status: 400 });
  }
}
