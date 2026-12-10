import { createHmac, timingSafeEqual } from "node:crypto";

function safeHexEqual(expected: Buffer, suppliedHex: string): boolean {
  if (!/^[0-9a-f]{128}$/i.test(suppliedHex)) return false;
  const supplied = Buffer.from(suppliedHex, "hex");
  return supplied.length === expected.length && timingSafeEqual(expected, supplied);
}

function validLegacySignature(rawBody: Buffer, signature: string, secret: string): boolean {
  return safeHexEqual(createHmac("sha512", secret).update(rawBody).digest(), signature);
}

function validSigningSecretSignature(
  rawBody: Buffer,
  header: string,
  secret: string,
  nowSeconds: number
): boolean {
  const parts = header.split(",");
  let timestamp: number | null = null;
  const signatures: string[] = [];

  for (const part of parts) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    const key = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();

    if (key === "t") {
      if (timestamp !== null || !/^\\d+$/.test(value)) return false;
      timestamp = Number(value);
    } else if (key === "v1") {
      const colon = value.indexOf(":");
      if (colon >= 0) signatures.push(value.slice(colon + 1));
    }
  }

  if (
    timestamp === null ||
    signatures.length === 0 ||
    !Number.isSafeInteger(timestamp) ||
    Math.abs(nowSeconds - timestamp) > 300
  ) return false;

  const expected = createHmac("sha512", secret)
    .update(String(timestamp) + ".")
    .update(rawBody)
    .digest();

  return signatures.some(signature => safeHexEqual(expected, signature));
}

/**
 * Paystack sends X-Paystack-Signature while the API secret key remains active.
 * Once a webhook signing secret is enabled, it also sends Paystack-Signature.
 * Validate either configured signature so the newer header cannot cause a
 * valid legacy event to be rejected during the migration window.
 */
export function isValidPaystackWebhookSignature(
  rawBody: Buffer,
  modernHeader: string,
  legacyHeader: string,
  webhookSigningSecret: string | undefined,
  apiSecretKey: string,
  nowSeconds = Math.floor(Date.now() / 1000)
): boolean {
  const modernValid = Boolean(
    modernHeader &&
    webhookSigningSecret &&
    validSigningSecretSignature(rawBody, modernHeader, webhookSigningSecret, nowSeconds)
  );
  const legacyValid = Boolean(
    legacyHeader &&
    validLegacySignature(rawBody, legacyHeader, apiSecretKey)
  );

  return modernValid || legacyValid;
}
