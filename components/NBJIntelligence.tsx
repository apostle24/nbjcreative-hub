"use client";
import { useState, type FormEvent } from "react";
import { usePathname } from "next/navigation";

function messageContent(source: string) {
  return source.split("\n").map((line, index) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={index} style={{ height: 7 }} />;
    const numbered = trimmed.match(/^(\d+)[.)]\s+(.*)$/);
    const bullet = trimmed.match(/^[-*]\s+(.*)$/);
    const value = numbered?.[2] ?? bullet?.[1] ?? trimmed;
    const parts = value.split(/(\*\*[^*]+\*\*)/g).map((part, partIndex) =>
      part.startsWith("**") && part.endsWith("**")
        ? <strong key={partIndex}>{part.slice(2, -2)}</strong>
        : part
    );
    if (numbered) return <div key={index} style={{ display: "flex", gap: 8, margin: "4px 0" }}><span>{numbered[1]}.</span><span>{parts}</span></div>;
    if (bullet) return <div key={index} style={{ display: "flex", gap: 8, margin: "4px 0" }}><span>•</span><span>{parts}</span></div>;
    if (trimmed.startsWith("# ")) return <h3 key={index} style={{ fontSize: 16, fontWeight: 700, margin: "8px 0 4px" }}>{trimmed.slice(2)}</h3>;
    return <p key={index} style={{ margin: "4px 0" }}>{parts}</p>;
  });
}

const generalSuggestions = [
  { label: "Marketplace", prompt: "Explain how buyers and sellers use Marketplace, including physical products, digital downloads and online services." },
  { label: "Vendor Centre", prompt: "Guide me through setting up my store and publishing my first product." },
  { label: "Academy", prompt: "Explain how learners and instructors use NBJ Academy, and help me plan a course." },
  { label: "Work", prompt: "Explain how candidates and employers use NBJ Work, including profiles and applications." },
  { label: "Business", prompt: "Explain NBJ Business and Discover Business, and how a business can build its presence." },
  { label: "Help me write", prompt: "Help me create something for NBJCreative Hub. Ask what I am working on and help me produce a strong draft." }
];

function contextualSuggestions(pathname: string) {
  if (pathname.startsWith("/marketplace") || pathname.startsWith("/products/") || pathname.startsWith("/stores/")) return [
    { label: "Choose a product", prompt: "Help me decide what to look for in this Marketplace section. Ask about my needs and budget, then help me compare options I describe. Do not claim to see live product listings." },
    { label: "Understand a listing", prompt: "Explain what I should check before buying a physical product, digital download or online service on NBJCreative Hub." }
  ];
  if (pathname.startsWith("/vendor")) return [
    { label: "Improve my listing", prompt: "Help me make my product or service listing clearer and more useful to buyers. Ask me for the title, type and facts you need." },
    { label: "Seller next steps", prompt: "Guide me through the seller journey from store setup to listings, orders, service delivery and payout requests. Do not claim to access my account." }
  ];
  if (pathname.startsWith("/academy/course/") || pathname.startsWith("/account/learning")) return [
    { label: "Make a study plan", prompt: "Help me create a realistic study plan for my Academy course. Ask for the course topic, available study time and learning goal." },
    { label: "Understand a lesson", prompt: "Help me understand a lesson topic, explain it step by step and give me a practical exercise. Ask me to share the lesson topic." }
  ];
  if (pathname.startsWith("/academy")) return [
    { label: "Plan a course", prompt: "Help me plan a practical course for NBJ Academy, including learning outcomes, sections, lessons and assessments." },
    { label: "Choose a learning path", prompt: "Help me identify skills to learn and build a practical learning path. Ask about my goal and current experience." }
  ];
  if (pathname.startsWith("/work")) return [
    { label: "Improve my CV", prompt: "Help me improve my CV for the kinds of opportunities I want. Ask me to share the relevant experience and skills, and do not invent qualifications." },
    { label: "Prepare an application", prompt: "Help me prepare a strong, truthful job or freelance application using the opportunity details and my actual experience." }
  ];
  if (pathname.startsWith("/business-opportunities") || pathname.startsWith("/business")) return [
    { label: "Grow my business", prompt: "Help me identify practical next steps to improve my business presence and find relevant opportunities on NBJCreative Hub." },
    { label: "Prepare a proposal", prompt: "Help me prepare a clear business proposal or partnership message using facts I provide. Do not invent credentials or commitments." }
  ];
  return [];
}

export default function NBJIntelligence() {
  const pathname = usePathname() || "/";
  const suggestions = [...contextualSuggestions(pathname), ...generalSuggestions];
  const [open,setOpen]=useState(false);
  const [message,setMessage]=useState("");
  const [messages,setMessages]=useState<{role:string;text:string;private?:boolean}[]>([]);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  async function send(e?:FormEvent, preset?:string) {
    e?.preventDefault();
    const question=(preset ?? message).trim();
    if(busy||!question) return;
    setBusy(true); setError("");
    try {
      const response=await fetch("/api/intelligence",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({message:question,mode:"chat",pageContext:pathname,history:messages.filter(m=>!m.private).slice(-6).map(m=>({role:m.role==="You"?"user":"assistant",content:m.text.slice(0,1600)}))})});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error||"Unable to answer.");
      setMessages(old=>[...old,{role:"You",text:question},{role:"NBJ Intelligence",text:data.answer}]);
      setMessage("");
    } catch(e){setError(e instanceof Error?e.message:"Unable to answer.");}
    finally{setBusy(false);}
  }
  async function showPrivateSummary(kind: "learning" | "orders" | "work" | "vendor" | "business") {
    if (busy) return;
    const learning = kind === "learning";
    const label = learning ? "learning" : kind === "work" ? "application" : kind === "vendor" ? "vendor" : kind === "business" ? "business" : "order";
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/intelligence/" + kind, { method: "POST", cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load your " + label + " summary.");
      setMessages(old => [...old, { role: "You", text: "Show my private " + label + " summary.", private: true }, { role: "NBJ Intelligence", text: data.answer, private: true }]);
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to load your " + label + " summary."); }
    finally { setBusy(false); }
  }
  return <aside style={{position:"fixed",bottom:"24px",right:"24px",zIndex:9999,width:"min(420px,calc(100vw - 32px))",fontFamily:"system-ui,sans-serif",colorScheme:"light"}}>
    {open&&<section id="nbj-chat" aria-label="NBJ Intelligence" style={{background:"#ffffff",color:"#172033",border:"2px solid #0f766e",borderRadius:16,padding:16,boxShadow:"0 8px 30px #0004",marginBottom:12,maxHeight:"75vh",overflowY:"auto"}}>
      <h2 style={{fontSize:22,fontWeight:700,margin:"0 0 5px"}}>NBJ Intelligence</h2>
      <p style={{fontSize:13,lineHeight:1.5,margin:"0 0 10px"}}>Your guide and creative partner across Marketplace, Vendor Centre, Academy, Work and Business. Ask questions, plan your next step or get help creating content.</p>
      <p style={{fontSize:11,color:"#475569",margin:"0 0 12px"}}>Current area: {pathname}. General chat may be sent to the AI provider. Private learning, order, application, vendor and business summaries are read directly from your account and are not sent to the provider; chat history is kept only for this open session.</p>
      <div style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:12}}>{suggestions.map(item=><button key={item.label} type="button" disabled={busy} onClick={()=>void send(undefined,item.prompt)} style={{padding:"7px 10px",border:"1px solid #0f766e",borderRadius:18,background:"#f0fdfa",color:"#115e59",fontSize:12,fontWeight:650,cursor:"pointer"}}>{item.label}</button>)}</div>
      <button type="button" disabled={busy} onClick={()=>void showPrivateSummary("learning")} style={{margin:"0 0 8px",padding:"8px 12px",border:"1px solid #0f766e",borderRadius:8,background:"#ffffff",color:"#115e59",fontSize:12,fontWeight:650}}>Show my private learning summary</button>
      <button type="button" disabled={busy} onClick={()=>void showPrivateSummary("orders")} style={{margin:"0 0 8px 8px",padding:"8px 12px",border:"1px solid #0f766e",borderRadius:8,background:"#ffffff",color:"#115e59",fontSize:12,fontWeight:650}}>Show my private order summary</button>
      <button type="button" disabled={busy} onClick={()=>void showPrivateSummary("work")} style={{margin:"0 0 8px 8px",padding:"8px 12px",border:"1px solid #0f766e",borderRadius:8,background:"#ffffff",color:"#115e59",fontSize:12,fontWeight:650}}>Show my private application summary</button>
      <button type="button" disabled={busy} onClick={()=>void showPrivateSummary("vendor")} style={{margin:"0 0 8px 8px",padding:"8px 12px",border:"1px solid #0f766e",borderRadius:8,background:"#ffffff",color:"#115e59",fontSize:12,fontWeight:650}}>Show my private vendor summary</button>
      <button type="button" disabled={busy} onClick={()=>void showPrivateSummary("business")} style={{margin:"0 0 8px 8px",padding:"8px 12px",border:"1px solid #0f766e",borderRadius:8,background:"#ffffff",color:"#115e59",fontSize:12,fontWeight:650}}>Show my private business summary</button>
      {messages.map((m,i)=><div key={i} style={{margin:"12px 0",padding:12,background:m.role==="You"?"#e6f4f1":"#f1f5f9",borderRadius:8,fontSize:14,lineHeight:1.55,overflowWrap:"anywhere"}}><strong>{m.role}</strong><div style={{marginTop:5}}>{messageContent(m.text)}</div></div>)}
      {busy&&<p role="status" style={{fontSize:13,color:"#475569"}}>Thinking through your question…</p>}
      {error&&<p role="alert" style={{color:"#b91c1c",fontWeight:600}}>{error}</p>}
      <form onSubmit={send}><label htmlFor="nbj-ai-message" style={{display:"block",fontWeight:700,margin:"12px 0 6px"}}>Your question</label><textarea id="nbj-ai-message" placeholder="What would you like help with?" value={message} onChange={e=>setMessage(e.target.value)} maxLength={1000} style={{display:"block",boxSizing:"border-box",width:"100%",minHeight:80,padding:12,border:"2px solid #475569",borderRadius:8,background:"#ffffff",color:"#172033",fontSize:16}}/><button type="submit" disabled={busy||!message.trim()} style={{marginTop:10,minHeight:44,padding:"12px 24px",border:"2px solid #0f766e",borderRadius:8,background:"#0f766e",color:"#ffffff",fontSize:16,fontWeight:700,opacity:busy?0.65:1}}>{busy?"Thinking…":"Ask NBJ Intelligence"}</button></form>
    </section>}
    <button type="button" aria-expanded={open} aria-controls="nbj-chat" onClick={()=>setOpen(!open)} style={{display:"block",marginLeft:"auto",minHeight:48,padding:"14px 22px",border:"2px solid #ffffff",borderRadius:30,background:"#0f766e",color:"#ffffff",fontSize:16,fontWeight:700,boxShadow:"0 4px 16px #0006",cursor:"pointer"}}>{open?"Close chat":"NBJ Intelligence"}</button>
  </aside>;
}
