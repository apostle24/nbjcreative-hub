import { describe, expect, it } from "vitest";
import { platformKnowledge, productWritingInstructions } from "./nbj-intelligence-knowledge";

describe("NBJ Intelligence guidance", () => {
  it("includes the main workspace and vendor navigation routes", () => {
    for (const route of ["/dashboard", "/marketplace", "/vendor/products", "/vendor/payouts", "/work", "/academy", "/business", "/help"]) {
      expect(platformKnowledge).toContain(route);
    }
  });
  it("requires honest product drafts and vendor review", () => {
    expect(productWritingInstructions).toContain("Do not invent");
    expect(productWritingInstructions).toContain("vendor reviews");
  });
});
