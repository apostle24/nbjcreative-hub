import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const PLATFORM_OWNER_EMAIL = "nbjoshua8@gmail.com";

/**
 * Server-only gate for every privileged platform administration API.
 * Requires a valid Supabase session, the single approved owner identity,
 * and the matching admin role in the profiles table.
 */
export async function requirePlatformAdmin() {
  const session = await createClient();
  const { data: { user }, error: authError } = await session.auth.getUser();

  if (authError || !user) {
    return {
      response: NextResponse.json(
        { error: "Administrator sign-in required." },
        { status: 401 }
      ),
    } as const;
  }

  if (user.email?.trim().toLowerCase() !== PLATFORM_OWNER_EMAIL) {
    return {
      response: NextResponse.json(
        { error: "Administrator permission is required." },
        { status: 403 }
      ),
    } as const;
  }

  const admin = createAdminClient();
  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    return {
      response: NextResponse.json(
        { error: "Could not verify administrator access." },
        { status: 500 }
      ),
    } as const;
  }

  if (profile?.role !== "admin") {
    return {
      response: NextResponse.json(
        { error: "Administrator permission is required." },
        { status: 403 }
      ),
    } as const;
  }

  return { admin, user } as const;
}
