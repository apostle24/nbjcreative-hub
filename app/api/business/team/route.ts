import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

type TeamRole = "owner" | "admin" | "manager" | "member";
const cleanEmail = (value: unknown) => typeof value === "string" ? value.trim().toLowerCase() : "";

async function context(requestedWorkspaceId?: string) {
  const sessionClient = await createClient();
  const { data: { user }, error } = await sessionClient.auth.getUser();
  if (error || !user) return { error: NextResponse.json({ error: "Please sign in again." }, { status: 401 }) };
  const admin = createAdminClient();
  let workspaceId: string | undefined;
  let workspaceOwner: string | undefined;
  if (requestedWorkspaceId) {
    const { data: owned, error: ownedError } = await admin.from("business_workspaces")
      .select("id,owner_id").eq("id", requestedWorkspaceId).eq("owner_id", user.id).maybeSingle();
    if (ownedError) return { error: NextResponse.json({ error: "Could not load the workspace." }, { status: 500 }) };
    if (owned) {
      workspaceId = owned.id;
      workspaceOwner = owned.owner_id;
    } else {
      const { data: membership, error: membershipError } = await admin.from("business_workspace_members")
        .select("workspace_id,business_workspaces(id,owner_id)")
        .eq("user_id", user.id).eq("workspace_id", requestedWorkspaceId).maybeSingle();
      if (membershipError) return { error: NextResponse.json({ error: "Could not verify workspace access." }, { status: 500 }) };
      const joined = membership?.business_workspaces as unknown as { id: string; owner_id: string } | null;
      if (joined) {
        workspaceId = joined.id;
        workspaceOwner = joined.owner_id;
      }
    }
    if (!workspaceId) return { error: NextResponse.json({ error: "You do not have access to that business workspace." }, { status: 403 }) };
  } else {
    const { data: owned, error: ownedError } = await admin.from("business_workspaces")
      .select("id,owner_id").eq("owner_id", user.id).maybeSingle();
    if (ownedError) return { error: NextResponse.json({ error: "Could not load the workspace." }, { status: 500 }) };
    if (owned) {
      workspaceId = owned.id;
      workspaceOwner = owned.owner_id;
    } else {
      const { data: membership, error: membershipError } = await admin.from("business_workspace_members")
        .select("workspace_id,business_workspaces(id,owner_id)")
        .eq("user_id", user.id).order("joined_at", { ascending: true }).limit(1).maybeSingle();
      if (membershipError) return { error: NextResponse.json({ error: "Could not load workspace membership." }, { status: 500 }) };
      const joined = membership?.business_workspaces as unknown as { id: string; owner_id: string } | null;
      if (joined) {
        workspaceId = joined.id;
        workspaceOwner = joined.owner_id;
      }
    }
  }
  if (!workspaceId) return { error: NextResponse.json({ error: "No business workspace was found." }, { status: 404 }) };
  const { data: membership } = await admin.from("business_workspace_members")
      .select("workspace_id,role,business_workspaces(id,business_name,owner_id)")
      .eq("user_id", user.id).order("joined_at", {ascending:true}).limit(1).maybeSingle();
    const joined = membership?.business_workspaces as unknown as {id:string;business_name:string;owner_id:string} | null;
    if (joined) { workspaceId = joined.id; workspaceOwner = joined.owner_id; }
  }
  if (workspaceError) return { error: NextResponse.json({ error: "Could not load the workspace." }, { status: 500 }) };
  if (!workspaceId) return { error: NextResponse.json({ error: "No business workspace was found." }, { status: 404 }) };
  const { data: membership } = await admin.from("business_workspace_members")
    .select("role").eq("workspace_id", workspaceId).eq("user_id", user.id).maybeSingle();
  const role: TeamRole = user.id === workspaceOwner ? "owner" : ((membership?.role as TeamRole) || "member");
  return { user, admin, workspaceId, workspaceOwner, role };
}

export async function GET(request: Request) {
  try {
    const requestedWorkspaceId = new URL(request.url).searchParams.get("workspace_id") || undefined;
    const ctx = await context(requestedWorkspaceId);
    if (ctx.error) return ctx.error;
    const { admin, workspaceId } = ctx as Exclude<typeof ctx, {error: unknown}>;
    const [{ data: members, error: membersError }, { data: invitations, error: invitesError }, { data: workspace }] = await Promise.all([
      admin.from("business_workspace_members").select("user_id,role,joined_at").eq("workspace_id", workspaceId).order("joined_at"),
      admin.from("business_workspace_invitations").select("id,email,role,status,expires_at,created_at").eq("workspace_id", workspaceId).eq("status", "pending").gt("expires_at", new Date().toISOString()).order("created_at", {ascending:false}),
      admin.from("business_workspaces").select("business_name").eq("id", workspaceId).single()
    ]);
    if (membersError || invitesError) return NextResponse.json({error:"Could not load team details."},{status:500});
    const enriched = await Promise.all((members || []).map(async member => {
      const {data} = await admin.auth.admin.getUserById(member.user_id);
      return {...member,email:data.user?.email || "Account email unavailable"};
    }));
    return NextResponse.json({workspaceName:workspace?.business_name || "Business workspace",members:enriched,invitations:(ctx as Exclude<typeof ctx, {error: unknown}>).role === "owner" || (ctx as Exclude<typeof ctx, {error: unknown}>).role === "admin" ? (invitations || []) : []});
  } catch { return NextResponse.json({error:"Unable to load the team."},{status:500}); }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const ctx = await context(typeof body?.workspaceId === "string" ? body.workspaceId : undefined);
    if (ctx.error) return ctx.error;
    const { user, admin, workspaceId, role: actorRole } = ctx as Exclude<typeof ctx, {error: unknown}>;
    if (actorRole !== "owner" && actorRole !== "admin") return NextResponse.json({error:"Only the workspace owner or an admin can invite team members."},{status:403});
    const email = cleanEmail(body?.email);
    const role = body?.role as TeamRole;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !["admin","manager","member"].includes(role)) return NextResponse.json({error:"Enter a valid email and team role."},{status:400});
    if (actorRole === "admin" && role === "admin") return NextResponse.json({error:"Admins can invite managers or members. Only the owner can appoint another admin."},{status:403});
    if (user.email?.toLowerCase() === email) return NextResponse.json({error:"You are already the workspace owner or a team member."},{status:409});

    const {data: existingMembers} = await admin.from("business_workspace_members").select("user_id").eq("workspace_id",workspaceId);
    let inviteeId: string | null = null;
    for (let page=1; page<=20 && !inviteeId; page++) {
      const {data,error} = await admin.auth.admin.listUsers({page,perPage:1000});
      if (error) return NextResponse.json({error:"Could not verify the invitee account."},{status:502});
      const match = data.users.find(item => item.email?.toLowerCase() === email);
      if (match) inviteeId = match.id;
      if (data.users.length < 1000) break;
    }
    if (inviteeId && existingMembers?.some(member => member.user_id === inviteeId)) return NextResponse.json({error:"This person is already on the team."},{status:409});

    const now = new Date().toISOString();
    await admin.from("business_workspace_invitations")
      .update({status:"expired",updated_at:now})
      .eq("workspace_id",workspaceId).eq("email",email).eq("status","pending").lte("expires_at",now);
    const {data: pending} = await admin.from("business_workspace_invitations").select("id").eq("workspace_id",workspaceId).eq("email",email).eq("status","pending").maybeSingle();
    if (pending) return NextResponse.json({error:"An invitation for this email is already pending."},{status:409});

    const existingAccount = Boolean(inviteeId);
    // New accounts still receive Supabase's normal Auth invitation email.
    if (!inviteeId) {
      const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://nbjcreative-hub.onrender.com";
      const {data,error} = await admin.auth.admin.inviteUserByEmail(email,{redirectTo:siteUrl.replace(/\/$/,"")+"/account?next=/business/team"});
      if (error || !data.user) return NextResponse.json({error:"Supabase could not send the account invitation. Check the Auth email/SMTP configuration and try again."},{status:502});
      inviteeId = data.user.id;
    }

    const {data: invitation,error:insertError} = await admin.from("business_workspace_invitations")
      .insert({workspace_id:workspaceId,email,role,invited_by:user.id,invitee_user_id:inviteeId})
      .select("id").single();
    if (insertError || !invitation) return NextResponse.json({error:insertError?.code==="23505"?"A pending invitation already exists for this email.":"The invitation could not be saved."},{status:500});

    const {data: workspace} = await admin.from("business_workspaces").select("business_name").eq("id",workspaceId).maybeSingle();
    const workspaceName = workspace?.business_name || "A business workspace";
    const {error:notificationError} = await admin.from("customer_notifications").insert({
      customer_id:inviteeId,
      notification_type:"account",
      title:"Business team invitation",
      message:workspaceName+" invited you to join as a "+role+". Sign in with "+email+" to review and accept the invitation.",
      action_url:"/business/team"
    });

    let emailStatus: "sent"|"skipped"|"failed" = existingAccount && (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM_EMAIL) ? "skipped" : "sent";
    // Existing accounts can accept from their in-app invitation even when Resend is not configured.
    if (existingAccount && process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL) {
      try {
        const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://nbjcreative-hub.onrender.com";
        const emailResponse = await fetch("https://api.resend.com/emails",{
          method:"POST",
          headers:{Authorization:"Bearer "+process.env.RESEND_API_KEY,"Content-Type":"application/json"},
          body:JSON.stringify({
            from:process.env.RESEND_FROM_EMAIL,to:[email],
            subject:"You have been invited to join a business team on NBJCreative Hub",
            text:"You have a pending invitation to join "+workspaceName+". Sign in to NBJCreative Hub and open Business > Team to accept it: "+siteUrl.replace(/\/$/,"")+"/business/team"
          }),
          cache:"no-store"
        });
        emailStatus = emailResponse.ok ? "sent" : "failed";
      } catch { emailStatus = "failed"; }
    }
    const message = notificationError
      ? "Invitation saved. Share the Business Team page with the invitee so they can accept it."
      : emailStatus === "sent"
        ? "Invitation created and notification sent."
        : emailStatus === "failed"
          ? "Invitation created and in-app notification sent. Email delivery failed."
          : "Invitation created. The invitee will see it in their in-app notifications.";
    return NextResponse.json({ok:true,message,emailStatus,notificationStatus:notificationError?"failed":"sent",invitationId:invitation.id});
  } catch { return NextResponse.json({error:"Unable to create the invitation."},{status:500}); }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json();
    const ctx = await context(typeof body?.workspaceId === "string" ? body.workspaceId : undefined);
    if (ctx.error) return ctx.error;
    const { user, admin, workspaceId, role: actorRole } = ctx as Exclude<typeof ctx, {error: unknown}>;
    if (typeof body?.invitationId === "string") {
      if (actorRole !== "owner" && actorRole !== "admin") return NextResponse.json({error:"You do not have permission to revoke invitations."},{status:403});
      const {data:invitation} = await admin.from("business_workspace_invitations").select("id,role").eq("id",body.invitationId).eq("workspace_id",workspaceId).eq("status","pending").maybeSingle();
      if (!invitation) return NextResponse.json({error:"Pending invitation not found."},{status:404});
      if (actorRole === "admin" && invitation.role === "admin") return NextResponse.json({error:"Only the owner can revoke an admin invitation."},{status:403});
      const {error} = await admin.from("business_workspace_invitations").update({status:"revoked",updated_at:new Date().toISOString()}).eq("id",body.invitationId).eq("workspace_id",workspaceId).eq("status","pending");
      if (error) return NextResponse.json({error:"Could not revoke the invitation."},{status:500});
      return NextResponse.json({ok:true});
    }
    const memberId = body?.userId;
    if (typeof memberId !== "string" || memberId === user.id) return NextResponse.json({error:"Select another team member."},{status:400});
    const {data: target} = await admin.from("business_workspace_members").select("user_id,role").eq("workspace_id",workspaceId).eq("user_id",memberId).maybeSingle();
    if (!target || target.role === "owner") return NextResponse.json({error:"The workspace owner cannot be removed."},{status:403});
    if (actorRole !== "owner" && (actorRole !== "admin" || target.role === "admin")) return NextResponse.json({error:"You cannot remove a member with this role."},{status:403});
    const {error} = await admin.from("business_workspace_members").delete().eq("workspace_id",workspaceId).eq("user_id",memberId);
    if (error) return NextResponse.json({error:"Could not remove this team member."},{status:500});
    return NextResponse.json({ok:true});
  } catch { return NextResponse.json({error:"Unable to update the team."},{status:500}); }
}
