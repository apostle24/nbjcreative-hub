export function isAllowedAIOrigin(origin: string | null, configured: string | undefined, development: boolean) {
  if (!origin || origin === "null") return false;
  const allowed = (configured || (development ? "http://localhost:3000" : "https://nbjcreative-hub.onrender.com")).split(",").map(value => value.trim());
  return allowed.includes(origin);
}
