import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isAllowedAIOrigin } from "@/lib/intelligence-origin";

export const dynamic = "force-dynamic";

// Candidate-only status summary. Do not fetch CVs, cover letters, messages,
// employer notes or interview details; never send private data to an AI provider.
export async function POST(request: Request) {
  const reply = (body: { answer?: string; error?: string }, status = 200) =>
    NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
  if (!isAllowedAIOrigin(request.headers.get("origin"), process.env.NBJ_AI_ALLOWED_ORIGINS, process.env.NODE_ENV === "development")) {
    return reply({ error: "Invalid request." }, 403);
  }
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return reply({ error: "Sign in to view your application summary." }, 401);

  const { data, count, error } = await supabase.from("work_job_applications")
    .select("status,job:work_job_posts(title)", { count: "exact" })
    .eq("applicant_id", user.id).order("created_at", { ascending: false }).limit(5);
  if (error) return reply({ error: "Could not load your application summary. Please try again." }, 503);
  const recent = (data ?? []).map(row => {
    const job = Array.isArray(row.job) ? row.job[0] : row.job;
    return "- " + (job?.title ?? "Opportunity title unavailable") + " — " + row.status;
  });
  return reply({ answer: [
    "Your private NBJ Work application summary:",
    "Total applications: " + (count ?? 0) + ".",
    ...(recent.length ? ["Five most recent applications (or fewer):", ...recent] : ["No applications were found."]),
    "Open My Applications for full details and any available next steps. This summary was read from your account and was not sent to the AI provider."
  ].join("\n") });
}
