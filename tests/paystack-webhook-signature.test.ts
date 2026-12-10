import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { isValidPaystackWebhookSignature } from "../lib/paystack-webhook-signature";

const body = Buffer.from('{"event":"charge.success","data":{"amount":2200}}');
const apiSecret = "sk_test_example_secret";
const webhookSecret = "whsec_example_webhook_secret";
const timestamp = 1_800_000_000;

function legacySignature() {
  return createHmac("sha512", apiSecret).update(body).digest("hex");
}

function modernSignature() {
  const signature = createHmac("sha512", webhookSecret)
    .update(String(timestamp) + ".")
    .update(body)
    .digest("hex");
  return `t=${timestamp},v1=whk_test_key:${signature}`;
}

describe("Paystack webhook signature verification", () => {
  it("accepts the legacy X-Paystack-Signature", () => {
    expect(isValidPaystackWebhookSignature(
      body, "", legacySignature(), undefined, apiSecret, timestamp
    )).toBe(true);
  });

  it("accepts the modern Paystack-Signature when the signing secret is configured", () => {
    expect(isValidPaystackWebhookSignature(
      body, modernSignature(), legacySignature(), webhookSecret, apiSecret, timestamp
    )).toBe(true);
  });

  it("falls back to a valid legacy signature when the modern header exists but its secret is not configured", () => {
    expect(isValidPaystackWebhookSignature(
      body, modernSignature(), legacySignature(), undefined, apiSecret, timestamp
    )).toBe(true);
  });

  it("rejects invalid signatures", () => {
    expect(isValidPaystackWebhookSignature(
      body, "t=1800000000,v1=whk_test_key:invalid", "invalid", webhookSecret, apiSecret, timestamp
    )).toBe(false);
  });

  it("rejects modern signatures outside the five-minute timestamp window", () => {
    expect(isValidPaystackWebhookSignature(
      body, modernSignature(), "", webhookSecret, apiSecret, timestamp + 301
    )).toBe(false);
  });
});
