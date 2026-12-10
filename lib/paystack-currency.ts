const PAYSTACK_CURRENCIES_BY_COUNTRY: Record<string, readonly string[]> = {
  GH: ["GHS"],
  NG: ["NGN", "USD"],
  KE: ["KES", "USD"],
  ZA: ["ZAR"],
  CI: ["XOF"]
};

export function getPaystackSupportedCurrencies(country?: string | null): readonly string[] {
  const normalizedCountry = (country || "GH").trim().toUpperCase();
  return PAYSTACK_CURRENCIES_BY_COUNTRY[normalizedCountry] || [];
}

export function isPaystackCurrencySupported(
  currency: string | null | undefined,
  country?: string | null
): boolean {
  const normalizedCurrency = (currency || "").trim().toUpperCase();
  return normalizedCurrency.length > 0 &&
    getPaystackSupportedCurrencies(country).includes(normalizedCurrency);
}

export function getPaystackMerchantCountry(): string {
  return (process.env.PAYSTACK_MERCHANT_COUNTRY || "GH").trim().toUpperCase();
}
