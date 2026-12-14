export const WORK_MILESTONE_PAYMENT_RETRY_DELAY_MS = 120_000;

/**
 * A pending payment can be retried only after its most recent attempt has
 * stopped updating for the full preparation window. The route also uses this
 * timestamp in a conditional UPDATE, making the claim a database compare-and-set.
 */
export function isWorkMilestonePaymentRetryReady(
  updatedAt: string | null | undefined,
  nowMs = Date.now(),
  delayMs = WORK_MILESTONE_PAYMENT_RETRY_DELAY_MS
): boolean {
  if (!updatedAt || !Number.isFinite(nowMs) || !Number.isFinite(delayMs) || delayMs < 0) {
    return false;
  }

  const updatedAtMs = Date.parse(updatedAt);
  if (!Number.isFinite(updatedAtMs)) return false;

  return nowMs - updatedAtMs >= delayMs;
}
