import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isAllowedAIOrigin } from "@/lib/intelligence-origin";

export const dynamic = "force-dynamic";

// Read-only, session-bound business summary. Never retrieve enquiry messages,
// sender details, financial data or private connection messages.
export async function POST(request: Request) {
  const reply = (body: { answer?: string; error?: string }, status = 200) =>
    NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
  if (!isAllowedAIOrigin(request.headers.get("origin"), process.env.NBJ_AI_ALLOWED_ORIGINS, process.env.NODE_ENV === "development")) return reply({ error: "Invalid request." }, 403);
  const db = await createClient();
  const { data: { user }, error: authError } = await db.auth.getUser();
  if (authError || !user) return reply({ error: "Sign in to view your business summary." }, 401);
  const memberships = await db.from("business_workspace_members").select("workspace_id").eq("user_id", user.id).in("role", ["owner", "admin", "manager"]);
  if (memberships.error) return reply({ error: "Could not load your managed businesses." }, 503);
  const ids = (memberships.data ?? []).map(m => m.workspace_id);
  if (!ids.length) return reply({ answer: "No managed Business Centre workspace was found for your account." });
  const [enquiries, opportunities, connections] = await Promise.all([
    db.from("business_enquiries").select("status", { count: "exact" }).in("workspace_id", ids).order("created_at", { ascending: false }).limit(5),
    db.from("business_opportunities").select("title,status", { count: "exact" }).in("workspace_id", ids).order("created_at", { ascending: false }).limit(5),
    db.from("business_connections").select("status", { count: "exact", head: true }).or("requester_workspace_id.in.(" + ids.join(",") + "),target_workspace_id.in.(" + ids.join(",") + ")")
  ]);
  if (enquiries.error || opportunities.error || connections.error) return reply({ error: "Could not load your business summary. Please try again." }, 503);
  return reply({ answer: [
    "Your private NBJ Business summary (across managed workspaces):",
    "Managed businesses: " + ids.length + ".",
    "Total enquiries: " + (enquiries.count ?? 0) + ".",
    "Recent enquiry statuses: " + ((enquiries.data ?? []).map(e => e.status).join(", ") || "none") + ".",
    "Total opportunities: " + (opportunities.count ?? 0) + ".",
    ...(opportunities.data ?? []).map(o => o.title + " — " + o.status),
    "Total business connections: " + (connections.count ?? 0) + ".",
    "This summary was read directly from your account and was not sent to the AI provider."
  ].join("\n") });
}
