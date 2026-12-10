import { NextResponse } from "next/server";
import { requirePlatformAdmin } from "@/lib/auth/platform-admin";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requirePlatformAdmin();
  if ("response" in auth) return auth.response;
  const { data, error } = await auth.admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) return NextResponse.json({ error: "Could not load platform accounts." }, { status: 500 });
  const users = data.users ?? [];
  const ids = users.map(user=>user.id);
  const { data: profiles, error: profileError } = ids.length
    ? await auth.admin.from("profiles").select("id,full_name,role").in("id",ids)
    : { data: [], error: null };
  if (profileError) return NextResponse.json({ error: "Could not load account profiles." }, { status: 500 });
  const profileMap = new Map((profiles??[]).map(profile=>[profile.id,profile]));
  const now = Date.now();
  return NextResponse.json({ users: users.map(user=>{
    const profile = profileMap.get(user.id);
    const bannedUntil = user.banned_until ?? null;
    const suspended = Boolean(bannedUntil && new Date(bannedUntil).getTime() > now);
    return {
      id: user.id,
      email: user.email ?? "",
      full_name: profile?.full_name ?? null,
      role: profile?.role ?? "customer",
      email_confirmed: Boolean(user.email_confirmed_at),
      status: suspended ? "suspended" : "active",
      created_at: user.created_at,
      last_sign_in_at: user.last_sign_in_at ?? null,
      banned_until: bannedUntil
    };
  }) });
}
