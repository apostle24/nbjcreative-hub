"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type AuditEvent={
  id:string;actor_id:string|null;action:string;entity_type:string;entity_id:string;
  before_data:Record<string,unknown>|null;after_data:Record<string,unknown>|null;
  metadata:Record<string,unknown>|null;created_at:string;
  actor:{id:string;full_name:string|null;email:string|null}|null;
};

export default function AdminAuditLogsPage(){
  const [events,setEvents]=useState<AuditEvent[]>([]);
  const [entityType,setEntityType]=useState("");
  const [action,setAction]=useState("");
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");

  const load=useCallback(async()=>{
    setLoading(true);setError("");
    const params=new URLSearchParams();
    if(entityType)params.set("entityType",entityType);
    if(action.trim())params.set("action",action.trim());
    try{
      const response=await fetch("/api/admin/audit-logs?"+params.toString(),{cache:"no-store"});
      const result=await response.json();
      if(!response.ok)throw new Error(result.error||"Could not load audit events.");
      setEvents(result.events??[]);
    }catch(e){setError(e instanceof Error?e.message:"Could not load audit events.");}
    finally{setLoading(false);}
  },[entityType,action]);
  useEffect(()=>{load();},[load]);

  return <main className="min-h-screen bg-[#F5F7F8]"><header className="border-b border-slate-200 bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5"><div><Link href="/admin" className="text-sm font-extrabold text-slate-900">NBJCreative Hub · Admin</Link><h1 className="mt-1 text-2xl font-extrabold text-slate-900">Financial audit trail</h1></div><Link href="/admin" className="text-sm font-bold text-teal-700 hover:underline">Back to Admin Centre</Link></div></header>
    <div className="mx-auto max-w-6xl px-5 py-8"><p className="max-w-3xl text-sm leading-6 text-slate-600">A read-only record of vendor and Work freelancer payout requests, administrator decisions, external-transfer confirmations and payout destination changes. Full account and mobile-money numbers are deliberately excluded.</p>
      <div className="mt-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-[1fr_1fr_auto]">
        <label className="text-xs font-bold text-slate-600">Event type<select value={entityType} onChange={e=>setEntityType(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"><option value="">All financial events</option><option value="vendor_payout_request">Vendor payout requests</option><option value="work_freelancer_payout_request">Work freelancer payout requests</option><option value="vendor_payout_method">Vendor payout destination changes</option><option value="work_freelancer_payout_method">Work payout destination changes</option><option value="marketplace_refund_request">Marketplace refund requests</option></select></label>
        <label className="text-xs font-bold text-slate-600">Action contains<input value={action} onChange={e=>setAction(e.target.value)} placeholder="e.g. approved, paid, rejected" className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"/></label>
        <button onClick={load} className="self-end rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white">Apply filters</button>
      </div>
      {error&&<p role="alert" className="mt-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</p>}
      {loading?<p className="mt-8 text-sm text-slate-500">Loading audit events...</p>:events.length===0?<div className="mt-7 rounded-2xl border border-slate-200 bg-white p-10 text-center"><p className="font-bold text-slate-800">No matching audit events</p><p className="mt-2 text-sm text-slate-500">Payout and payout-destination events will appear here as they occur.</p></div>:
      <div className="mt-7 space-y-3">{events.map(event=>{
        const after=event.after_data??{};
        const before=event.before_data??{};
        return <article key={event.id} className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-teal-700">{event.action}</p><h2 className="mt-1 font-extrabold text-slate-900">{event.entity_type.replace(/_/g," ")} · {event.entity_id.slice(0,8)}</h2><p className="mt-1 text-xs text-slate-500">{event.actor?.full_name||event.actor?.email||"System / unknown actor"} · {new Date(event.created_at).toLocaleString()}</p></div><div className="text-right">{after.amount!==undefined&&<p className="font-extrabold text-slate-900">{String(after.currency||"")} {Number(after.amount).toFixed(2)}</p>}<p className="text-xs text-slate-500">{String(before.status||"—")} {before.status!==undefined?"→ ":""}{String(after.status||"")}</p></div></div>
          {event.metadata&&Object.keys(event.metadata).length>0&&<p className="mt-3 text-xs text-slate-500">Method: {String(event.metadata.method_type||"—")}</p>}
        </article>;
      })}</div>}
    </div>
  </main>;
}
