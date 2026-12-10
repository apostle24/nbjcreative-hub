import { NextResponse } from "next/server";
import { isValidFlutterwaveWebhookSignature } from "@/lib/flutterwave-webhook-signature";
import { verifyAndFulfillFlutterwaveMarketplacePayment } from "@/lib/flutterwave-marketplace";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const secretHash = process.env.FLW_SECRET_HASH;
  const signature = request.headers.get("flutterwave-signature");
  const rawBody = Buffer.from(await request.arrayBuffer());
  if (!isValidFlutterwaveWebhookSignature(rawBody, signature, secretHash)) {
    return NextResponse.json({ error: "Invalid Flutterwave webhook signature." }, { status: 401 });
  }

  let event: any;
  try { event = JSON.parse(rawBody.toString("utf8")); }
  catch { return NextResponse.json({ error: "Invalid webhook payload." }, { status: 400 }); }

  if (event?.type !== "charge.completed" || !event?.data?.id) {
    return NextResponse.json({ received: true, ignored: true });
  }
  const eventStatus = String(event?.data?.status || "").toLowerCase();
  if (!["successful", "succeeded", "failed", "cancelled"].includes(eventStatus)) {
    return NextResponse.json({ received: true, ignored: true });
  }

  const result = await verifyAndFulfillFlutterwaveMarketplacePayment(String(event.data.id));
  if (!result.ok) {
    if (result.status === 409 && result.error.includes("did not complete")) {
      return NextResponse.json({ received: true, processed: true, paymentStatus: "failed" });
    }
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ received: true, processed: true, orderReference: result.orderReference });
}
