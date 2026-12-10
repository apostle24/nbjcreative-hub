import { describe, expect, it } from "vitest";
import {
  isWorkMilestonePaymentRetryReady,
  WORK_MILESTONE_PAYMENT_RETRY_DELAY_MS
} from "../lib/work-milestone-payment-retry";

describe("Work milestone payment retry window", () => {
  const now = Date.parse("2026-12-10T12:00:00.000Z");

  it("waits until the current attempt has been inactive for two minutes", () => {
    expect(isWorkMilestonePaymentRetryReady(
      new Date(now - WORK_MILESTONE_PAYMENT_RETRY_DELAY_MS + 1).toISOString(), now
    )).toBe(false);
    expect(isWorkMilestonePaymentRetryReady(
      new Date(now - WORK_MILESTONE_PAYMENT_RETRY_DELAY_MS).toISOString(), now
    )).toBe(true);
    expect(isWorkMilestonePaymentRetryReady(
      new Date(now - WORK_MILESTONE_PAYMENT_RETRY_DELAY_MS - 1).toISOString(), now
    )).toBe(true);
  });

  it("rejects missing or invalid timestamps", () => {
    expect(isWorkMilestonePaymentRetryReady(null, now)).toBe(false);
    expect(isWorkMilestonePaymentRetryReady(undefined, now)).toBe(false);
    expect(isWorkMilestonePaymentRetryReady("not-a-date", now)).toBe(false);
  });
});
