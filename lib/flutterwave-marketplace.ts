import { createAdminClient } from "@/lib/supabase/admin";

type FulfillmentResult = { ok: true; orderReference: string; alreadyPaid: boolean } |
  { ok: false; status: number; error: string };

export async function verifyAndFulfillFlutterwaveMarketplacePayment(
  transactionId: string,
  txRef?: string,
  expectedCustomerId?: string
): Promise<FulfillmentResult> {
  const secret = process.env.FLW_SECRET_KEY?.trim();
  if (!secret) return { ok: false, status: 503, error: "Flutterwave verification is not configured." };
  if (!transactionId) return { ok: false, status: 400, error: "Flutterwave transaction ID is missing." };

  const response = await fetch("https://api.flutterwave.com/v3/transactions/" + encodeURIComponent(transactionId) + "/verify", {
    headers: { Authorization: "Bearer " + secret }, cache: "no-store"
  });
  const result = await response.json();
  const payment = result?.data;
  if (!response.ok || result?.status !== "success" || !payment) {
    return { ok: false, status: 502, error: result?.message || "Flutterwave could not verify this transaction." };
  }
  const verifiedTxRef = typeof payment.tx_ref === "string" ? payment.tx_ref : "";
  if (!verifiedTxRef || (txRef && verifiedTxRef !== txRef)) {
    return { ok: false, status: 409, error: "Flutterwave's verified transaction reference does not match this checkout." };
  }

  const admin = createAdminClient();
  const { data: attempt, error: attemptError } = await admin.from("marketplace_payment_attempts")
    .select("id,order_id,tx_ref,amount,currency,status,transaction_id")
    .eq("tx_ref", verifiedTxRef).maybeSingle();
  if (attemptError || !attempt) return { ok: false, status: 404, error: "This Flutterwave checkout reference was not found." };
  if (attempt.status === "pending" && ["failed", "cancelled"].includes(String(payment.status).toLowerCase())) {
    await admin.from("marketplace_payment_attempts")
      .update({ status: "failed", transaction_id: transactionId, updated_at: new Date().toISOString() })
      .eq("id", attempt.id).eq("status", "pending");
    return { ok: false, status: 409, error: "Flutterwave reports that this payment attempt did not complete. You can start a new checkout." };
  }
  if (attempt.status === "paid" && attempt.transaction_id === transactionId) {
    const { data: paidOrder } = await admin.from("orders").select("reference,customer_id")
      .eq("id", attempt.order_id).maybeSingle();
    if (!paidOrder || (expectedCustomerId && paidOrder.customer_id !== expectedCustomerId)) {
      return { ok: false, status: 404, error: "This payment does not match an order in your account." };
    }
    return { ok: true, orderReference: paidOrder.reference, alreadyPaid: true };
  }
  if (attempt.status !== "pending") return { ok: false, status: 409, error: "This payment attempt is no longer payable." };

  const { data: order, error: orderError } = await admin.from("orders")
    .select("id,reference,customer_id,amount,currency,payment_status,provider")
    .eq("id", attempt.order_id).maybeSingle();
  if (orderError || !order || order.provider !== "flutterwave" || order.reference === "") {
    return { ok: false, status: 404, error: "The Marketplace order for this payment could not be found." };
  }
  if (expectedCustomerId && order.customer_id !== expectedCustomerId) {
    return { ok: false, status: 404, error: "This payment does not match an order in your account." };
  }
  if (order.payment_status === "refunded" || order.payment_status === "failed") {
    return { ok: false, status: 409, error: "This order is no longer payable." };
  }

  const paidAmount = Number(payment.amount);
  const expectedAmount = Number(attempt.amount);
  const paidCurrency = String(payment.currency || "").trim().toUpperCase();
  if (String(payment.id) !== transactionId ||
      payment.status !== "successful" ||
      payment.tx_ref !== attempt.tx_ref ||
      !Number.isFinite(paidAmount) ||
      Math.round(paidAmount * 100) !== Math.round(expectedAmount * 100) ||
      paidCurrency !== String(attempt.currency).trim().toUpperCase() ||
      paidCurrency !== String(order.currency).trim().toUpperCase() ||
      Math.round(Number(order.amount) * 100) !== Math.round(expectedAmount * 100)) {
    return { ok: false, status: 409, error: "Flutterwave's verified transaction does not match this order's reference, amount, currency and successful status." };
  }

  const { data: fulfilled, error: fulfillError } = await admin.rpc("fulfill_marketplace_payment", {
    p_provider: "flutterwave",
    p_order_reference: order.reference,
    p_transaction_id: transactionId,
    p_event_id: transactionId,
    p_amount_subunits: Math.round(paidAmount * 100),
    p_currency: paidCurrency,
    p_safe_metadata: {
      tx_ref: attempt.tx_ref,
      payment_type: "marketplace_order",
      payment_method: typeof payment.payment_type === "string" ? payment.payment_type : null
    }
  });
  if (fulfillError || !fulfilled?.[0]) {
    return { ok: false, status: 500, error: "Payment was verified, but the order could not be fulfilled. Contact support and do not pay again." };
  }

  const { error: attemptUpdateError } = await admin.from("marketplace_payment_attempts")
    .update({ status: "paid", transaction_id: transactionId, updated_at: new Date().toISOString() })
    .eq("id", attempt.id).eq("status", "pending");
  if (attemptUpdateError) {
    return { ok: false, status: 503, error: "Payment was confirmed, but its checkout record could not be finalized. Contact support and do not pay again." };
  }
  return {
    ok: true,
    orderReference: order.reference,
    alreadyPaid: Boolean(fulfilled[0].already_paid)
  };
}
