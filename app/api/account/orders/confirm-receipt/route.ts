import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const session = await createClient();
    const { data: { user } } = await session.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Please sign in to confirm receipt." }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const orderItemId = typeof body?.orderItemId === "string" ? body.orderItemId : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderItemId)) {
      return NextResponse.json({ error: "A valid order item is required." }, { status: 400 });
    }

    const { data, error } = await session.rpc("confirm_physical_order_receipt", {
      p_order_item_id: orderItemId,
    });
    if (error) {
      const message = error.message || "Receipt confirmation could not be completed.";
      const status = /sign in/i.test(message) ? 401 : 400;
      return NextResponse.json({ error: message }, { status });
    }

    const result = Array.isArray(data) ? data[0] : data;
    if (!result?.received_at) {
      return NextResponse.json({ error: "Receipt confirmation returned no confirmation record." }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      receivedAt: result.received_at,
      alreadyConfirmed: Boolean(result.already_confirmed),
    });
  } catch {
    return NextResponse.json({ error: "Unable to confirm receipt right now." }, { status: 500 });
  }
}
