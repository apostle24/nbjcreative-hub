import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const sessionClient = await createClient();
    const {data:{user},error} = await sessionClient.auth.getUser();
    if (error || !user?.email) return NextResponse.json({error:"Please sign in."},{status:401});
    const admin = createAdminClient();
    const {data,error:queryError} = await admin.from("business_workspace_invitations")
      .select("id,email,role,expires_at,business_workspaces(business_name)")
      .eq("email",user.email.toLowerCase()).eq("status","pending").gt("expires_at",new Date().toISOString()).order("created_at",{ascending:false});
    if (queryError) return NextResponse.json({error:"Could not load invitations."},{status:500});
    return NextResponse.json({invitations:(data || []).map(item=>({...item,workspaceName:(item.business_workspaces as unknown as {business_name:string}|null)?.business_name || "Business workspace"}))});
  } catch { return NextResponse.json({error:"Could not load invitations."},{status:500}); }
}

export async function POST(request: Request) {
  try {
    const sessionClient = await createClient();
    const {data:{user},error:authError} = await sessionClient.auth.getUser();
    if (authError || !user?.email) return NextResponse.json({error:"Sign in with the invited email address to accept this invitation."},{status:401});
    const {invitationId} = await request.json();
    if (typeof invitationId !== "string") return NextResponse.json({error:"Invitation not found."},{status:400});
    const admin = createAdminClient();
    const {data:invite,error} = await admin.from("business_workspace_invitations").select("id,workspace_id,email,role,status,expires_at").eq("id",invitationId).maybeSingle();
    if (error || !invite || invite.status !== "pending" || new Date(invite.expires_at).getTime() <= Date.now() || invite.email.toLowerCase() !== user.email.toLowerCase()) {
      return NextResponse.json({error:"This invitation is invalid, expired, or belongs to another email address."},{status:403});
    }
    const {error:insertError} = await admin.from("business_workspace_members").upsert({workspace_id:invite.workspace_id,user_id:user.id,role:invite.role},{onConflict:"workspace_id,user_id",ignoreDuplicates:true});
    if (insertError) return NextResponse.json({error:"Could not add you to the workspace."},{status:500});
    const {error:updateError} = await admin.from("business_workspace_invitations").update({status:"accepted",invitee_user_id:user.id,accepted_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",invite.id).eq("status","pending");
    if (updateError) return NextResponse.json({error:"Your membership was added, but the invitation status could not be updated. Contact support."},{status:500});
    return NextResponse.json({ok:true});
  } catch { return NextResponse.json({error:"Unable to accept this invitation."},{status:500}); }
}
