"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import BusinessWorkspaceSwitcher from "@/components/business/BusinessWorkspaceSwitcher";
import { ACTIVE_BUSINESS_WORKSPACE_KEY, chooseActiveBusinessWorkspace, getAccessibleBusinessWorkspaces, type BusinessWorkspaceOption } from "@/lib/business/workspaces";

type Member = {user_id:string;email:string;role:"owner"|"admin"|"manager"|"member";joined_at:string};
type Invitation = {id:string;email:string;role:string;expires_at:string;workspaceName?:string};

export default function BusinessTeamPage() {
  const [loading,setLoading] = useState(true);
  const [members,setMembers] = useState<Member[]>([]);
  const [invitations,setInvitations] = useState<Invitation[]>([]);
  const [incoming,setIncoming] = useState<Invitation[]>([]);
  const [actorRole,setActorRole] = useState("member");
  const [workspaceName,setWorkspaceName] = useState("Business workspace");
  const [workspaces,setWorkspaces] = useState<BusinessWorkspaceOption[]>([]);
  const [workspaceId,setWorkspaceId] = useState("");
  const [email,setEmail] = useState("");
  const [role,setRole] = useState("member");
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");

  const load = useCallback(async (preferredWorkspaceId?: string) => {
    setLoading(true); setError("");
    const supabase = createClient();
    const {data:{user}} = await supabase.auth.getUser();
    if (!user) { window.location.assign("/account?next=/business/team"); return; }
    const access = await getAccessibleBusinessWorkspaces(supabase, user.id);
    const eligible = access.workspaces.filter(item => item.role !== "member");
    const selected = chooseActiveBusinessWorkspace(eligible, preferredWorkspaceId || window.localStorage.getItem(ACTIVE_BUSINESS_WORKSPACE_KEY));
    setWorkspaces(eligible);
    if (access.error) { setError(access.error); setLoading(false); return; }
    if (selected) {
      setWorkspaceId(selected.id);
      window.localStorage.setItem(ACTIVE_BUSINESS_WORKSPACE_KEY, selected.id);
    }
    const teamUrl = selected ? "/api/business/team?workspace_id=" + encodeURIComponent(selected.id) : "/api/business/team";
    const [teamResponse,incomingResponse] = await Promise.all([fetch(teamUrl,{cache:"no-store"}),fetch("/api/business/team/accept",{cache:"no-store"})]);
    const team = await teamResponse.json();
    const invites = await incomingResponse.json();
    if (teamResponse.ok) {
      setMembers(team.members || []); setInvitations(team.invitations || []); setWorkspaceName(team.workspaceName || "Business workspace");
      const own = (team.members || []).find((m:Member)=>m.user_id===user.id);
      setActorRole(own?.role || "member");
    } else if (teamResponse.status !== 404) setError(team.error || "Could not load your team.");
    if (incomingResponse.ok) setIncoming(invites.invitations || []);
    setLoading(false);
  },[]);

  useEffect(()=>{void load();},[load]);

  async function invite(event:FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    const response=await fetch("/api/business/team",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,role,workspaceId})});
    const result=await response.json();
    if (!response.ok) setError(result.error || "Invitation failed.");
    else {setNotice(result.message || "Invitation created.");setEmail("");await load();}
    setBusy(false);
  }

  async function removeMember(userId:string) {
    if (!window.confirm("Remove this person's access to the business workspace?")) return;
    setBusy(true);setError("");setNotice("");
    const response=await fetch("/api/business/team",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({userId,workspaceId})});
    const result=await response.json();
    if (!response.ok) setError(result.error || "Could not remove member."); else {setNotice("Team access removed.");await load();}
    setBusy(false);
  }

  async function revoke(invitationId:string) {
    setBusy(true);setError("");setNotice("");
    const response=await fetch("/api/business/team",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({invitationId,workspaceId})});
    const result=await response.json();
    if (!response.ok) setError(result.error || "Could not revoke invitation."); else {setNotice("Invitation revoked.");await load();}
    setBusy(false);
  }

  async function accept(invitationId:string) {
    setBusy(true);setError("");setNotice("");
    const response=await fetch("/api/business/team/accept",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({invitationId})});
    const result=await response.json();
    if (!response.ok) setError(result.error || "Could not accept invitation."); else {setNotice("You have joined the business workspace.");await load();}
    setBusy(false);
  }

  if (loading) return <main className="min-h-screen grid place-items-center bg-slate-50 text-sm text-slate-500">Loading business team...</main>;
  const canInvite=actorRole==="owner" || actorRole==="admin";
  return <main className="min-h-screen bg-slate-50 px-5 py-10"><div className="mx-auto max-w-4xl">
    <Link href="/business" className="text-sm font-bold text-teal-700 hover:underline">← NBJ Business</Link>
    <header className="mt-5 rounded-3xl bg-slate-950 p-7 text-white"><p className="text-xs font-bold uppercase tracking-widest text-teal-300">Workspace collaboration</p><h1 className="mt-2 text-3xl font-extrabold">Business team</h1><BusinessWorkspaceSwitcher workspaces={workspaces} value={workspaceId} onChange={id=>{void load(id);}} /><p className="mt-2 text-sm text-slate-300">{workspaceName} · Manage access and invitations.</p></header>
    {error && <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</p>}
    {notice && <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</p>}
    {incoming.length>0 && <section className="mt-6 rounded-2xl border border-teal-200 bg-teal-50 p-6"><h2 className="text-lg font-bold text-slate-900">Invitations for you</h2><div className="mt-4 space-y-3">{incoming.map(inv=><div key={inv.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-4"><div><p className="font-semibold text-slate-900">{inv.workspaceName}</p><p className="text-sm text-slate-500">Role: {inv.role} · Expires {new Date(inv.expires_at).toLocaleDateString()}</p></div><button disabled={busy} onClick={()=>void accept(inv.id)} className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">Accept invitation</button></div>)}</div></section>}
    {members.length>0 && <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6"><h2 className="text-xl font-bold text-slate-900">Team members</h2><p className="mt-1 text-sm text-slate-500">The owner retains permanent control of the workspace.</p><div className="mt-4 divide-y divide-slate-100">{members.map(member=><div key={member.user_id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div><p className="font-semibold text-slate-900">{member.email}</p><p className="text-xs capitalize text-slate-500">{member.role} · Joined {new Date(member.joined_at).toLocaleDateString()}</p></div>{canInvite && member.role!=="owner" && (actorRole==="owner" || member.role!=="admin") && <button disabled={busy} onClick={()=>void removeMember(member.user_id)} className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700 disabled:opacity-50">Remove access</button>}</div>)}</div></section>}
    {canInvite && <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6"><h2 className="text-xl font-bold text-slate-900">Invite a team member</h2><p className="mt-1 text-sm text-slate-500">Invitations expire after seven days. Invitees must sign in with the invited email address before accepting.</p><form onSubmit={invite} className="mt-5 grid gap-4 sm:grid-cols-[1fr_180px_auto]"><label className="text-sm font-semibold text-slate-700">Email address<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="colleague@example.com" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"/></label><label className="text-sm font-semibold text-slate-700">Team role<select value={role} onChange={e=>setRole(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-3">{actorRole==="owner" && <option value="admin">Admin</option>}<option value="manager">Manager</option><option value="member">Member</option></select></label><button disabled={busy} className="self-end rounded-xl bg-slate-950 px-5 py-3 font-bold text-white disabled:opacity-50">{busy?"Working...":"Send invite"}</button></form>
    {invitations.length>0 && <div className="mt-7"><h3 className="font-bold text-slate-900">Pending invitations</h3><div className="mt-3 divide-y divide-slate-100">{invitations.map(inv=><div key={inv.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="text-sm font-semibold text-slate-800">{inv.email}</p><p className="text-xs capitalize text-slate-500">{inv.role} · Expires {new Date(inv.expires_at).toLocaleDateString()}</p></div><button disabled={busy} onClick={()=>void revoke(inv.id)} className="text-xs font-bold text-rose-700">Revoke</button></div>)}</div></div>}
    </section>}
    <p className="mt-5 text-xs leading-5 text-slate-500">Owners can appoint admins, managers and members. Admins can invite managers and members and remove lower-level roles. Managers and members can view the team but cannot change access.</p>
  </div></main>;
}
