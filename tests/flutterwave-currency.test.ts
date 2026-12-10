import { describe, expect, it } from "vitest";
import {
  getFlutterwaveEnabledCurrencies,
  isFlutterwaveCurrencyEnabled
} from "../lib/flutterwave-currency";

describe("Flutterwave merchant currency allowlist", () => {
  it("parses, normalizes, sorts and de-duplicates explicitly enabled currencies", () => {
    expect(getFlutterwaveEnabledCurrencies("usd, GBP,eur,USD,invalid, GHS ")).toEqual([
      "EUR", "GBP", "GHS", "USD"
    ]);
  });

  it("requires both a server secret and an explicit currency allowlist entry", () => {
    expect(isFlutterwaveCurrencyEnabled("USD", "USD,GBP", "test-secret", "test-webhook-hash")).toBe(true);
    expect(isFlutterwaveCurrencyEnabled("gbp", "USD,GBP", "test-secret", "test-webhook-hash")).toBe(true);
    expect(isFlutterwaveCurrencyEnabled("EUR", "USD,GBP", "test-secret", "test-webhook-hash")).toBe(false);
    expect(isFlutterwaveCurrencyEnabled("USD", "USD,GBP", "", "test-webhook-hash")).toBe(false);
    expect(isFlutterwaveCurrencyEnabled("USD", "USD,GBP", "test-secret", "")).toBe(false);
    expect(isFlutterwaveCurrencyEnabled("USD", "USD,GBP", undefined, "test-webhook-hash")).toBe(false);
  });

  it("rejects malformed currency codes and empty configuration", () => {
    expect(getFlutterwaveEnabledCurrencies("US, USDD, $USD")).toEqual([]);
    expect(isFlutterwaveCurrencyEnabled("", "USD", "test-secret")).toBe(false);
    expect(isFlutterwaveCurrencyEnabled(null, "USD", "test-secret")).toBe(false);
  });
});
