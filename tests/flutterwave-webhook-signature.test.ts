import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { isValidFlutterwaveWebhookSignature } from "../lib/flutterwave-webhook-signature";

describe("Flutterwave webhook signature verification", () => {
  const body = Buffer.from(JSON.stringify({ type: "charge.completed", data: { id: "123" } }));
  const secret = "test-webhook-secret";
  const signature = createHmac("sha256", secret).update(body).digest("base64");

  it("accepts a valid HMAC-SHA256 base64 signature", () => {
    expect(isValidFlutterwaveWebhookSignature(body, signature, secret)).toBe(true);
  });

  it("rejects missing, invalid and tampered signatures", () => {
    expect(isValidFlutterwaveWebhookSignature(body, null, secret)).toBe(false);
    expect(isValidFlutterwaveWebhookSignature(body, signature, "")).toBe(false);
    expect(isValidFlutterwaveWebhookSignature(body, "invalid", secret)).toBe(false);
    expect(isValidFlutterwaveWebhookSignature(Buffer.from("tampered"), signature, secret)).toBe(false);
  });
});
