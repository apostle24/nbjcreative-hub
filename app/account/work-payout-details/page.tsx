"use client";
import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";

type Method = {method_type:"bank"|"mobile_money";country_code:string;currency:string;provider_name:string;account_name:string;destination_masked:string;branch_name:string|null};

export default function WorkPayoutDetailsPage() {
  const [method,setMethod]=useState<Method|null>(null);
  const [form,setForm]=useState({method_type:"bank" as "bank"|"mobile_money",country_code:"GH",currency:"GHS",provider_name:"",account_name:"",destination_reference:"",branch_name:""});
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");

  useEffect(()=>{
    let active=true;
    fetch("/api/work/freelancer/payout-details",{cache:"no-store"}).then(async response=>{
      const result=await response.json();
      if(!response.ok)throw new Error(result.error||"Could not load payout details.");
      if(active&&result.method){
        setMethod(result.method);
        setForm(current=>({...current,method_type:result.method.method_type,country_code:result.method.country_code,currency:result.method.currency,provider_name:result.method.provider_name,account_name:result.method.account_name,branch_name:result.method.branch_name||""}));
      }
    }).catch(e=>{if(active)setError(e instanceof Error?e.message:"Could not load payout details.");}).finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[]);

  function change(key:keyof typeof form,value:string){setForm(current=>({...current,[key]:value}));}

  async function save(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setSaving(true);setError("");setNotice("");
    try{
      const response=await fetch("/api/work/freelancer/payout-details",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(form)});
      const result=await response.json();
      if(!response.ok)throw new Error(result.error||"Could not save payout details.");
      setMethod(result.method);setForm(current=>({...current,destination_reference:""}));
      setNotice("Work payout destination saved securely.");
    }catch(e){setError(e instanceof Error?e.message:"Could not save payout details.");}
    finally{setSaving(false);}
  }

  return <main className="min-h-screen bg-[#F5F7F8]"><div className="mx-auto max-w-2xl px-5 py-10">
    <Link href="/account/work-payouts" className="text-sm font-bold text-teal-700 hover:underline">← Back to Work payouts</Link>
    <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-6 md:p-8">
      <p className="text-xs font-bold uppercase tracking-[.18em] text-teal-700">NBJ Work · Earnings</p>
      <h1 className="mt-2 text-2xl font-extrabold text-slate-900">Payout destination</h1>
      <p className="mt-2 text-sm leading-6 text-slate-600">Save where approved Work earnings should be sent. Your saved destination currency must match the earnings currency you request. Transfers are made by the platform after review; saving details does not initiate a transfer.</p>
      {method&&<div className="mt-5 rounded-xl bg-slate-50 p-4 text-sm"><p className="font-bold text-slate-800">Current saved destination</p><p className="mt-1 text-slate-600">{method.method_type==="bank"?"Bank account":"Mobile money"} · {method.provider_name}</p><p className="text-slate-600">{method.account_name} · {method.destination_masked}</p><p className="text-xs text-slate-500">{method.country_code} · {method.currency}</p></div>}
      {loading?<p className="mt-5 text-sm text-slate-500">Loading payout destination...</p>:<form onSubmit={save} className="mt-6 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-semibold text-slate-700">Destination type<select value={form.method_type} onChange={e=>change("method_type",e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm"><option value="bank">Bank account</option><option value="mobile_money">Mobile money</option></select></label>
          <label className="block text-sm font-semibold text-slate-700">Provider / bank name<input required value={form.provider_name} onChange={e=>change("provider_name",e.target.value)} maxLength={100} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 text-sm" placeholder="Bank or mobile money network"/></label>
          <label className="block text-sm font-semibold text-slate-700">Country code<input required value={form.country_code} onChange={e=>change("country_code",e.target.value.toUpperCase())} maxLength={2} minLength={2} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 text-sm" placeholder="GH"/></label>
          <label className="block text-sm font-semibold text-slate-700">Payout currency<input required value={form.currency} onChange={e=>change("currency",e.target.value.toUpperCase())} maxLength={3} minLength={3} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 text-sm" placeholder="GHS"/></label>
        </div>
        <label className="block text-sm font-semibold text-slate-700">Account holder name<input required value={form.account_name} onChange={e=>change("account_name",e.target.value)} maxLength={120} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 text-sm"/></label>
        <label className="block text-sm font-semibold text-slate-700">Account number / mobile money number / IBAN<input required value={form.destination_reference} onChange={e=>change("destination_reference",e.target.value)} maxLength={64} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 text-sm" placeholder="Enter the full destination reference"/></label>
        <label className="block text-sm font-semibold text-slate-700">Branch or additional routing detail (optional)<input value={form.branch_name} onChange={e=>change("branch_name",e.target.value)} maxLength={120} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 text-sm"/></label>
        <p className="text-xs leading-5 text-slate-500">For security, the full destination reference is not displayed after saving. To change it later, enter the complete new reference again.</p>
        {error&&<p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
        {notice&&<p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p>}
        <button disabled={saving} className="rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{saving?"Saving...":method?"Update payout destination":"Save payout destination"}</button>
      </form>}
    </section>
  </div></main>;
}
