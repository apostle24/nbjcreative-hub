import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const session = await createClient();
    const { data: { user } } = await session.auth.getUser();
    if (!user) return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
    const body = await request.json();
    const txRef = typeof body?.txRef === "string" ? body.txRef.trim() : "";
    if (!txRef) return NextResponse.json({ error: "Checkout reference is required." }, { status: 400 });

    const admin = createAdminClient();
    const { data: attempt, error } = await admin.from("marketplace_payment_attempts")
      .select("id,order_id,status").eq("tx_ref", txRef).maybeSingle();
    if (error || !attempt) return NextResponse.json({ error: "Checkout attempt was not found." }, { status: 404 });
    const { data: order } = await admin.from("orders").select("customer_id,payment_status")
      .eq("id", attempt.order_id).maybeSingle();
    if (!order || order.customer_id !== user.id) return NextResponse.json({ error: "This checkout does not belong to your account." }, { status: 404 });
    if (order.payment_status === "paid" || attempt.status === "paid") {
      return NextResponse.json({ error: "This order is already paid." }, { status: 409 });
    }
    if (attempt.status === "pending") {
      const { error: updateError } = await admin.from("marketplace_payment_attempts")
        .update({ status: "failed", updated_at: new Date().toISOString() })
        .eq("id", attempt.id).eq("status", "pending");
      if (updateError) return NextResponse.json({ error: "Could not close the cancelled checkout attempt." }, { status: 503 });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Could not close this checkout attempt." }, { status: 500 });
  }
}
