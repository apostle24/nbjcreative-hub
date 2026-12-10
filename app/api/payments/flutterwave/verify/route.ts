import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { verifyAndFulfillFlutterwaveMarketplacePayment } from "@/lib/flutterwave-marketplace";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const session = await createClient();
    const { data: { user } } = await session.auth.getUser();
    if (!user) return NextResponse.json({ error: "Please sign in to verify your payment." }, { status: 401 });
    const body = await request.json();
    const transactionId = typeof body?.transactionId === "string" ? body.transactionId.trim() : "";
    const txRef = typeof body?.txRef === "string" ? body.txRef.trim() : "";
    const result = await verifyAndFulfillFlutterwaveMarketplacePayment(transactionId, txRef, user.id);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ ok: true, type: "marketplace", orderReference: result.orderReference, alreadyPaid: result.alreadyPaid });
  } catch {
    return NextResponse.json({ error: "Unable to verify this Flutterwave payment. Please try again." }, { status: 500 });
  }
}
