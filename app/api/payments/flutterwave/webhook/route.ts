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

  if (event?.type !== "charge.completed" || !event?.data?.id || !["successful", "succeeded"].includes(String(event?.data?.status || "").toLowerCase())) {
    return NextResponse.json({ received: true, ignored: true });
  }

  const result = await verifyAndFulfillFlutterwaveMarketplacePayment(String(event.data.id));
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ received: true, processed: true, orderReference: result.orderReference });
}
