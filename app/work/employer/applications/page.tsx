"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type CandidateSnapshot = { fullName: string; professionalHeadline: string | null; professionalSummary: string | null; location: string | null; country: string | null; skills: string[]; experienceYears: number | null; education: string | null; certifications: string | null; websiteUrl: string | null; linkedinUrl: string | null; portfolioUrl: string | null };

type EngagementMilestone = { id:string; title:string; description:string|null; amount:number|string; sequence:number; due_date:string|null; status:string; submission_note:string|null; submission_url:string|null; revision_note:string|null; payment?:{status:string;reference:string}|null; };
type EngagementSummary = { id:string; application_id:string; title:string; currency:string; total_amount:number|string; status:string; milestones:EngagementMilestone[] };
type Application = {
  id: string; job_id: string; applicant_id: string; cover_letter: string;
  status: string; employer_note: string | null; quality_score: number | null;
  interview_at: string | null; created_at: string; resume_storage_path: string | null; resume_file_name: string | null;
  job: { title: string; slug: string } | null;
};

function formatCurrency(amount: number | string, currency: string) {
  const value = Number(amount);
  try { return new Intl.NumberFormat("en", { style: "currency", currency: currency.trim().toUpperCase() }).format(value); }
  catch { return `${currency || ""} ${Number.isFinite(value) ? value.toFixed(2) : "0.00"}`.trim(); }
}

const statuses = [
  ["viewed","Viewed"],["shortlisted","Shortlisted"],["interviewing","Interview"],["accepted","Accepted"],["rejected","Rejected"]
];

export default function EmployerApplicationsPage() {
  const [loading,setLoading] = useState(true);
  const [applications,setApplications] = useState<Application[]>([]);
  const [filter,setFilter] = useState("all");
  const [drafts,setDrafts] = useState<Record<string,{status:string;note:string;score:string;interviewAt:string}>>({});
  const [busy,setBusy] = useState("");
  const [cvBusy,setCvBusy] = useState("");
  const [candidateProfiles,setCandidateProfiles] = useState<Record<string,CandidateSnapshot | null>>({});
  const [engagementStatuses,setEngagementStatuses] = useState<Record<string,EngagementSummary>>({});
  const [revisionDrafts,setRevisionDrafts] = useState<Record<string,string>>({});
  const [milestoneBusy,setMilestoneBusy] = useState("");
  const [profileBusy,setProfileBusy] = useState("");
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");
  const [employerName,setEmployerName] = useState("");
  const [accountEmail,setAccountEmail] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/work/employer/applications", { cache: "no-store" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.ok) {
        throw new Error(result.error || "We couldn't load employer applications.");
      }

      setAccountEmail(result.accountEmail || "");
      setEmployerName(result.employer?.company_name || "");
      if (!result.employer) {
        setApplications([]);
        setEngagementStatuses({});
        setDrafts({});
        setError(result.accountEmail
          ? `The signed-in account (${result.accountEmail}) does not own an NBJ Work employer profile. Sign in with the account that owns the employer workspace.`
          : "This signed-in account does not own an NBJ Work employer profile.");
        setLoading(false);
        return;
      }

      const mapped = (result.applications || []) as Application[];
      setApplications(mapped);

      const supabase = createClient();
      if (mapped.length > 0) {
        const { data: engagementRows, error: engagementError } = await supabase
          .from("work_engagements")
          .select("id,application_id,title,currency,total_amount,status,work_engagement_milestones(id,title,description,amount,sequence,due_date,status,submission_note,submission_url,revision_note,work_milestone_payments(status,reference))")
          .in("application_id", mapped.map(a => a.id))
          .order("sequence", { foreignTable: "work_engagement_milestones", ascending: true });
        if (engagementError) console.error("Could not load paid-work engagement summaries:", engagementError);
        const normalizedEngagements = (engagementRows || []).map((item: any) => ({
          ...item,
          milestones: (item.work_engagement_milestones || []).map((milestone: any) => ({
            ...milestone,
            payment: Array.isArray(milestone.work_milestone_payments)
              ? milestone.work_milestone_payments[0] ?? null
              : milestone.work_milestone_payments ?? null
          }))
        }));
        setEngagementStatuses(Object.fromEntries(normalizedEngagements.map((item: any) => [item.application_id, item as EngagementSummary])));
      } else {
        setEngagementStatuses({});
      }

      setDrafts(Object.fromEntries(mapped.map(a => [a.id, {
        status: a.status === "submitted" ? "viewed" : a.status,
        note: a.employer_note ?? "",
        score: a.quality_score?.toString() ?? "",
        interviewAt: a.interview_at ? new Date(a.interview_at).toISOString().slice(0, 16) : ""
      }])));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "We couldn't load employer applications.");
      setApplications([]);
    }
    setLoading(false);
  }

  useEffect(()=>{load();},[]);

  async function save(applicationId:string){
    const draft=drafts[applicationId];if(!draft)return;
    setBusy(applicationId);setError("");setNotice("");
    const response=await fetch("/api/work/employer/applications/review",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
      applicationId,status:draft.status,employerNote:draft.note,qualityScore:draft.score||null,
      interviewAt:draft.status==="interviewing"?draft.interviewAt:null
    })});
    const result=await response.json().catch(()=>({}));
    if(!response.ok||!result.ok)setError(result.error||"We couldn't save this review.");
    else {setNotice("Application review saved.");await load();}
    setBusy("");
  }

  async function verifyMilestonePayment(reference:string, milestoneId:string) {
    setMilestoneBusy(milestoneId); setError(""); setNotice("");
    try {
      const response = await fetch("/api/work/payments/paystack/verify", {
        method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({reference})
      });
      const result = await response.json().catch(()=>({}));
      if (!response.ok || !result.ok) throw new Error(result.error || "Payment is not confirmed yet.");
      setNotice("Milestone payment confirmed.");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not verify milestone payment."); }
    finally { setMilestoneBusy(""); }
  }

  async function payMilestone(milestoneId:string) {
    if (!window.confirm("Open Paystack to pay this milestone before the freelancer begins work?")) return;
    setMilestoneBusy(milestoneId); setError(""); setNotice("");
    try {
      const response = await fetch("/api/work/employer/engagements/milestones/pay", {
        method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({milestoneId})
      });
      const result = await response.json().catch(()=>({}));
      if (!response.ok || !result.authorizationUrl) throw new Error(result.error || "Could not start milestone payment.");
      window.location.assign(result.authorizationUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start milestone payment.");
      setMilestoneBusy("");
    }
  }

  async function reviewMilestone(milestoneId:string, decision:"approve"|"request_revision") {
    const revisionNote = (revisionDrafts[milestoneId] || "").trim();
    if (decision === "request_revision" && revisionNote.length < 5) { setError("Please explain the changes requested before sending this back."); return; }
    const prompt = decision === "approve" ? "Approve this milestone submission?" : "Request revisions to this milestone?";
    if (!window.confirm(prompt)) return;
    setMilestoneBusy(milestoneId); setError(""); setNotice("");
    try {
      const response = await fetch("/api/work/employer/engagements/milestones/review", {
        method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({milestoneId,decision,revisionNote})
      });
      const result = await response.json().catch(()=>({}));
      if (!response.ok || !result.ok) throw new Error(result.error || "Could not review this milestone.");
      setNotice(decision === "approve" ? "Milestone approved." : "Revision request sent to the candidate.");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not review this milestone."); }
    finally { setMilestoneBusy(""); }
  }

  async function loadCandidateProfile(applicationId:string){
    setProfileBusy(applicationId);setError("");
    try{
      const response=await fetch("/api/work/employer/applications/candidate-profile",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({applicationId})});
      const result=await response.json().catch(()=>({}));
      if(!response.ok||!result.ok){setError(result.error||"Could not load the candidate profile.");}
      else setCandidateProfiles(current=>({...current,[applicationId]:result.profile??null}));
    }catch{setError("Could not load the candidate profile. Please try again.");}
    setProfileBusy("");
  }

  async function openCv(applicationId:string){
    const popup=window.open("about:blank","_blank");
    if(!popup){setError("Allow pop-ups for this site to open candidate CVs.");return;}
    setCvBusy(applicationId);setError("");
    try{
      const response=await fetch("/api/work/employer/applications/cv",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({applicationId})});
      const result=await response.json().catch(()=>({}));
      if(!response.ok||!result.ok){popup.close();setError(result.error||"Could not open this CV.");}
      else popup.location.href=result.url;
    }catch{popup.close();setError("Could not open this CV. Please try again.");}
    setCvBusy("");
  }

  function exportApplications(){
    const rows=[["Opportunity","Applicant reference","Application status","Received","Interview date","Quality score","Cover letter","Private employer notes"],...visible.map(a=>[a.job?.title??"Opportunity",a.applicant_id.slice(0,8),a.status,new Date(a.created_at).toISOString(),a.interview_at?new Date(a.interview_at).toISOString():"",a.quality_score?.toString()??"",a.cover_letter??"",a.employer_note??""] )];
    const csv=rows.map(row=>row.map(value=>'"'+String(value).replace(/"/g,'""')+'"').join(",")).join("\\r\\n");
    const blob=new Blob(["\\uFEFF",csv],{type:"text/csv;charset=utf-8;"});
    const url=URL.createObjectURL(blob);const link=document.createElement("a");
    link.href=url;link.download="nbj-work-applications-"+new Date().toISOString().slice(0,10)+".csv";
    document.body.appendChild(link);link.click();link.remove();URL.revokeObjectURL(url);
  }

  const visible=filter==="all"?applications:applications.filter(a=>a.status===filter);
  if(loading)return <main className="min-h-screen grid place-items-center bg-[#F5F7F8] text-sm text-slate-500">Loading applications...</main>;

  return <main className="min-h-screen bg-[#F5F7F8] px-5 py-10"><div className="mx-auto max-w-5xl">
    <Link href="/work" className="text-lg font-extrabold text-slate-900">NBJCreative <span className="text-teal-700">Hub</span></Link>
    <div className="mt-8 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.2em] text-teal-700">NBJ Work · Employer workspace</p><h1 className="mt-2 text-3xl font-extrabold text-slate-900">Applications & hiring</h1><p className="mt-2 text-sm text-slate-600">Review candidate responses, assess quality and manage hiring decisions.</p>
      {employerName&&<p className="mt-2 text-xs font-semibold text-slate-600">Managing applications for <span className="text-slate-900">{employerName}</span>{accountEmail&&<span className="ml-2 font-normal text-slate-500">· Signed in as {accountEmail}</span>}</p>}</div><Link href="/work/employer/jobs" className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700">Manage opportunities</Link></div>
    <div className="mt-7 flex flex-wrap items-center justify-between gap-3"><div className="flex flex-wrap gap-2">{["all","submitted","viewed","shortlisted","interviewing","accepted","rejected"].map(s=><button key={s} onClick={()=>setFilter(s)} className={"rounded-full px-4 py-2 text-xs font-bold capitalize "+(filter===s?"bg-slate-900 text-white":"border border-slate-200 bg-white text-slate-600")}>{s==="all"?"All":s}</button>)}</div><button type="button" onClick={exportApplications} disabled={visible.length===0} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">Export visible applications (CSV)</button></div>
    {error&&<p role="alert" className="mt-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</p>}
    {notice&&<p role="status" className="mt-5 rounded-xl bg-teal-50 p-4 text-sm text-teal-800">{notice}</p>}
    <section className="mt-5 space-y-4">{visible.length===0?<div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">No applications in this view yet. Applications submitted to your NBJ Work listings will appear here.</div>:visible.map(a=><article key={a.id} className="rounded-2xl border border-slate-200 bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-extrabold text-slate-900">{a.job?.title??"Opportunity"}</h2><p className="mt-1 text-xs text-slate-500">Applicant reference: {a.applicant_id.slice(0,8)} · Received {new Date(a.created_at).toLocaleString()}</p><span className="mt-3 inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-bold capitalize text-slate-700">{a.status}</span></div><div className="flex flex-wrap items-center gap-3"><Link href={a.job?"/work/"+a.job.slug:"/work"} className="text-xs font-bold text-teal-700 hover:underline">View listing</Link><Link href={"/work/messages?applicationId="+a.id} className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-bold text-teal-800 hover:bg-teal-100">Message applicant</Link>{a.status==="accepted"&&!engagementStatuses[a.id]&&<Link href={"/work/employer/engagements/new?applicationId="+a.id} className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-teal-700">Create paid-work offer</Link>}{a.status==="accepted"&&engagementStatuses[a.id]&&<span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold capitalize text-slate-700">Offer: {engagementStatuses[a.id].status}</span>}</div></div>
      {engagementStatuses[a.id]&&<section className="mt-5 rounded-xl border border-teal-200 bg-teal-50/50 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-teal-800">Paid-work engagement</p><h3 className="mt-1 font-extrabold text-slate-900">{engagementStatuses[a.id].title}</h3><p className="mt-1 text-sm font-bold text-slate-700">{formatCurrency(engagementStatuses[a.id].total_amount, engagementStatuses[a.id].currency)}</p></div><span className="rounded-full bg-white px-3 py-1 text-xs font-bold capitalize text-slate-700">{engagementStatuses[a.id].status}</span></div>
        <div className="mt-4 space-y-3">{engagementStatuses[a.id].milestones.map(m=><div key={m.id} className="rounded-lg bg-white p-3">
          <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-sm font-bold text-slate-800">{m.sequence}. {m.title}</p>{m.description&&<p className="mt-1 text-xs text-slate-500">{m.description}</p>}</div><span className="text-xs font-bold capitalize text-teal-800">{m.status.replaceAll("_"," ")}</span></div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-500">Milestone payment: <strong className="capitalize">{m.payment?.status || "not paid"}</strong></span>
            {engagementStatuses[a.id].status==="accepted" && (!m.payment?.status || m.payment.status==="failed") && <button type="button" onClick={()=>payMilestone(m.id)} disabled={milestoneBusy===m.id} className="rounded-lg bg-teal-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{milestoneBusy===m.id?"Opening Paystack...":"Pay milestone with Paystack"}</button>}
            {m.payment?.status==="pending" && <span className="text-xs font-semibold text-amber-700">Payment initiated — complete checkout or contact support before retrying.</span>}
            {m.payment?.status==="paid" && <span className="text-xs font-semibold text-emerald-700">Payment confirmed</span>}
          </div>
          {m.submission_note&&<p className="mt-3 whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{m.submission_note}</p>}
          {m.submission_url&&<a href={m.submission_url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs font-bold text-teal-700 underline">Open candidate deliverable ↗</a>}
          {m.status==="submitted"&&<div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
            <label className="block text-xs font-semibold text-slate-700">Feedback (required when requesting changes)<textarea rows={2} maxLength={5000} value={revisionDrafts[m.id]??""} onChange={e=>setRevisionDrafts(current=>({...current,[m.id]:e.target.value}))} placeholder="Explain what needs to be revised..." className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5"/></label>
            <div className="flex flex-wrap gap-2"><button type="button" onClick={()=>reviewMilestone(m.id,"approve")} disabled={milestoneBusy===m.id} className="rounded-lg bg-teal-700 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">{milestoneBusy===m.id?"Saving...":"Approve milestone"}</button><button type="button" onClick={()=>reviewMilestone(m.id,"request_revision")} disabled={milestoneBusy===m.id || (revisionDrafts[m.id]??"").trim().length<5} className="rounded-lg border border-amber-200 bg-white px-4 py-2.5 text-xs font-bold text-amber-800 disabled:opacity-50">Request revision</button></div>
          </div>}
          {m.revision_note&&<p className="mt-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-900"><strong>Last revision request:</strong> {m.revision_note}</p>}
        </div>)}</div>
        {engagementStatuses[a.id].status==="completed"&&<p className="mt-3 text-xs font-semibold text-emerald-800">All engagement milestones have been approved.</p>}
        <p className="mt-3 text-xs text-slate-500">Milestone approval records delivery acceptance only; it does not confirm payment.</p>
      </section>}
      <div className="mt-5 rounded-xl bg-slate-50 p-4"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Applicant's response</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{a.cover_letter}</p></div>
      <div className="mt-4">
        <button type="button" onClick={()=>loadCandidateProfile(a.id)} disabled={profileBusy===a.id} className="min-h-11 rounded-lg border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-bold text-teal-800 hover:bg-teal-100 disabled:opacity-60">{profileBusy===a.id?"Loading profile...":candidateProfiles[a.id]?"Refresh candidate profile":"View candidate professional profile"}</button>
        {Object.prototype.hasOwnProperty.call(candidateProfiles,a.id)&&<div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
          {candidateProfiles[a.id]?<><div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-extrabold text-slate-900">{candidateProfiles[a.id]!.fullName}</h3><p className="mt-1 text-sm font-semibold text-teal-800">{candidateProfiles[a.id]!.professionalHeadline||"NBJ Work candidate"}</p></div>{candidateProfiles[a.id]!.experienceYears!==null&&<span className="text-xs text-slate-500">{candidateProfiles[a.id]!.experienceYears} years' experience</span>}</div>
            {candidateProfiles[a.id]!.professionalSummary&&<p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">{candidateProfiles[a.id]!.professionalSummary}</p>}
            {(candidateProfiles[a.id]!.location||candidateProfiles[a.id]!.country)&&<p className="mt-3 text-xs text-slate-500">{[candidateProfiles[a.id]!.location,candidateProfiles[a.id]!.country].filter(Boolean).join(", ")}</p>}
            {candidateProfiles[a.id]!.skills.length>0&&<div className="mt-3 flex flex-wrap gap-2">{candidateProfiles[a.id]!.skills.map(skill=><span key={skill} className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-700 ring-1 ring-slate-200">{skill}</span>)}</div>}
            {candidateProfiles[a.id]!.education&&<p className="mt-3 text-sm text-slate-600"><strong>Education:</strong> {candidateProfiles[a.id]!.education}</p>}
            {candidateProfiles[a.id]!.certifications&&<p className="mt-2 text-sm text-slate-600"><strong>Certifications:</strong> {candidateProfiles[a.id]!.certifications}</p>}
            <div className="mt-3 flex flex-wrap gap-3 text-xs font-bold text-teal-800">{candidateProfiles[a.id]!.portfolioUrl&&<a href={candidateProfiles[a.id]!.portfolioUrl ?? undefined} target="_blank" rel="noreferrer">Portfolio ↗</a>}{candidateProfiles[a.id]!.linkedinUrl&&<a href={candidateProfiles[a.id]!.linkedinUrl ?? undefined} target="_blank" rel="noreferrer">LinkedIn ↗</a>}{candidateProfiles[a.id]!.websiteUrl&&<a href={candidateProfiles[a.id]!.websiteUrl ?? undefined} target="_blank" rel="noreferrer">Website ↗</a>}</div>
          </>:<p className="text-sm text-slate-600">This candidate has not completed a professional profile yet. You can still review the application and attached CV.</p>}
        </div>}
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4"><div><p className="text-xs font-bold uppercase tracking-wide text-slate-500">CV attachment</p><p className="mt-1 text-sm font-semibold text-slate-700">{a.resume_file_name||"No CV attached"}</p></div>{a.resume_storage_path&&<button type="button" onClick={()=>openCv(a.id)} disabled={cvBusy===a.id} className="rounded-lg bg-teal-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-60">{cvBusy===a.id?"Preparing CV...":"Open candidate CV"}</button>}</div>
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <label className="text-sm font-semibold text-slate-700">Hiring decision<select value={drafts[a.id]?.status??a.status} onChange={e=>setDrafts(p=>({...p,[a.id]:{...p[a.id],status:e.target.value}}))} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-3">{statuses.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
        <label className="text-sm font-semibold text-slate-700">Application quality (1–5)<select value={drafts[a.id]?.score??""} onChange={e=>setDrafts(p=>({...p,[a.id]:{...p[a.id],score:e.target.value}}))} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-3"><option value="">Not rated</option>{[1,2,3,4,5].map(n=><option key={n} value={n}>{n} – {["","Needs improvement","Fair","Good","Very good","Excellent"][n]}</option>)}</select></label>
        {drafts[a.id]?.status==="interviewing"&&<label className="text-sm font-semibold text-slate-700 md:col-span-2">Interview date and time<input type="datetime-local" required value={drafts[a.id]?.interviewAt??""} onChange={e=>setDrafts(p=>({...p,[a.id]:{...p[a.id],interviewAt:e.target.value}}))} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3"/></label>}
        <label className="text-sm font-semibold text-slate-700 md:col-span-2">Private employer notes<textarea rows={3} maxLength={2000} value={drafts[a.id]?.note??""} onChange={e=>setDrafts(p=>({...p,[a.id]:{...p[a.id],note:e.target.value}}))} placeholder="Record strengths, concerns or interview feedback. Only your employer team can see this." className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"/></label>
      </div>
      <button onClick={()=>save(a.id)} disabled={busy===a.id} className="mt-4 rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white hover:bg-teal-700 disabled:opacity-60">{busy===a.id?"Saving...":"Save hiring review"}</button>
    </article>)}</section>
    <div className="mt-8"><Link href="/work/employer" className="text-sm font-semibold text-teal-700 hover:underline">← Employer profile</Link></div>
  </div></main>;
}
