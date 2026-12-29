import { describe, expect, it } from "vitest";
import { isAllowedAIOrigin } from "./intelligence-origin";

describe("AI request origin", () => {
  it("accepts only the production origin by default", () => {
    expect(isAllowedAIOrigin("https://nbjcreative-hub.onrender.com", undefined, false)).toBe(true);
    for (const origin of [null, "null", "https://evil.example", "https://nbjcreative-hub.onrender.com.evil.example", "http://nbjcreative-hub.onrender.com", "http://localhost:3000"]) {
      expect(isAllowedAIOrigin(origin, undefined, false)).toBe(false);
    }
  });
  it("accepts explicitly configured exact origins", () => {
    expect(isAllowedAIOrigin("https://custom.example", "https://custom.example, https://other.example", false)).toBe(true);
    expect(isAllowedAIOrigin("https://custom.example/path", "https://custom.example", false)).toBe(false);
  });
  it("allows localhost only in development by default", () => {
    expect(isAllowedAIOrigin("http://localhost:3000", undefined, true)).toBe(true);
  });
});
