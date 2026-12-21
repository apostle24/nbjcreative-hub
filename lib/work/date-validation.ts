export function isValidDateOnly(value: string): boolean {
  // PostgreSQL date values do not support year 0000; reject it here so the
  // API returns a validation response instead of reaching a database error.
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000-")) return false;
  const parsed = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
