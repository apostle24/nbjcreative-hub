import { describe, expect, it } from "vitest";
import {
  getPaystackSupportedCurrencies,
  isPaystackCurrencySupported
} from "../lib/paystack-currency";

describe("Paystack merchant currency availability", () => {
  it("defaults to Ghana and permits GHS only", () => {
    expect(getPaystackSupportedCurrencies()).toEqual(["GHS"]);
    expect(isPaystackCurrencySupported("ghs")).toBe(true);
    expect(isPaystackCurrencySupported("USD")).toBe(false);
    expect(isPaystackCurrencySupported("GBP")).toBe(false);
    expect(isPaystackCurrencySupported("EUR")).toBe(false);
  });

  it("uses the documented currencies for other supported merchant markets", () => {
    expect(getPaystackSupportedCurrencies("NG")).toEqual(["NGN", "USD"]);
    expect(getPaystackSupportedCurrencies("KE")).toEqual(["KES", "USD"]);
    expect(getPaystackSupportedCurrencies("ZA")).toEqual(["ZAR"]);
    expect(getPaystackSupportedCurrencies("CI")).toEqual(["XOF"]);
  });

  it("rejects unknown markets and empty currency values", () => {
    expect(getPaystackSupportedCurrencies("US")).toEqual([]);
    expect(isPaystackCurrencySupported("", "GH")).toBe(false);
    expect(isPaystackCurrencySupported(null, "GH")).toBe(false);
  });
});
