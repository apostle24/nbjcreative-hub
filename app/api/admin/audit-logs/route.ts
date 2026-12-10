import { NextResponse } from "next/server";
import { requirePlatformAdmin } from "@/lib/auth/platform-admin";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requirePlatformAdmin();
  if ("response" in auth) return auth.response;
  const { searchParams } = new URL(request.url);
  const entityType = searchParams.get("entityType");
  const action = searchParams.get("action");
  let query = auth.admin.from("platform_audit_logs")
    .select("id,actor_id,action,entity_type,entity_id,before_data,after_data,metadata,created_at")
    .order("created_at", { ascending: false }).limit(200);
  if (entityType) query = query.eq("entity_type",entityType);
  if (action) query = query.ilike("action","%"+action+"%");
  const { data, error } = await query;
  if (error) return NextResponse.json({ error: "Could not load platform audit events." }, { status: 500 });
  const events = data ?? [];
  const actorIds = [...new Set(events.map(item=>item.actor_id).filter((id):id is string=>Boolean(id)))];
  const { data: actors, error: actorError } = actorIds.length
    ? await auth.admin.from("profiles").select("id,full_name,email").in("id",actorIds)
    : { data: [], error: null };
  if (actorError) return NextResponse.json({ error: "Could not load audit actor identities." }, { status: 500 });
  const actorMap = new Map((actors??[]).map(actor=>[actor.id,actor]));
  return NextResponse.json({ events: events.map(item=>({...item,actor:item.actor_id?actorMap.get(item.actor_id)??null:null})) });
}
