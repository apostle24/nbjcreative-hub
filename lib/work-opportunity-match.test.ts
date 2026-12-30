import { describe, it, expect } from "vitest";
import { opportunityMatch } from "./work-opportunity-match";

const job = { title: "Web Developer", description: "Build React websites", location: "Accra", country: "Ghana", employer: { company_name: "Studio" } };
describe("opportunity matching", () => {
  it("ranks title terms above description terms", () => {
    expect(opportunityMatch(job,"developer").score).toBe(3);
    expect(opportunityMatch(job,"react").score).toBe(2);
  });
  it("matches independent terms without requiring an exact phrase", () => {
    expect(opportunityMatch(job,"react accra").matched).toEqual(["react","accra"]);
  });
  it("does not match partial words", () => {
    expect(opportunityMatch(job,"develop").score).toBe(0);
  });
  it("handles empty and unmatched queries", () => {
    expect(opportunityMatch(job,"").total).toBe(0);
    expect(opportunityMatch(job,"designer").score).toBe(0);
  });
});
