import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Lightweight process health endpoint for Render. This confirms the web process
// can serve requests; it intentionally does not expose database or provider state.
export async function GET() {
  return NextResponse.json(
    { status: "ok", service: "nbjcreative-hub", timestamp: new Date().toISOString() },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}
