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
  const { data, error } = await auth.admin!.from("marketplace_refund_requests")
    .select("id,order_id,customer_id,original_transaction_id,refund_reference,amount,currency,reason,customer_note,status,admin_id,admin_note,paystack_status,paystack_refund_id,seller_settlement_conflict_at_request,seller_settlement_reconciled_at,seller_settlement_reconciled_by,requested_at,reviewed_at,processed_at,orders(reference,customer_email)")
    .order("requested_at", { ascending: false }).limit(500);
  if (error) return NextResponse.json({ error: "Could not load refund requests." }, { status: 500 });
  return NextResponse.json({ refunds: data ?? [] });
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  try {
    const body = await request.json();
    const id = typeof body?.id === "string" ? body.id.trim() : "";
    const decision = body?.decision;
    const adminNote = typeof body?.adminNote === "string" ? body.adminNote.trim().slice(0, 2000) : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ||
        !["approve", "reject"].includes(decision)) {
      return NextResponse.json({ error: "Invalid refund decision." }, { status: 400 });
    }

    const { data: current, error: readError } = await auth.admin!.from("marketplace_refund_requests")
      .select("id,order_id,status,original_transaction_id,refund_reference,amount,currency,customer_note,reason,seller_settlement_conflict_at_request")
      .eq("id", id).maybeSingle();
    if (readError) return NextResponse.json({ error: "Could not read refund request." }, { status: 500 });
    if (!current) return NextResponse.json({ error: "Refund request not found." }, { status: 404 });
    if (current.status !== "requested") return NextResponse.json({ error: "This refund request has already been reviewed or processed." }, { status: 409 });

    if (decision === "reject") {
      const { data: saved, error } = await auth.admin!.from("marketplace_refund_requests")
        .update({ status: "rejected", admin_id: auth.userId, admin_note: adminNote || null, reviewed_at: new Date().toISOString(), updated_at: new Date().toISOString() })
        .eq("id", id).eq("status", "requested").select("id,status,admin_note,reviewed_at").maybeSingle();
      if (error) return NextResponse.json({ error: "Could not reject this refund request." }, { status: 500 });
      if (!saved) return NextResponse.json({ error: "The refund request changed. Refresh and try again." }, { status: 409 });
      return NextResponse.json({ ok: true, refund: saved });
    }

    const secret = process.env.PAYSTACK_SECRET_KEY;
    if (!secret) return NextResponse.json({ error: "Paystack is not configured on the server." }, { status: 503 });

    // Re-check seller settlements at approval time; a payout may have been created
    // after the customer submitted the request.
    const { data: items, error: itemsError } = await auth.admin!.from("order_items")
      .select("vendor_id,currency").eq("order_id", current.order_id);
    if (itemsError || !items?.length) return NextResponse.json({ error: "Could not verify the order's seller settlement." }, { status: 503 });
    const vendorIds = [...new Set(items.map(item => item.vendor_id).filter(Boolean))];
    const vendorCurrencies = new Set(items.filter(item => item.vendor_id && item.currency)
      .map(item => String(item.vendor_id) + ":" + String(item.currency).trim().toUpperCase()));
    let settlementConflict = false;
    if (vendorIds.length) {
      const { data: payouts, error: payoutError } = await auth.admin!.from("vendor_payout_requests")
        .select("vendor_id,currency,status").in("vendor_id", vendorIds).in("status", ["pending", "approved", "paid"]);
      if (payoutError) return NextResponse.json({ error: "Could not verify current seller payouts." }, { status: 503 });
      settlementConflict = (payouts ?? []).some(payout =>
        vendorCurrencies.has(String(payout.vendor_id) + ":" + String(payout.currency).trim().toUpperCase())
      );
    }
    if (settlementConflict && body?.confirmsSellerSettlementReconciled !== true) {
      return NextResponse.json({
        error: "A seller payout is pending, approved or already paid. Before sending this refund, confirm that the seller settlement has been recovered or otherwise reconciled outside NBJCreative Hub.",
        requiresSellerSettlementConfirmation: true
      }, { status: 409 });
    }

    // Claim the request before contacting Paystack. If the network times out,
    // the stable refund reference can be looked up instead of issuing a second refund.
    const now = new Date().toISOString();
    const claimUpdate: Record<string, unknown> = {
      status: "processing", admin_id: auth.userId, admin_note: adminNote || null,
      reviewed_at: now, updated_at: now
    };
    if (settlementConflict) {
      claimUpdate.seller_settlement_reconciled_at = now;
      claimUpdate.seller_settlement_reconciled_by = auth.userId;
    }
    const { data: claimed, error: claimError } = await auth.admin!.from("marketplace_refund_requests")
      .update(claimUpdate)
      .eq("id", id).eq("status", "requested").select("id").maybeSingle();
    if (claimError || !claimed) return NextResponse.json({ error: "This refund request could not be approved. Refresh and try again." }, { status: 409 });

    let response: Response;
    let result: any;
    try {
      response = await fetch("https://api.paystack.co/refund", {
        method: "POST",
        headers: { Authorization: "Bearer " + secret, "Content-Type": "application/json" },
        body: JSON.stringify({
          transaction: current.original_transaction_id,
          amount: Math.round(Number(current.amount) * 100),
          reference: current.refund_reference,
          customer_note: current.customer_note || current.reason,
          merchant_note: adminNote || "Administrator-approved refund"
        }),
        cache: "no-store"
      });
      result = await response.json();
    } catch {
      // Keep processing: Paystack may have received the request. Never blindly retry.
      return NextResponse.json({ error: "Paystack did not return a response. The request remains processing; check the Paystack refund reference before taking further action." }, { status: 202 });
    }

    if (!response.ok || !result?.status || !result?.data) {
      if (response.status === 409) {
        return NextResponse.json({ error: "Paystack reports this refund reference already exists. Reconcile it in Paystack before retrying; the request remains processing." }, { status: 202 });
      }
      await auth.admin!.rpc("finalize_marketplace_refund", { p_refund_request_id: id, p_paystack_status: "failed", p_paystack_refund_id: null });
      return NextResponse.json({ error: result?.message || "Paystack could not queue this refund." }, { status: 502 });
    }

    const paystackStatus = String(result.data.status || "pending").toLowerCase().replace(/-/g, "_");
    const { error: saveError } = await auth.admin!.rpc("finalize_marketplace_refund", {
      p_refund_request_id: id,
      p_paystack_status: ["pending", "processing", "needs_attention", "failed", "processed"].includes(paystackStatus) ? paystackStatus : "pending",
      p_paystack_refund_id: result.data.id == null ? null : String(result.data.id)
    });
    if (saveError) return NextResponse.json({ error: "Paystack accepted the refund, but its status could not be saved. The webhook will reconcile it." }, { status: 202 });
    return NextResponse.json({ ok: true, refund: { id, status: paystackStatus, reference: current.refund_reference } });
  } catch {
    return NextResponse.json({ error: "Invalid refund decision." }, { status: 400 });
  }
}
