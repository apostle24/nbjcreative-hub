"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, MessageCircle, RefreshCw, Send } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Conversation = {
  id: string; application_id: string; employer_id: string; applicant_id: string;
  last_message_at: string; job: { title: string; slug: string } | null;
  employer: { company_name: string; company_slug: string } | null;
  applicant: { full_name: string } | null;
  latestMessage: { body: string; sender_id: string; created_at: string } | null;
  unreadCount: number;
};
type Message = { id: string; sender_id: string; recipient_id: string; body: string; created_at: string; read_at: string | null };

export default function WorkMessagesPage() {
  const [userId, setUserId] = useState("");
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [selected, setSelected] = useState<any>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadInbox = useCallback(async () => {
    const response = await fetch("/api/work/messages", { cache: "no-store" });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok) throw new Error(result.error || "Could not load your inbox.");
    setConversations(result.conversations || []);
    return (result.conversations || []) as Conversation[];
  }, []);

  const openConversation = useCallback(async (id: string) => {
    setSelectedId(id); setError("");
    const response = await fetch("/api/work/messages?conversationId=" + encodeURIComponent(id), { cache: "no-store" });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok) throw new Error(result.error || "Could not open this conversation.");
    setSelected({ id, ...result.conversation, participants: result.participants });
    setMessages(result.messages || []);
    setConversations(current => current.map(item => item.id === id ? { ...item, unreadCount: 0 } : item));
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const supabase = createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) { window.location.assign("/account?next=/work/messages"); return; }
        if (!active) return;
        setUserId(user.id);
        const rows = await loadInbox();
        if (!active) return;
        const params = new URLSearchParams(window.location.search);
        const conversationId = params.get("conversationId");
        const applicationId = params.get("applicationId");
        if (conversationId) await openConversation(conversationId);
        else if (applicationId) {
          const response = await fetch("/api/work/messages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "open", applicationId }) });
          const result = await response.json().catch(() => ({}));
          if (!response.ok || !result.ok) throw new Error(result.error || "Could not start this conversation.");
          await loadInbox();
          await openConversation(result.conversationId);
        } else if (rows.length) await openConversation(rows[0].id);
      } catch (e) { if (active) setError(e instanceof Error ? e.message : "Could not load messages."); }
      finally { if (active) setLoading(false); }
    }
    init();
    return () => { active = false; };
  }, [loadInbox, openConversation]);

  const selectedConversation = useMemo(() => conversations.find(item => item.id === selectedId), [conversations, selectedId]);

  async function refresh() {
    setError("");
    try {
      await loadInbox();
      if (selectedId) await openConversation(selectedId);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not refresh your inbox."); }
  }

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !draft.trim()) return;
    setSending(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/work/messages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ applicationId: selected.application_id, message: draft }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.ok) throw new Error(result.error || "Message could not be sent.");
      setDraft("");
      await loadInbox();
      await openConversation(selected.id);
      setNotice("Message sent.");
    } catch (e) { setError(e instanceof Error ? e.message : "Message could not be sent."); }
    finally { setSending(false); }
  }

  const heading = selected?.participants?.job?.title || selectedConversation?.job?.title || "Application conversation";
  const employerName = selected?.participants?.employer?.company_name || selectedConversation?.employer?.company_name || "Employer";
  const applicantName = selected?.participants?.applicant?.full_name || selectedConversation?.applicant?.full_name || "Applicant";
  const otherPartyName = selected?.applicant_id === userId ? employerName : applicantName;

  return <main className="min-h-screen bg-[#F5F7F8]">
    <header className="border-b border-slate-200 bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
      <Link href="/work" className="text-lg font-extrabold text-slate-900">NBJCreative <span className="text-teal-700">Hub</span></Link>
      <Link href="/account" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600"><ArrowLeft size={15}/> Account</Link>
    </div></header>
    <div className="mx-auto max-w-6xl px-4 py-8 md:px-5">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[.2em] text-teal-700">NBJ Work · Private inbox</p><h1 className="mt-2 text-3xl font-extrabold text-slate-900">Messages</h1><p className="mt-2 text-sm text-slate-600">Private conversations between applicants and the employer for each job application.</p></div>
        <button onClick={refresh} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700"><RefreshCw size={15}/> Refresh</button>
      </div>
      {error && <p role="alert" className="mb-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      {notice && <p role="status" className="mb-4 rounded-xl bg-teal-50 p-3 text-sm text-teal-800">{notice}</p>}
      <div className="grid min-h-[620px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:grid-cols-[320px_1fr]">
        <aside className="border-b border-slate-200 md:border-b-0 md:border-r">
          <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-extrabold text-slate-900">Your conversations</h2><p className="mt-1 text-xs text-slate-500">{conversations.length} conversation{conversations.length===1?"":"s"}</p></div>
          {loading ? <p className="p-5 text-sm text-slate-500">Loading inbox...</p> : conversations.length===0 ? <div className="p-6 text-center"><MessageCircle className="mx-auto text-teal-700" size={28}/><p className="mt-3 text-sm font-bold text-slate-800">No messages yet</p><p className="mt-1 text-xs leading-5 text-slate-500">Open a conversation from one of your NBJ Work applications to get started.</p></div> :
            <div className="max-h-[620px] overflow-y-auto">{conversations.map(item=><button key={item.id} onClick={()=>openConversation(item.id).catch(e=>setError(e.message))} className={"block w-full border-b border-slate-100 px-5 py-4 text-left hover:bg-slate-50 "+(selectedId===item.id?"bg-teal-50":"")}>
              <div className="flex items-start justify-between gap-2"><p className="line-clamp-1 text-sm font-bold text-slate-900">{item.job?.title || "Application conversation"}</p>{item.unreadCount>0&&<span className="rounded-full bg-teal-700 px-2 py-0.5 text-[10px] font-bold text-white">{item.unreadCount}</span>}</div>
              <p className="mt-1 text-xs text-slate-500">{item.employer?.company_name || "Employer"}</p>
              <p className="mt-2 line-clamp-2 text-xs leading-5 text-slate-600">{item.latestMessage?.body || "Conversation opened"}</p>
              <p className="mt-2 text-[10px] text-slate-400">{new Date(item.last_message_at).toLocaleString()}</p>
            </button>)}</div>}
        </aside>
        <section className="flex min-h-[620px] flex-col">
          {!selected ? <div className="grid flex-1 place-items-center p-8 text-center"><div><MessageCircle className="mx-auto text-slate-300" size={42}/><h2 className="mt-4 font-extrabold text-slate-800">Select a conversation</h2><p className="mt-2 text-sm text-slate-500">Choose a conversation on the left to read and reply.</p></div></div> :
            <>
              <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-extrabold text-slate-900">{heading}</h2><p className="mt-1 text-xs text-slate-500">{otherPartyName} · Application-related private messages</p></div>
              <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/70 p-5">
                {messages.length===0?<p className="py-12 text-center text-sm text-slate-500">Start the conversation with a message.</p>:messages.map(message=><div key={message.id} className={"flex "+(message.sender_id===userId?"justify-end":"justify-start")}>
                  <div className={"max-w-[85%] rounded-2xl px-4 py-3 shadow-sm "+(message.sender_id===userId?"rounded-br-md bg-teal-700 text-white":"rounded-bl-md border border-slate-200 bg-white text-slate-800")}>
                    <p className="whitespace-pre-wrap break-words text-sm leading-6">{message.body}</p>
                    <p className={"mt-2 text-right text-[10px] "+(message.sender_id===userId?"text-teal-100":"text-slate-400")}>{new Date(message.created_at).toLocaleString()}</p>
                  </div>
                </div>)}
              </div>
              <form onSubmit={sendMessage} className="border-t border-slate-200 bg-white p-4">
                <label htmlFor="work-message" className="sr-only">Write a message</label>
                <textarea id="work-message" value={draft} onChange={e=>setDraft(e.target.value)} maxLength={5000} rows={3} placeholder="Write a message about this application..." className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-teal-600"/>
                <div className="mt-3 flex items-center justify-between gap-3"><p className="text-[11px] text-slate-400">{draft.length}/5000 characters · Keep communication professional and relevant to the application.</p><button type="submit" disabled={sending||!draft.trim()} className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-50">{sending?"Sending...":"Send"} <Send size={15}/></button></div>
              </form>
            </>}
        </section>
      </div>
      <p className="mt-4 text-center text-xs text-slate-400">Only the applicant and the employer who owns the related listing can access this conversation. Messages are stored securely in NBJ Work.</p>
    </div>
  </main>;
}
