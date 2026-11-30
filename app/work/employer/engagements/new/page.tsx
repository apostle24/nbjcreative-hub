"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";

type Milestone = { title: string; description: string; amount: string; dueDate: string };

function formatCurrency(amount: number, currency: string) {
  try { return new Intl.NumberFormat("en", { style: "currency", currency }).format(amount); }
  catch { return `${currency} ${amount.toFixed(2)}`; }
}

export default function NewEngagementOfferPage() {
  const [applicationId, setApplicationId] = useState("");
  const [title, setTitle] = useState("");
  const [scopeOfWork, setScopeOfWork] = useState("");
  const [currency, setCurrency] = useState("GHS");
  const [terms, setTerms] = useState("");
  const [startDate, setStartDate] = useState("");
  const [targetCompletionDate, setTargetCompletionDate] = useState("");
  const [milestones, setMilestones] = useState<Milestone[]>([{ title: "Project delivery", description: "", amount: "", dueDate: "" }]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("applicationId") || "";
    setApplicationId(id);
  }, []);

  const total = useMemo(() => milestones.reduce((sum, item) => sum + (Number(item.amount) || 0), 0), [milestones]);
  function updateMilestone(index: number, key: keyof Milestone, value: string) {
    setMilestones(current => current.map((item, i) => i === index ? { ...item, [key]: value } : item));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/work/employer/engagements", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ applicationId, title, scopeOfWork, currency, totalAmount: Number(total.toFixed(2)), terms, startDate, targetCompletionDate, milestones })
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || "Could not create the engagement offer.");
      setNotice("The engagement offer has been sent to the candidate.");
      window.location.assign("/work/employer/applications");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create the engagement offer.");
    } finally {
      setBusy(false);
    }
  }

  if (!applicationId) return <main className="min-h-screen bg-[#F5F7F8] p-8 text-center text-sm text-slate-600">A valid accepted application is required. <Link className="font-bold text-teal-700" href="/work/employer/applications">Return to applications</Link></main>;

  return <main className="min-h-screen bg-[#F5F7F8] px-5 py-10"><div className="mx-auto max-w-3xl">
    <Link href="/work/employer/applications" className="inline-flex items-center gap-2 text-sm font-semibold text-teal-700"><ArrowLeft size={16}/> Back to applications</Link>
    <p className="mt-7 text-xs font-bold uppercase tracking-[.2em] text-teal-700">NBJ Work · Paid-work engagement</p>
    <h1 className="mt-2 text-3xl font-extrabold text-slate-900">Prepare an engagement offer</h1>
    <p className="mt-2 text-sm leading-6 text-slate-600">Set out the work, agreed amount and deliverables for this accepted candidate. The candidate must accept before the engagement begins.</p>
    <form onSubmit={submit} className="mt-7 space-y-5">
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="font-extrabold text-slate-900">Engagement details</h2>
        <label className="mt-4 block text-sm font-semibold text-slate-700">Engagement title<input required minLength={3} maxLength={180} value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Website redesign and delivery" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"/></label>
        <label className="mt-4 block text-sm font-semibold text-slate-700">Scope of work<textarea required minLength={20} maxLength={10000} rows={6} value={scopeOfWork} onChange={e=>setScopeOfWork(e.target.value)} placeholder="Describe the work, expected outputs, responsibilities and acceptance criteria..." className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"/></label>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <label className="text-sm font-semibold text-slate-700">Currency<select value={currency} onChange={e=>setCurrency(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-3">{["GHS","NGN","KES","ZAR","USD"].map(c=><option key={c}>{c}</option>)}</select><span className="mt-1 block text-xs font-normal text-slate-500">Choose a supported Paystack currency. Availability depends on your merchant account country and enabled currencies.</span></label>
          <label className="text-sm font-semibold text-slate-700">Start date<input type="date" value={startDate} onChange={e=>setStartDate(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3"/></label>
          <label className="text-sm font-semibold text-slate-700">Target completion<input type="date" value={targetCompletionDate} onChange={e=>setTargetCompletionDate(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3"/></label>
        </div>
        <label className="mt-4 block text-sm font-semibold text-slate-700">Additional terms (optional)<textarea rows={4} maxLength={10000} value={terms} onChange={e=>setTerms(e.target.value)} placeholder="Communication expectations, working hours, ownership, confidentiality or other agreed terms..." className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"/></label>
      </section>
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-extrabold text-slate-900">Milestones and amounts</h2><p className="mt-1 text-xs text-slate-500">The milestone amounts add up to the total engagement value.</p></div><button type="button" onClick={()=>setMilestones(items=>[...items,{title:"",description:"",amount:"",dueDate:""}])} disabled={milestones.length>=20} className="inline-flex items-center gap-1 rounded-lg border border-teal-200 px-3 py-2 text-xs font-bold text-teal-800 disabled:opacity-40"><Plus size={14}/> Add milestone</button></div>
        <div className="mt-5 space-y-4">{milestones.map((item,index)=><div key={index} className="rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between"><p className="text-sm font-bold text-slate-800">Milestone {index+1}</p>{milestones.length>1&&<button type="button" onClick={()=>setMilestones(items=>items.filter((_,i)=>i!==index))} aria-label="Remove milestone" className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"><Trash2 size={16}/></button>}</div>
          <label className="mt-3 block text-sm font-semibold text-slate-700">Deliverable title<input required minLength={3} maxLength={180} value={item.title} onChange={e=>updateMilestone(index,"title",e.target.value)} className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2.5"/></label>
          <label className="mt-3 block text-sm font-semibold text-slate-700">Description<textarea rows={2} maxLength={5000} value={item.description} onChange={e=>updateMilestone(index,"description",e.target.value)} className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2.5"/></label>
          <div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-sm font-semibold text-slate-700">Amount ({currency})<input required type="number" min="0.01" step="0.01" value={item.amount} onChange={e=>updateMilestone(index,"amount",e.target.value)} className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2.5"/></label><label className="text-sm font-semibold text-slate-700">Due date<input type="date" value={item.dueDate} onChange={e=>updateMilestone(index,"dueDate",e.target.value)} className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2.5"/></label></div>
        </div>)}</div>
        <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4"><span className="text-sm font-bold text-slate-600">Total engagement value</span><span className="text-xl font-extrabold text-slate-900">{formatCurrency(total,currency)}</span></div>
      </section>
      <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-900">This offer records the agreed scope and milestone values. It does not collect, hold or guarantee payment. Payment processing and any applicable platform fees will be handled through a separate, verified payment flow.</p>
      {error&&<p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</p>}
      {notice&&<p role="status" className="rounded-xl bg-teal-50 p-4 text-sm text-teal-800">{notice}</p>}
      <button disabled={busy||total<=0||milestones.some(m=>!m.amount||Number(m.amount)<=0)} className="rounded-xl bg-slate-900 px-6 py-3.5 text-sm font-bold text-white hover:bg-teal-700 disabled:opacity-50">{busy?"Sending offer...":"Send engagement offer"}</button>
    </form>
  </div></main>;
}
