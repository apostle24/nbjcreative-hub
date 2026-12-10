"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type RequestRow = {
  id: string; freelancer_id: string; amount: number | string; currency: string;
  status: "pending"|"approved"|"rejected"|"paid";
  payout_method_snapshot: Record<string,unknown>;
  freelancer_note: string|null; admin_note: string|null;
  requested_at: string; reviewed_at: string|null; paid_at: string|null;
  freelancer: { id:string; full_name:string|null; email:string|null }|null;
  reviewer: { id:string; full_name:string|null; email:string|null }|null;
  payer: { id:string; full_name:string|null; email:string|null }|null;
};

export default function AdminWorkPayoutsPage() {
  const [items,setItems] = useState<RequestRow[]>([]);
  const [loading,setLoading] = useState(true);
  const [busy,setBusy] = useState("");
  const [notes,setNotes] = useState<Record<string,string>>({});
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    const response = await fetch("/api/admin/work-payouts",{cache:"no-store"});
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not load Work payout requests.");
    setItems(result.requests ?? []);
    setLoading(false);
  },[]);

  useEffect(()=>{ load().catch(e=>{setError(e instanceof Error?e.message:"Could not load Work payout requests.");setLoading(false);}); },[load]);

  async function decide(item:RequestRow,action:"approve"|"reject"|"paid") {
    if (action === "paid" && !window.confirm("Have you completed the external transfer of "+item.currency+" "+Number(item.amount).toFixed(2)+" to the saved freelancer destination? Only confirm after the transfer is complete.")) return;
    setBusy(item.id); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/work-payouts",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({
        requestId:item.id,action,adminNote:notes[item.id] ?? item.admin_note ?? null,confirmExternalPayment:action==="paid"
      })});
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not update this payout request.");
      await load();
      setNotice("Work payout request marked "+action+".");
    } catch(e) {
      setError(e instanceof Error?e.message:"Could not update this payout request.");
    } finally { setBusy(""); }
  }

  return <main className="min-h-screen bg-[#F5F7F8]">
    <header className="border-b border-slate-200 bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5"><div><Link href="/admin" className="text-sm font-extrabold text-slate-900">NBJCreative Hub · Admin</Link><h1 className="mt-1 text-2xl font-extrabold text-slate-900">Work freelancer payouts</h1></div><Link href="/admin" className="text-sm font-bold text-teal-700 hover:underline">Back to Admin Centre</Link></div></header>
    <div className="mx-auto max-w-6xl px-5 py-8">
      <p className="max-w-3xl text-sm leading-6 text-slate-600">Review freelancer payout requests. Transfers are made outside NBJ; mark a request as paid only after you have completed and confirmed the transfer to the saved destination.</p>
      {error&&<p role="alert" className="mt-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</p>}
      {notice&&<p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-700">{notice}</p>}
      {loading?<p className="mt-8 text-sm text-slate-500">Loading Work payouts...</p>:items.length===0?<div className="mt-8 rounded-2xl border border-slate-200 bg-white p-10 text-center"><p className="font-bold text-slate-800">No Work payout requests yet</p><p className="mt-2 text-sm text-slate-500">Requests will appear here after a freelancer submits an available earnings balance.</p></div>:
      <div className="mt-7 space-y-5">{items.map(item=>{
        const snapshot=item.payout_method_snapshot||{};
        const freelancerName=item.freelancer?.full_name||item.freelancer?.email||"Freelancer";
        return <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-5 md:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><p className="text-xs font-bold uppercase tracking-wide text-slate-500">{item.status} · Requested {new Date(item.requested_at).toLocaleString()}</p><h2 className="mt-2 text-xl font-extrabold text-slate-900">{freelancerName}</h2><p className="text-sm text-slate-500">{item.freelancer?.email||item.freelancer_id}</p></div>
            <p className="text-2xl font-extrabold tabular-nums text-slate-900">{item.currency} {Number(item.amount).toFixed(2)}</p>
          </div>
          <div className="mt-5 grid gap-4 rounded-xl bg-slate-50 p-4 text-sm md:grid-cols-2">
            <div><p className="font-bold text-slate-800">Payout destination snapshot</p><p className="mt-2 text-slate-600">{String(snapshot.method_type||"")} · {String(snapshot.provider_name||"")}</p><p className="text-slate-600">{String(snapshot.account_name||"")} · {String(snapshot.destination_reference||"")}</p><p className="text-slate-500">{String(snapshot.country_code||"")} · {String(snapshot.currency||"")}{snapshot.branch_name?" · "+String(snapshot.branch_name):""}</p></div>
            <div><p className="font-bold text-slate-800">Notes and accountability</p><p className="mt-2 text-slate-600">Freelancer: {item.freelancer_note||"—"}</p><p className="mt-1 text-slate-600">Admin: {item.admin_note||"—"}</p>{item.reviewer&&<p className="mt-2 text-xs text-slate-500">Reviewed by: {item.reviewer.full_name||item.reviewer.email}</p>}{item.payer&&<p className="mt-1 text-xs text-slate-500">Transfer recorded by: {item.payer.full_name||item.payer.email}</p>}</div>
          </div>
          {item.status==="pending"||item.status==="approved"?<div className="mt-5 space-y-3">
            <textarea value={notes[item.id]??item.admin_note??""} onChange={e=>setNotes(current=>({...current,[item.id]:e.target.value}))} rows={2} maxLength={1000} placeholder="Admin note (optional)" className="w-full rounded-xl border border-slate-200 p-3 text-sm"/>
            <div className="flex flex-wrap gap-2">{item.status==="pending"?<><button disabled={busy===item.id} onClick={()=>decide(item,"approve")} className="rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">Approve request</button><button disabled={busy===item.id} onClick={()=>decide(item,"reject")} className="rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-bold text-rose-700 disabled:opacity-50">Reject and release earnings</button></>:<button disabled={busy===item.id} onClick={()=>decide(item,"paid")} className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">Confirm external transfer and mark paid</button>}</div>
          </div>:<p className="mt-4 text-xs text-slate-500">{item.status==="paid"?"Paid "+(item.paid_at?new Date(item.paid_at).toLocaleString():""):"Rejected "+(item.reviewed_at?new Date(item.reviewed_at).toLocaleString():"")}</p>}
        </article>;
      })}</div>}
    </div>
  </main>;
}
