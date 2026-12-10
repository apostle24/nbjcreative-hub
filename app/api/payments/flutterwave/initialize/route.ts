import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isFlutterwaveCurrencyEnabled } from "@/lib/flutterwave-currency";

export const dynamic = "force-dynamic";

function siteOrigin(request: Request) {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  return configured || "https://nbjcreative-hub.onrender.com";
}

export async function POST(request: Request) {
  try {
    const session = await createClient();
    const { data: { user } } = await session.auth.getUser();
    if (!user) return NextResponse.json({ error: "Please sign in to pay for this order." }, { status: 401 });

    const body = await request.json();
    const orderReference = typeof body?.orderReference === "string" ? body.orderReference.trim() : "";
    if (!orderReference) return NextResponse.json({ error: "Order reference is required." }, { status: 400 });

    const secret = process.env.FLW_SECRET_KEY?.trim();
    if (!secret) return NextResponse.json({ error: "Flutterwave checkout is not enabled yet." }, { status: 503 });

    const admin = createAdminClient();
    const { data: order, error } = await admin.from("orders")
      .select("id,reference,customer_id,customer_email,amount,currency,payment_status,provider")
      .eq("reference", orderReference).eq("customer_id", user.id).maybeSingle();
    if (error || !order) return NextResponse.json({ error: "We could not find this order in your account." }, { status: 404 });
    if (order.provider !== "flutterwave") return NextResponse.json({ error: "This order is not assigned to Flutterwave." }, { status: 409 });
    if (order.payment_status !== "pending") return NextResponse.json({ error: "This order is no longer available for payment." }, { status: 409 });

    const currency = String(order.currency || "").trim().toUpperCase();
    if (!isFlutterwaveCurrencyEnabled(currency, process.env.FLW_ENABLED_CURRENCIES, secret)) {
      return NextResponse.json({ error: currency + " payments are not enabled for this Flutterwave merchant account." }, { status: 422 });
    }
    const amount = Number(order.amount);
    if (!Number.isFinite(amount) || amount <= 0 || Math.round(amount * 100) !== amount * 100) {
      return NextResponse.json({ error: "This order has an invalid payment amount." }, { status: 400 });
    }

    const { data: orderItems, error: itemsError } = await admin.from("order_items")
      .select("product_id,product_type").eq("order_id", order.id);
    if (itemsError || !orderItems) return NextResponse.json({ error: "We could not validate the items in this order." }, { status: 500 });
    const physicalItems = orderItems.filter(item => item.product_type === "physical");
    if (physicalItems.length > 0) {
      const { data: reservations, error: reservationError } = await admin
        .from("marketplace_stock_reservations").select("product_id,status,expires_at").eq("order_id", order.id);
      if (reservationError || !reservations) return NextResponse.json({ error: "Stock reservation verification is temporarily unavailable." }, { status: 503 });
      const active = reservations.filter(item => item.status === "reserved" && new Date(item.expires_at).getTime() > Date.now());
      const products = new Set(active.map(item => item.product_id));
      if (active.length !== physicalItems.length || physicalItems.some(item => !item.product_id || !products.has(item.product_id))) {
        return NextResponse.json({ error: "The stock reservation for this order has expired. Return to your cart and create a new order." }, { status: 409 });
      }
      const { error: extendError } = await admin.from("marketplace_stock_reservations")
        .update({ expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString() })
        .eq("order_id", order.id).eq("status", "reserved");
      if (extendError) return NextResponse.json({ error: "We could not extend the stock reservation. Please try again." }, { status: 500 });
    }

    const { data: existing, error: existingError } = await admin.from("marketplace_payment_attempts")
      .select("tx_ref,checkout_url,status").eq("order_id", order.id).eq("provider", "flutterwave")
      .eq("status", "pending").maybeSingle();
    if (existingError) return NextResponse.json({ error: "Could not check an existing checkout attempt." }, { status: 503 });
    if (existing?.checkout_url) {
      return NextResponse.json({ authorizationUrl: existing.checkout_url, reference: existing.tx_ref, reused: true });
    }
    if (existing) return NextResponse.json({ error: "Your payment session is being prepared. Please wait a moment and try again." }, { status: 409 });

    const txRef = "NBJ-FLW-" + crypto.randomUUID().replace(/-/g, "").toUpperCase();
    const { error: insertError } = await admin.from("marketplace_payment_attempts").insert({
      order_id: order.id, provider: "flutterwave", tx_ref: txRef, amount, currency, status: "pending"
    });
    if (insertError) {
      const { data: concurrent } = await admin.from("marketplace_payment_attempts")
        .select("tx_ref,checkout_url,status").eq("order_id", order.id).eq("provider", "flutterwave")
        .eq("status", "pending").maybeSingle();
      if (concurrent?.checkout_url) return NextResponse.json({ authorizationUrl: concurrent.checkout_url, reference: concurrent.tx_ref, reused: true });
      return NextResponse.json({ error: "A payment session is already being prepared. Please try again shortly." }, { status: 409 });
    }

    let response: Response;
    try {
      response = await fetch("https://api.flutterwave.com/v3/payments", {
      method: "POST",
      headers: { Authorization: "Bearer " + secret, "Content-Type": "application/json" },
      body: JSON.stringify({
        tx_ref: txRef,
        amount,
        currency,
        redirect_url: siteOrigin(request) + "/payment/callback",
        customer: { email: order.customer_email },
        customizations: {
          title: "NBJCreative Hub",
          description: "Marketplace order " + order.reference
        },
        meta: { order_reference: order.reference, order_id: order.id, customer_id: user.id }
      }),
      cache: "no-store"
      });
    } catch {
      await admin.from("marketplace_payment_attempts").update({ status: "failed", updated_at: new Date().toISOString() }).eq("tx_ref", txRef);
      return NextResponse.json({ error: "Flutterwave could not be reached. Please try again." }, { status: 502 });
    }
    let result: any;
    try { result = await response.json(); }
    catch {
      await admin.from("marketplace_payment_attempts").update({ status: "failed", updated_at: new Date().toISOString() }).eq("tx_ref", txRef);
      return NextResponse.json({ error: "Flutterwave returned an unreadable checkout response. Please try again." }, { status: 502 });
    }
    const checkoutUrl = result?.data?.link;
    if (!response.ok || result?.status !== "success" || typeof checkoutUrl !== "string" || !checkoutUrl.startsWith("https://")) {
      await admin.from("marketplace_payment_attempts").update({ status: "failed", updated_at: new Date().toISOString() }).eq("tx_ref", txRef);
      return NextResponse.json({ error: result?.message || "Flutterwave could not initialize this payment." }, { status: 502 });
    }

    const { error: saveError } = await admin.from("marketplace_payment_attempts")
      .update({ checkout_url: checkoutUrl, updated_at: new Date().toISOString() }).eq("tx_ref", txRef);
    if (saveError) {
      await admin.from("marketplace_payment_attempts").update({ status: "failed", updated_at: new Date().toISOString() }).eq("tx_ref", txRef);
      return NextResponse.json({ error: "Checkout was created but could not be saved. Contact support before paying again." }, { status: 503 });
    }
    return NextResponse.json({ authorizationUrl: checkoutUrl, reference: txRef });
  } catch {
    return NextResponse.json({ error: "Unable to start Flutterwave checkout. Please try again." }, { status: 500 });
  }
}
