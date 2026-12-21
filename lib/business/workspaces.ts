import type { SupabaseClient } from "@supabase/supabase-js";

export type BusinessWorkspaceOption = {
  id: string;
  business_name: string;
  business_slug?: string | null;
  description?: string | null;
  website_url?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
  is_public?: boolean;
  default_currency?: string | null;
  industry?: string | null;
  city?: string | null;
  country?: string | null;
  owner_id: string;
  role: "owner" | "admin" | "manager" | "member";
  joined_at?: string;
};

export const ACTIVE_BUSINESS_WORKSPACE_KEY = "nbj_active_business_workspace_id";

export async function getAccessibleBusinessWorkspaces(
  supabase: SupabaseClient,
  userId: string
): Promise<{ workspaces: BusinessWorkspaceOption[]; error: string | null }> {
  const [ownedResult, membershipsResult] = await Promise.all([
    supabase
      .from("business_workspaces")
      .select("id,business_name,business_slug,description,industry,country,city,website_url,contact_email,contact_phone,default_currency,is_public,owner_id")
      .eq("owner_id", userId),
    supabase
      .from("business_workspace_members")
      .select("workspace_id,role,joined_at,business_workspaces(id,business_name,business_slug,description,industry,country,city,website_url,contact_email,contact_phone,default_currency,is_public,owner_id)")
      .eq("user_id", userId)
      .order("joined_at", { ascending: true })
  ]);

  if (ownedResult.error) return { workspaces: [], error: ownedResult.error.message };
  if (membershipsResult.error) return { workspaces: [], error: membershipsResult.error.message };

  const byId = new Map<string, BusinessWorkspaceOption>();
  for (const item of ownedResult.data || []) {
    byId.set(item.id, { ...item, role: "owner" });
  }

  for (const membership of membershipsResult.data || []) {
    const related = membership.business_workspaces;
    const workspace = (Array.isArray(related) ? related[0] : related) as
      | Omit<BusinessWorkspaceOption, "role" | "joined_at">
      | null;
    if (!workspace || byId.has(workspace.id)) continue;
    const role = membership.role as BusinessWorkspaceOption["role"];
    if (!["owner", "admin", "manager", "member"].includes(role)) continue;
    byId.set(workspace.id, { ...workspace, role, joined_at: membership.joined_at });
  }

  const workspaces = [...byId.values()].sort((a, b) => {
    if (a.role === "owner" && b.role !== "owner") return -1;
    if (b.role === "owner" && a.role !== "owner") return 1;
    return (a.joined_at || "").localeCompare(b.joined_at || "") || a.business_name.localeCompare(b.business_name);
  });
  return { workspaces, error: null };
}

export function chooseActiveBusinessWorkspace(
  workspaces: BusinessWorkspaceOption[],
  preferredId?: string | null
): BusinessWorkspaceOption | null {
  return workspaces.find(item => item.id === preferredId) || workspaces[0] || null;
}
