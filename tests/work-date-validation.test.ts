import { describe, expect, it } from "vitest";
import { isValidDateOnly } from "../lib/work/date-validation";

describe("isValidDateOnly", () => {
  it("accepts valid calendar dates, including leap days", () => {
    expect(isValidDateOnly("2024-02-29")).toBe(true);
    expect(isValidDateOnly("2026-12-21")).toBe(true);
  });

  it("rejects impossible dates and invalid formats", () => {
    expect(isValidDateOnly("2025-02-29")).toBe(false);
    expect(isValidDateOnly("2026-02-31")).toBe(false);
    expect(isValidDateOnly("2026-2-01")).toBe(false);
    expect(isValidDateOnly("0000-01-01")).toBe(false);
    expect(isValidDateOnly("not-a-date")).toBe(false);
  });
});
