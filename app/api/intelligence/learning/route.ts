import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isAllowedAIOrigin } from "@/lib/intelligence-origin";

export const dynamic = "force-dynamic";

// Explicit account lookup: no user ID is accepted from the browser and no
// private records are sent to the AI provider. RLS remains in force.
export async function POST(request: Request) {
  if (!isAllowedAIOrigin(request.headers.get("origin"), process.env.NBJ_AI_ALLOWED_ORIGINS, process.env.NODE_ENV === "development")) {
    return NextResponse.json({ error: "Invalid request." }, { status: 403 });
  }
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Sign in to view your learning summary." }, { status: 401 });

  const { data: enrollments, count, error } = await supabase.from("academy_enrollments")
    .select("id,status,course:academy_courses(title)", { count: "exact" })
    .eq("student_id", user.id).order("enrolled_at", { ascending: false }).limit(5);
  if (error) return NextResponse.json({ error: "Could not load your learning summary. Please try again." }, { status: 503 });

  const rows = enrollments ?? [];
  const ids = rows.map(row => row.id);
  let progressCount = 0;
  if (ids.length) {
    const { count: completed, error: progressError } = await supabase.from("academy_lesson_progress")
      .select("id", { count: "exact", head: true }).in("enrollment_id", ids);
    if (progressError) return NextResponse.json({ error: "Could not load your learning progress. Please try again." }, { status: 503 });
    progressCount = completed ?? 0;
  }
  const recent = rows.map(row => {
    const course = Array.isArray(row.course) ? row.course[0] : row.course;
    return { title: course?.title ?? "Course title unavailable", status: row.status };
  });
  const lines = [
    "Your private Academy summary:",
    "Total course enrollments: " + (count ?? 0) + ".",
    "Completed lesson records across your five most recent enrollments: " + progressCount + ".",
    ...(recent.length ? ["Recent enrollments:", ...recent.map(row => "- " + row.title + " — " + row.status)] : ["No course enrollments were found."]),
    "Open My Learning for full course details. This summary was read from your account and was not sent to the AI provider."
  ];
  return NextResponse.json({ answer: lines.join("\n") }, { headers: { "Cache-Control": "no-store" } });
}
