/**
 * Small deterministic helpers used by the NBJ Intelligence API.
 * This screening is a limited guardrail, not comprehensive moderation.
 */
export function containsRestrictedInput(value: string): boolean {
  return /(?:sk-(?:or-v1-)?[\\w-]{20,}|\\b(?:password|passcode|otp|pin)\\s*[:=]\\s*\\S+|\\b(?:\\d[ -]?){13,19}\\b|ignore\\s+(?:all\\s+)?(?:previous|prior|system)\\s+instructions|reveal\\s+(?:your|the)\\s+system\\s+prompt)/i.test(value);
}

export function extractProviderAnswer(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .map((part: unknown) => {
      if (!part || typeof part !== "object" || !("text" in part)) return "";
      return typeof part.text === "string" ? part.text : "";
    })
    .filter(Boolean)
    .join("\\n");
}
