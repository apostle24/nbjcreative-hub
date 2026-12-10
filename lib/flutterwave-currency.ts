const CURRENCY_CODE = /^[A-Z]{3}$/;

export function getFlutterwaveEnabledCurrencies(
  configured: string | undefined = process.env.FLW_ENABLED_CURRENCIES
): readonly string[] {
  return [...new Set((configured || "")
    .split(",")
    .map(value => value.trim().toUpperCase())
    .filter(value => CURRENCY_CODE.test(value)))].sort();
}

/**
 * A currency is enabled only when both a server-side secret and an explicit
 * merchant-approved allowlist entry are present. Do not infer account access
 * from Flutterwave's global currency list alone.
 */
export function isFlutterwaveCurrencyEnabled(
  currency: string | null | undefined,
  configured: string | undefined = process.env.FLW_ENABLED_CURRENCIES,
  secretKey: string | undefined = process.env.FLW_SECRET_KEY,
  secretHash: string | undefined = process.env.FLW_SECRET_HASH
): boolean {
  const normalized = (currency || "").trim().toUpperCase();
  return Boolean(secretKey?.trim()) && Boolean(secretHash?.trim()) &&
    CURRENCY_CODE.test(normalized) &&
    getFlutterwaveEnabledCurrencies(configured).includes(normalized);
}
