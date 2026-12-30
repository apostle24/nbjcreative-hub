import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isAllowedAIOrigin } from "@/lib/intelligence-origin";

export const dynamic = "force-dynamic";

// Session-scoped customer orders only. No service role, user-supplied identity,
// order details in external AI prompts, or mutations.
export async function POST(request: Request) {
  const reply = (body: { answer?: string; error?: string }, status = 200) =>
    NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

  if (!isAllowedAIOrigin(request.headers.get("origin"), process.env.NBJ_AI_ALLOWED_ORIGINS, process.env.NODE_ENV === "development")) {
    return reply({ error: "Invalid request." }, 403);
  }
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return reply({ error: "Sign in to view your order summary." }, 401);

  const { data: orders, count, error } = await supabase.from("orders")
    .select("reference,payment_status,fulfillment_status", { count: "exact" })
    .eq("customer_id", user.id).order("created_at", { ascending: false }).limit(5);
  if (error) return reply({ error: "Could not load your order summary. Please try again." }, 503);

  const recent = orders ?? [];
  const lines = [
    "Your private Marketplace order summary:",
    "Total orders: " + (count ?? 0) + ".",
    ...(recent.length ? ["Five most recent orders (or fewer):", ...recent.map(order =>
      "- " + order.reference + " — payment: " + order.payment_status + "; fulfillment: " + order.fulfillment_status)] : ["No orders were found."]),
    "Open My Orders for full details, downloads and available delivery actions. This summary was read from your account and was not sent to the AI provider."
  ];
  return reply({ answer: lines.join("\n") });
}
