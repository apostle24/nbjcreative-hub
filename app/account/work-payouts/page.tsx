"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

type Balance={currency:string;available:number;requested:number;paid:number};
type Method={method_type:string;country_code:string;currency:string;provider_name:string;account_name:string;destination_masked:string};
type RequestRow={id:string;amount:number|string;currency:string;status:string;freelancer_note:string|null;admin_note:string|null;requested_at:string;reviewed_at:string|null;paid_at:string|null;payout_method_snapshot:Record<string,unknown>};

export default function WorkPayoutsPage(){
  const [balances,setBalances]=useState<Balance[]>([]);
  const [method,setMethod]=useState<Method|null>(null);
  const [requests,setRequests]=useState<RequestRow[]>([]);
  const [currency,setCurrency]=useState("");
  const [note,setNote]=useState("");
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const selected=useMemo(()=>balances.find(item=>item.currency===currency),[balances,currency]);
  const matches=Boolean(method&&selected&&method.currency.toUpperCase()===currency.toUpperCase());

  const load=useCallback(async()=>{
    setLoading(true);setError("");
    const response=await fetch("/api/work/freelancer/payouts",{cache:"no-store"});
    const result=await response.json();
    if(!response.ok)throw new Error(result.error||"Could not load Work payouts.");
    const nextBalances=(result.balances??[]) as Balance[];
    setBalances(nextBalances);setMethod(result.method??null);setRequests(result.requests??[]);
    setCurrency(current=>current||nextBalances.find(item=>item.available>0)?.currency||nextBalances[0]?.currency||"");
    setLoading(false);
  },[]);
  useEffect(()=>{load().catch(e=>{setError(e instanceof Error?e.message:"Could not load Work payouts.");setLoading(false);});},[load]);

  async function requestPayout(){
    if(!selected||selected.available<=0)return;
    if(!method){setError("Save a payout destination before requesting a Work payout.");return;}
    if(!matches){setError("Your saved payout destination currency must match the selected earnings currency.");return;}
    setSaving(true);setError("");setNotice("");
    try{
      const response=await fetch("/api/work/freelancer/payouts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({currency,note})});
      const result=await response.json();
      if(!response.ok)throw new Error(result.error||"Could not submit payout request.");
      setNotice("Your full available "+currency+" Work balance has been submitted for review.");
      setNote("");await load();
    }catch(e){setError(e instanceof Error?e.message:"Could not submit payout request.");setLoading(false);}
    finally{setSaving(false);}
  }

  return <main className="min-h-screen bg-[#F5F7F8]"><div className="mx-auto max-w-5xl px-5 py-10">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-teal-700">NBJ Work · Earnings</p><h1 className="mt-2 text-3xl font-extrabold text-slate-900">Freelancer payouts</h1><p className="mt-2 text-sm text-slate-600">Track approved milestone earnings and request a transfer to your saved destination.</p></div><div className="flex gap-3"><Link href="/account/work-applications" className="text-sm font-bold text-teal-700 hover:underline">My Work</Link><Link href="/account/work-payout-details" className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700">Payout details</Link></div></div>
    {error&&<p role="alert" className="mt-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</p>}
    {notice&&<p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-700">{notice}</p>}
    {loading?<p className="mt-8 text-sm text-slate-500">Loading your earnings...</p>:<>
      {!method?<div className="mt-7 rounded-2xl border border-amber-200 bg-amber-50 p-5"><p className="font-bold text-amber-900">Payout destination not configured</p><p className="mt-1 text-sm text-amber-800">Save your bank or mobile-money destination before requesting a withdrawal.</p><Link href="/account/work-payout-details" className="mt-3 inline-flex font-bold text-amber-900 underline">Add payout details</Link></div>:<div className="mt-7 rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm font-bold text-slate-800">Saved payout destination</p><p className="mt-1 text-sm text-slate-600">{method.method_type==="bank"?"Bank account":"Mobile money"} · {method.provider_name}</p><p className="text-sm text-slate-600">{method.account_name} · {method.destination_masked}</p><p className="text-xs text-slate-500">{method.country_code} · {method.currency}</p></div>}
      <section className="mt-7 rounded-2xl border border-slate-200 bg-white p-5 md:p-6"><h2 className="text-lg font-extrabold text-slate-900">Available Work earnings</h2>
        {balances.length===0?<p className="mt-3 text-sm text-slate-500">You do not have any milestone earnings recorded yet. Earnings become available after an employer approves a paid milestone.</p>:<div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{balances.map(item=><button key={item.currency} onClick={()=>setCurrency(item.currency)} className={"rounded-xl border p-4 text-left "+(currency===item.currency?"border-teal-600 bg-teal-50":"border-slate-200 bg-white")}><p className="text-xs font-bold text-slate-500">{item.currency}</p><p className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900">{item.available.toFixed(2)}</p><p className="mt-1 text-xs text-slate-500">Available to request</p><p className="mt-2 text-xs text-slate-500">Requested {item.requested.toFixed(2)} · Paid {item.paid.toFixed(2)}</p></button>)}</div>}
        {selected&&selected.available>0&&<div className="mt-6 rounded-xl bg-slate-50 p-4"><p className="font-bold text-slate-800">Request {currency} {selected.available.toFixed(2)}</p><p className="mt-1 text-xs leading-5 text-slate-500">The initial Work payout process requests your full available balance in the selected currency. Partial withdrawals are not enabled.</p>{method&&!matches&&<p className="mt-2 text-sm font-semibold text-amber-800">Your saved payout destination is {method.currency}; update it to {currency} before requesting this balance.</p>}<label className="mt-4 block text-sm font-semibold text-slate-700">Note for the administrator (optional)<textarea value={note} onChange={e=>setNote(e.target.value)} maxLength={1000} rows={2} className="mt-2 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm"/></label><button onClick={requestPayout} disabled={saving||!method||!matches} className="mt-4 rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{saving?"Submitting...":"Request full available balance"}</button></div>}
      </section>
      <section className="mt-7 rounded-2xl border border-slate-200 bg-white p-5 md:p-6"><h2 className="text-lg font-extrabold text-slate-900">Payout request history</h2>{requests.length===0?<p className="mt-3 text-sm text-slate-500">No payout requests yet.</p>:<div className="mt-4 divide-y divide-slate-100">{requests.map(item=><div key={item.id} className="py-4"><div className="flex flex-wrap justify-between gap-2"><p className="font-bold text-slate-800">{item.currency} {Number(item.amount).toFixed(2)}</p><span className="text-xs font-bold uppercase text-teal-700">{item.status}</span></div><p className="mt-1 text-xs text-slate-500">Requested {new Date(item.requested_at).toLocaleString()}{item.paid_at?" · Paid "+new Date(item.paid_at).toLocaleString():""}</p>{item.admin_note&&<p className="mt-2 text-sm text-slate-600">Administrator note: {item.admin_note}</p>}</div>)}</div>}</section>
      <p className="mt-5 text-xs leading-5 text-slate-500">Payout requests are reviewed by NBJ administrators. Transfers are made outside the platform; a request is not marked paid until an administrator confirms the transfer. No automatic bank transfer is currently performed.</p>
    </>}
  </div></main>;
}
