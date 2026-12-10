"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, BriefcaseBusiness, CalendarDays, CheckCircle2, Clock3, RefreshCw, Search } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type EngagementMilestone = { id:string; title:string; description:string|null; amount:number|string; sequence:number; due_date:string|null; status:string; submission_note:string|null; submission_url:string|null; revision_note:string|null; submitted_at:string|null; payment?:{status:string}|null; };
function formatCurrency(amount: number | string, currency: string) {
  const value = Number(amount);
  const code = String(currency || "").trim().toUpperCase();
  try { return new Intl.NumberFormat("en", { style: "currency", currency: code }).format(value); }
  catch { return `${code} ${Number.isFinite(value) ? value.toFixed(2) : "0.00"}`.trim(); }
}

type Engagement = { id:string; application_id:string; title:string; scope_of_work:string; currency:string; total_amount:number|string; terms:string|null; start_date:string|null; target_completion_date:string|null; status:string; offered_at:string; milestones:EngagementMilestone[]; };

type WorkEarning = { id:string; amount:number|string; currency:string; status:string; created_at:string; };

type Application = {
  id: string;
  job_id: string;
  cover_letter: string;
  status: "submitted" | "viewed" | "shortlisted" | "interviewing" | "accepted" | "rejected" | "withdrawn";
  quality_score: number | null;
  interview_at: string | null;
  created_at: string;
  updated_at: string;
  job: {
    title: string;
    slug: string;
    opportunity_type: string;
    workplace_type: string;
    location: string | null;
    country: string | null;
    employer: { company_name: string; company_slug: string } | null;
  } | null;
};

const stages = ["submitted", "viewed", "shortlisted", "interviewing", "accepted"] as const;

function statusLabel(status: string) {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function statusStyle(status: string) {
  if (status === "accepted") return "bg-emerald-50 text-emerald-700";
  if (status === "rejected") return "bg-rose-50 text-rose-700";
  if (status === "interviewing" || status === "shortlisted") return "bg-teal-50 text-teal-800";
  if (status === "withdrawn") return "bg-slate-100 text-slate-600";
  return "bg-amber-50 text-amber-700";
}

export default function WorkApplicationsPage() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [withdrawingId, setWithdrawingId] = useState("");
  const [engagements, setEngagements] = useState<Engagement[]>([]);
  const [workEarnings, setWorkEarnings] = useState<WorkEarning[]>([]);
  const [respondingId, setRespondingId] = useState("");
  const [milestoneDrafts, setMilestoneDrafts] = useState<Record<string,{note:string;url:string}>>({});
  const [milestoneBusy, setMilestoneBusy] = useState("");

  async function loadApplications() {
    setLoading(true);
    setError("");
    try {
      const supabase = createClient();
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        window.location.assign("/account?next=" + encodeURIComponent("/account/work-applications"));
        return;
      }
      const { data: earningRows, error: earningError } = await supabase.from("work_freelancer_earnings")
        .select("id,amount,currency,status,created_at").eq("freelancer_id", user.id).order("created_at", { ascending: false });
      if (earningError) throw earningError;
      setWorkEarnings((earningRows || []) as WorkEarning[]);
      const { data, error: queryError } = await supabase
        .from("work_job_applications")
        .select("id,job_id,cover_letter,status,quality_score,interview_at,created_at,updated_at,job:work_job_posts(title,slug,opportunity_type,workplace_type,location,country,employer:work_employer_profiles(company_name,company_slug))")
        .eq("applicant_id", user.id)
        .order("created_at", { ascending: false });
      if (queryError) throw queryError;
      setApplications((data || []) as unknown as Application[]);
      const applicationIds = (data || []).map((item: any) => item.id);
      if (applicationIds.length) {
        const { data: offers, error: offersError } = await supabase.from("work_engagements")
          .select("id,application_id,title,scope_of_work,currency,total_amount,terms,start_date,target_completion_date,status,offered_at,work_engagement_milestones(id,title,description,amount,sequence,due_date,status,submission_note,submission_url,revision_note,submitted_at,work_milestone_payments(status))")
          .in("application_id", applicationIds).order("sequence", { foreignTable: "work_engagement_milestones", ascending: true });
        if (offersError) throw offersError;
        setEngagements((offers || []) as unknown as Engagement[]);
      } else setEngagements([]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load your applications.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadApplications(); }, []);

  async function withdrawApplication(application: Application) {
    if (!window.confirm("Withdraw your application for " + (application.job?.title || "this opportunity") + "? The employer will be notified.")) return;
    setWithdrawingId(application.id);
    setError("");
    try {
      const response = await fetch("/api/work/candidate/applications/withdraw", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ applicationId: application.id })
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || "Could not withdraw this application.");
      await loadApplications();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not withdraw this application.");
    } finally {
      setWithdrawingId("");
    }
  }

  async function respondToOffer(engagement: Engagement, decision: "accepted" | "declined") {
    const message = decision === "accepted" ? "Accept this engagement offer?" : "Decline this engagement offer?";
    if (!window.confirm(message)) return;
    setRespondingId(engagement.id); setError("");
    try {
      const response = await fetch("/api/work/candidate/engagements/respond", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ engagementId: engagement.id, decision }) });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || "Could not save your response.");
      await loadApplications();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save your response."); }
    finally { setRespondingId(""); }
  }

  async function submitMilestone(milestone: EngagementMilestone) {
    const draft = milestoneDrafts[milestone.id] || { note: "", url: "" };
    if (!window.confirm("Submit this milestone for employer review?")) return;
    setMilestoneBusy(milestone.id); setError("");
    try {
      const response = await fetch("/api/work/candidate/engagements/milestones/submit", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ milestoneId: milestone.id, submissionNote: draft.note, submissionUrl: draft.url })
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || "Could not submit this milestone.");
      await loadApplications();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not submit this milestone.");
    } finally { setMilestoneBusy(""); }
  }

  const earningsByCurrency = useMemo(() => {
    const totals = new Map<string,number>();
    for (const earning of workEarnings) {
      if (earning.status === "available") totals.set(earning.currency.trim(), (totals.get(earning.currency.trim()) || 0) + Number(earning.amount));
    }
    return Array.from(totals.entries());
  }, [workEarnings]);

  const visible = useMemo(() => applications.filter(app => {
    const matchesStatus = filter === "all" || app.status === filter;
    const term = query.trim().toLowerCase();
    const matchesSearch = !term || (app.job?.title || "").toLowerCase().includes(term) ||
      (app.job?.employer?.company_name || "").toLowerCase().includes(term);
    return matchesStatus && matchesSearch;
  }), [applications, filter, query]);

  function tracker(status: Application["status"]) {
    if (status === "rejected" || status === "withdrawn") return null;
    const current = stages.indexOf(status as typeof stages[number]);
    return <div className="mt-5 grid grid-cols-5 gap-1" aria-label={"Application progress: " + status}>
      {stages.map((stage, index) => <div key={stage} className="min-w-0">
        <div className={"h-1.5 rounded-full " + (index <= current ? "bg-teal-600" : "bg-slate-200")}/>
        <p className={"mt-2 text-[10px] capitalize " + (index <= current ? "font-bold text-teal-800" : "text-slate-400")}>{stage}</p>
      </div>)}
    </div>;
  }

  return <main className="min-h-screen bg-[#F5F7F8]">
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5">
        <Link href="/" className="text-lg font-extrabold text-slate-900">NBJCreative <span className="text-teal-700">Hub</span></Link>
        <Link href="/account" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-teal-700"><ArrowLeft size={15}/> Account</Link>
      </div>
    </header>
    <div className="mx-auto max-w-5xl px-5 py-10 md:py-14">
      <p className="text-xs font-bold uppercase tracking-[.2em] text-teal-700">NBJ Work · Candidate workspace</p>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div><h1 className="text-3xl font-extrabold tracking-tight text-slate-900 md:text-4xl">My applications</h1><p className="mt-2 max-w-2xl text-sm text-slate-600">Track your opportunities, follow hiring progress and keep interview details in one place.</p></div>
        <button onClick={loadApplications} disabled={loading} className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-600 hover:border-teal-600 disabled:opacity-50"><RefreshCw size={15}/> Refresh</button>
      </div>

      <div className="mt-5"><Link href="/account/work-payouts" className="inline-flex rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-teal-700 hover:border-teal-600">Work earnings & payout settings →</Link></div>
      {earningsByCurrency.length > 0 && <section className="mt-7 rounded-2xl border border-emerald-200 bg-white p-5">
        <p className="text-xs font-bold uppercase tracking-wide text-emerald-800">NBJ Work · Freelancer earnings</p>
        <h2 className="mt-1 text-lg font-extrabold text-slate-900">Earned from approved milestones</h2>
        <div className="mt-3 flex flex-wrap gap-4">{earningsByCurrency.map(([currency,amount])=><div key={currency} className="rounded-xl bg-emerald-50 px-4 py-3">
          <p className="text-xs font-semibold text-emerald-800">{currency}</p>
          <p className="mt-1 text-xl font-extrabold text-emerald-950">{formatCurrency(amount, currency)}</p>
        </div>)}</div>
        <p className="mt-3 text-xs text-slate-500">These amounts are recorded only after the employer approves a milestone that has been paid. Use Work earnings & payout settings to save a payout destination and request a transfer.</p>
      </section>}
      {error && <p role="alert" className="mt-6 rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</p>}

      {!loading && applications.length > 0 && <div className="mt-7 space-y-3">
        <div className="relative"><Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search by opportunity or organisation" className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-sm outline-none focus:border-teal-600"/></div>
        <div className="flex flex-wrap gap-2">{["all","submitted","viewed","shortlisted","interviewing","accepted","rejected","withdrawn"].map(value => <button key={value} onClick={() => setFilter(value)} className={"rounded-full px-4 py-2 text-xs font-bold capitalize " + (filter === value ? "bg-slate-900 text-white" : "border border-slate-200 bg-white text-slate-600 hover:border-teal-600")}>{value === "all" ? "All applications" : value}</button>)}</div>
      </div>}

      {loading && <div className="mt-8 rounded-2xl bg-white p-10 text-center text-sm text-slate-500">Loading your applications...</div>}
      {!loading && !error && applications.length === 0 && <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-10 text-center">
        <BriefcaseBusiness className="mx-auto text-teal-700" size={36}/>
        <h2 className="mt-4 text-xl font-extrabold text-slate-900">No applications yet</h2>
        <p className="mt-2 text-sm text-slate-600">When you apply to a job, freelance project, internship or volunteer opportunity on NBJ Work, it will appear here.</p>
        <Link href="/work" className="mt-6 inline-flex rounded-full bg-slate-900 px-6 py-3 text-sm font-bold text-white hover:bg-teal-700">Explore opportunities</Link>
      </section>}
      {!loading && !error && applications.length > 0 && visible.length === 0 && <div className="mt-6 rounded-2xl bg-white p-8 text-center text-sm text-slate-500">No applications match your search.</div>}

      <div className="mt-6 space-y-4">
        {visible.map(app => <article key={app.id} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <Link href={app.job?.slug ? "/work/" + app.job.slug : "/work"} className="text-lg font-extrabold text-slate-900 hover:text-teal-700">{app.job?.title || "Opportunity no longer available"}</Link>
              <p className="mt-1 text-sm font-semibold text-slate-600">{app.job?.employer?.company_name || "Organisation"}</p>
              <p className="mt-2 text-xs capitalize text-slate-500">{(app.job?.opportunity_type || "opportunity").replaceAll("_"," ")} · {(app.job?.workplace_type || "workplace").replaceAll("_"," ")} · {[app.job?.location,app.job?.country].filter(Boolean).join(", ") || "Location not specified"}</p>
            </div>
            <span className={"rounded-full px-3 py-1.5 text-xs font-bold " + statusStyle(app.status)}>{statusLabel(app.status)}</span>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3"><Link href={"/work/messages?applicationId="+app.id} className="inline-flex rounded-lg border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-bold text-teal-800 hover:bg-teal-100">Message employer</Link>{["submitted","viewed","shortlisted","interviewing"].includes(app.status) && <button type="button" onClick={() => withdrawApplication(app)} disabled={withdrawingId === app.id} className="rounded-lg border border-rose-200 px-4 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50">{withdrawingId === app.id ? "Withdrawing..." : "Withdraw application"}</button>}</div>
          {tracker(app.status)}
          {app.status === "rejected" && <p className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">This application was not successful. You can continue exploring other opportunities on NBJ Work.</p>}
          {app.status === "accepted" && <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">Congratulations! The employer has marked your application as accepted. Check your email or contact the organisation for next steps.</p>}
          {app.status === "withdrawn" && <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">You withdrew this application.</p>}
          {engagements.filter(offer => offer.application_id === app.id).map(offer => <section key={offer.id} className="mt-5 rounded-xl border border-teal-200 bg-teal-50/60 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-teal-800">Paid-work engagement offer</p><h3 className="mt-1 text-base font-extrabold text-slate-900">{offer.title}</h3><p className="mt-1 text-sm font-bold text-slate-700">{formatCurrency(offer.total_amount, offer.currency)}</p></div><span className="rounded-full bg-white px-3 py-1 text-xs font-bold capitalize text-slate-700">{offer.status}</span></div>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">{offer.scope_of_work}</p>
            {offer.terms && <p className="mt-3 whitespace-pre-wrap text-xs leading-5 text-slate-600"><strong>Additional terms:</strong> {offer.terms}</p>}
            <div className="mt-4 space-y-3">{offer.milestones.map(m => <div key={m.id} className="rounded-lg bg-white p-3">
              <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-sm font-bold text-slate-800">{m.sequence}. {m.title}</p>{m.description && <p className="mt-1 text-xs text-slate-500">{m.description}</p>}{m.due_date && <p className="mt-1 text-xs text-slate-500">Due {new Date(m.due_date+"T00:00:00").toLocaleDateString()}</p>}</div><div className="text-right"><p className="text-sm font-bold text-slate-800">{formatCurrency(m.amount, offer.currency)}</p><span className="text-xs font-semibold capitalize text-teal-800">{m.status.replaceAll("_"," ")}</span></div></div>
              {m.submission_note && <p className="mt-3 whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{m.submission_note}</p>}
              {m.submission_url && <a href={m.submission_url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs font-bold text-teal-700 underline">Open submitted deliverable ↗</a>}
              {m.revision_note && <p className="mt-2 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-900"><strong>Employer requested changes:</strong> {m.revision_note}</p>}
              {offer.status === "accepted" && <p className={"mt-3 text-xs font-semibold " + (m.payment?.status === "paid" ? "text-emerald-700" : "text-amber-700")}>Milestone payment: {m.payment?.status === "paid" ? "confirmed — you may begin or submit this milestone" : "waiting for the employer to pay before work begins"}</p>}
              {offer.status === "accepted" && m.payment?.status === "paid" && ["planned","in_progress","revision_requested"].includes(m.status) && <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                <label className="block text-xs font-semibold text-slate-700">Submission summary<textarea rows={3} maxLength={10000} value={milestoneDrafts[m.id]?.note ?? ""} onChange={e=>setMilestoneDrafts(current=>({...current,[m.id]:{note:e.target.value,url:current[m.id]?.url??""}}))} placeholder="Describe the work completed and how it meets the milestone..." className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5"/></label>
                <label className="block text-xs font-semibold text-slate-700">Deliverable link (optional, HTTPS)<input type="url" value={milestoneDrafts[m.id]?.url ?? ""} onChange={e=>setMilestoneDrafts(current=>({...current,[m.id]:{note:current[m.id]?.note??"",url:e.target.value}}))} placeholder="https://" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5"/></label>
                <button type="button" onClick={()=>submitMilestone(m)} disabled={milestoneBusy===m.id || (milestoneDrafts[m.id]?.note??"").trim().length<10} className="rounded-lg bg-teal-700 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">{milestoneBusy===m.id?"Submitting...":"Submit milestone for review"}</button>
              </div>}
              {m.status === "submitted" && <p className="mt-3 text-xs font-semibold text-amber-800">Submitted — awaiting employer review.</p>}
              {m.status === "approved" && <p className="mt-3 text-xs font-semibold text-emerald-800">This milestone has been approved.</p>}
            </div>)}</div>
            {offer.status === "offered" && <div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={() => respondToOffer(offer,"accepted")} disabled={respondingId===offer.id} className="rounded-lg bg-teal-700 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">{respondingId===offer.id?"Saving...":"Accept offer"}</button><button type="button" onClick={() => respondToOffer(offer,"declined")} disabled={respondingId===offer.id} className="rounded-lg border border-rose-200 bg-white px-4 py-2.5 text-xs font-bold text-rose-700 disabled:opacity-50">Decline offer</button></div>}
            {offer.status === "accepted" && <p className="mt-3 text-xs font-semibold text-teal-900">You accepted this engagement. Each milestone is funded through Paystack before work begins; approved and paid milestones are recorded as your earnings.</p>}
          </section>)}
          {app.interview_at && <div className="mt-4 flex items-center gap-2 rounded-xl bg-teal-50 p-3 text-sm font-semibold text-teal-900"><CalendarDays size={17}/> Interview scheduled: {new Date(app.interview_at).toLocaleString()}</div>}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs text-slate-500">
            <span>Applied {new Date(app.created_at).toLocaleDateString()}</span>
            <span className="inline-flex items-center gap-1"><Clock3 size={13}/> Updated {new Date(app.updated_at).toLocaleDateString()}</span>
          </div>
        </article>)}
      </div>
      <p className="mt-8 text-center text-xs text-slate-400">Your cover letter and application details are visible only to you, the relevant employer and authorised administrators.</p>
    </div>
  </main>;
}
