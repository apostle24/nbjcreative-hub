import { createHmac, timingSafeEqual } from "node:crypto";

export function isValidFlutterwaveWebhookSignature(
  rawBody: Buffer,
  signature: string | null | undefined,
  secretHash: string | null | undefined
): boolean {
  if (!signature || !secretHash) return false;
  const expected = createHmac("sha256", secretHash).update(rawBody).digest("base64");
  const receivedBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  return receivedBuffer.length === expectedBuffer.length &&
    timingSafeEqual(receivedBuffer, expectedBuffer);
}
