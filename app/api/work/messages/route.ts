import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function signedInUser() {
  const session = await createClient();
  const { data, error } = await session.auth.getUser();
  return error || !data.user ? null : data.user;
}

async function conversationAccess(admin: ReturnType<typeof createAdminClient>, conversationId: string, userId: string) {
  const { data: conversation, error } = await admin.from("work_application_conversations")
    .select("id,application_id,employer_id,applicant_id,last_message_at")
    .eq("id", conversationId).maybeSingle();
  if (error || !conversation) return { conversation: null, allowed: false };
  if (conversation.applicant_id === userId) return { conversation, allowed: true };
  const { data: employer } = await admin.from("work_employer_profiles")
    .select("owner_id").eq("id", conversation.employer_id).maybeSingle();
  return { conversation, allowed: employer?.owner_id === userId };
}

async function applicationParticipants(admin: ReturnType<typeof createAdminClient>, applicationId: string) {
  const { data: application, error } = await admin.from("work_job_applications")
    .select("id,applicant_id,job_id,status").eq("id", applicationId).maybeSingle();
  if (error || !application) return null;
  const { data: job, error: jobError } = await admin.from("work_job_posts")
    .select("id,title,slug,employer_id").eq("id", application.job_id).maybeSingle();
  if (jobError || !job) return null;
  const { data: employer, error: employerError } = await admin.from("work_employer_profiles")
    .select("id,owner_id,company_name,company_slug").eq("id", job.employer_id).maybeSingle();
  if (employerError || !employer) return null;
  return { application, job, employer };
}

export async function GET(request: Request) {
  try {
    const user = await signedInUser();
    if (!user) return NextResponse.json({ ok: false, error: "Please sign in to access your messages." }, { status: 401 });
    const admin = createAdminClient();
    const params = new URL(request.url).searchParams;
    const conversationId = params.get("conversationId") || "";

    if (conversationId) {
      if (!UUID.test(conversationId)) return NextResponse.json({ ok: false, error: "Invalid conversation reference." }, { status: 400 });
      const access = await conversationAccess(admin, conversationId, user.id);
      if (!access.allowed || !access.conversation) return NextResponse.json({ ok: false, error: "Conversation not found or access denied." }, { status: 404 });
      const participants = await applicationParticipants(admin, access.conversation.application_id);
      const { data: messages, error } = await admin.from("work_application_messages")
        .select("id,conversation_id,sender_id,recipient_id,body,created_at,read_at")
         .eq("conversation_id", conversationId).order("created_at", { ascending: false }).limit(500);
      if (error) return NextResponse.json({ ok: false, error: "Could not load this conversation." }, { status: 500 });
      await admin.from("work_application_messages").update({ read_at: new Date().toISOString() })
        .eq("conversation_id", conversationId).eq("recipient_id", user.id).is("read_at", null);
      return NextResponse.json({ ok: true, conversation: access.conversation, participants, messages: [...(messages || [])].reverse() });
    }

    const { data: employerProfile } = await admin.from("work_employer_profiles")
      .select("id").eq("owner_id", user.id).maybeSingle();
    const applicantQuery = admin.from("work_application_conversations").select("id,application_id,employer_id,applicant_id,last_message_at,created_at").eq("applicant_id", user.id);
    const employerQuery = employerProfile?.id
      ? admin.from("work_application_conversations").select("id,application_id,employer_id,applicant_id,last_message_at,created_at").eq("employer_id", employerProfile.id)
      : null;
    const [applicantResult, employerResult] = await Promise.all([
      applicantQuery,
      employerQuery || Promise.resolve({ data: [], error: null })
    ]);
    if (applicantResult.error || employerResult.error) return NextResponse.json({ ok: false, error: "Could not load your inbox." }, { status: 500 });
    const conversations = Array.from(new Map<string, any>([...(applicantResult.data || []), ...(employerResult.data || [])].map(row => [row.id, row] as const)).values())
      .sort((a, b) => new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime()).slice(0, 100);
    if (!conversations.length) return NextResponse.json({ ok: true, conversations: [] });

    const ids = conversations.map(row => row.id);
    const appIds = [...new Set(conversations.map(row => row.application_id))];
    const employerIds = [...new Set(conversations.map(row => row.employer_id))];
    const applicantIds = [...new Set(conversations.map(row => row.applicant_id))];
    const [appsResult, employersResult, applicantsResult, messagesResult, unreadResult] = await Promise.all([
      admin.from("work_job_applications").select("id,job_id,status").in("id", appIds),
      admin.from("work_employer_profiles").select("id,company_name,company_slug").in("id", employerIds),
      admin.from("profiles").select("id,full_name").in("id", applicantIds),
      admin.from("work_application_messages").select("id,conversation_id,sender_id,recipient_id,body,created_at,read_at").in("conversation_id", ids).order("created_at", { ascending: false }),
      admin.from("work_application_messages").select("conversation_id").in("conversation_id", ids).eq("recipient_id", user.id).is("read_at", null)
    ]);
    if (appsResult.error || employersResult.error || applicantsResult.error || messagesResult.error || unreadResult.error) {
      return NextResponse.json({ ok: false, error: "Could not load inbox details." }, { status: 500 });
    }
    const jobIds = [...new Set((appsResult.data || []).map(row => row.job_id))];
    const { data: jobs, error: jobsError } = jobIds.length
      ? await admin.from("work_job_posts").select("id,title,slug").in("id", jobIds)
      : { data: [], error: null };
    if (jobsError) return NextResponse.json({ ok: false, error: "Could not load opportunity details." }, { status: 500 });
    const appMap = new Map<string, any>((appsResult.data || []).map(row => [row.id, row] as const));
    const jobMap = new Map<string, any>((jobs || []).map(row => [row.id, row] as const));
    const employerMap = new Map<string, any>((employersResult.data || []).map(row => [row.id, row] as const));
    const applicantMap = new Map<string, any>((applicantsResult.data || []).map(row => [row.id, row] as const));
    const latestMap = new Map<string, any>();
    for (const message of messagesResult.data || []) if (!latestMap.has(message.conversation_id)) latestMap.set(message.conversation_id, message);
    const unreadMap = new Map<string, number>();
    for (const row of unreadResult.data || []) unreadMap.set(row.conversation_id, (unreadMap.get(row.conversation_id) || 0) + 1);
    return NextResponse.json({
      ok: true,
      conversations: conversations.map(row => ({
        ...row,
        application: appMap.get(row.application_id) || null,
        job: appMap.get(row.application_id) ? jobMap.get(appMap.get(row.application_id)!.job_id) || null : null,
        employer: employerMap.get(row.employer_id) || null,
        applicant: { full_name: applicantMap.get(row.applicant_id)?.full_name?.trim() || "NBJ Work applicant" },
        latestMessage: latestMap.get(row.id) || null,
        unreadCount: unreadMap.get(row.id) || 0
      }))
    });
  } catch (error) {
    console.error("NBJ Work inbox GET error:", error);
    return NextResponse.json({ ok: false, error: "Unexpected inbox error." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await signedInUser();
    if (!user) return NextResponse.json({ ok: false, error: "Please sign in to send a message." }, { status: 401 });
    const body = await request.json();
    const applicationId = typeof body?.applicationId === "string" ? body.applicationId.trim() : "";
    const action = body?.action === "open" ? "open" : "send";
    const messageBody = typeof body?.message === "string" ? body.message.trim() : "";
    if (!UUID.test(applicationId)) return NextResponse.json({ ok: false, error: "Invalid application reference." }, { status: 400 });
    if (action === "send" && (!messageBody || messageBody.length > 5000)) {
      return NextResponse.json({ ok: false, error: "Write a message of 1 to 5,000 characters." }, { status: 400 });
    }

    const admin = createAdminClient();
    const details = await applicationParticipants(admin, applicationId);
    if (!details) return NextResponse.json({ ok: false, error: "Application not found." }, { status: 404 });
    const { application, job, employer } = details;
    if (user.id !== application.applicant_id && user.id !== employer.owner_id) {
      return NextResponse.json({ ok: false, error: "Only the applicant and the employer who owns this listing can message each other." }, { status: 403 });
    }
    if (user.id === application.applicant_id && user.id === employer.owner_id) {
      return NextResponse.json({ ok: false, error: "This application cannot be messaged from the same account." }, { status: 409 });
    }

    const { data: conversation, error: conversationError } = await admin.from("work_application_conversations")
      .upsert({ application_id: application.id, employer_id: employer.id, applicant_id: application.applicant_id }, { onConflict: "application_id" })
      .select("id,application_id,employer_id,applicant_id,last_message_at").single();
    if (conversationError || !conversation) return NextResponse.json({ ok: false, error: "Could not open this application conversation." }, { status: 500 });
    if (action === "open") return NextResponse.json({ ok: true, conversationId: conversation.id });

    const recipientId = user.id === application.applicant_id ? employer.owner_id : application.applicant_id;
    const { data: savedMessage, error: messageError } = await admin.from("work_application_messages")
      .insert({ conversation_id: conversation.id, sender_id: user.id, recipient_id: recipientId, body: messageBody })
      .select("id,conversation_id,sender_id,recipient_id,body,created_at,read_at").single();
    if (messageError || !savedMessage) return NextResponse.json({ ok: false, error: "Your message could not be sent. Please try again." }, { status: 500 });
    const sentAt = savedMessage.created_at;
    await admin.from("work_application_conversations").update({ last_message_at: sentAt }).eq("id", conversation.id);
    const senderLabel = user.id === application.applicant_id ? "The applicant" : employer.company_name;
    const { error: notificationError } = await admin.from("customer_notifications").insert({
      customer_id: recipientId,
      notification_type: "work_message",
      title: "You have a new NBJ Work message",
      message: senderLabel + " sent you a message about " + job.title + ".",
      action_url: "/work/messages?conversationId=" + conversation.id
    });
    if (notificationError) console.error("NBJ Work message notification failed:", notificationError);
    return NextResponse.json({ ok: true, message: savedMessage, notificationSent: !notificationError });
  } catch (error) {
    console.error("NBJ Work inbox POST error:", error);
    return NextResponse.json({ ok: false, error: "Unexpected message delivery error." }, { status: 500 });
  }
}
