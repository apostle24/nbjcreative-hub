"use client";
import { useState, type FormEvent } from "react";

export default function NBJIntelligence() {
  const [open,setOpen]=useState(false);
  const [message,setMessage]=useState("");
  const [messages,setMessages]=useState<{role:string;text:string}[]>([]);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  async function send(e:FormEvent) {
    e.preventDefault();
    if(busy||!message.trim()) return;
    const question=message.trim();
    setBusy(true); setError("");
    try {
      const response=await fetch("/api/intelligence",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({message:question,mode:"chat",history:messages.slice(-6).map(m=>({role:m.role==="You"?"user":"assistant",content:m.text.slice(0,1600)}))})});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error||"Unable to answer.");
      setMessages(old=>[...old,{role:"You",text:question},{role:"NBJ Intelligence",text:data.answer}]);
      setMessage("");
    } catch(e){setError(e instanceof Error?e.message:"Unable to answer.");}
    finally{setBusy(false);}
  }
  return <aside style={{position:"fixed",bottom:"24px",right:"24px",zIndex:9999,width:"min(400px,calc(100vw - 32px))",fontFamily:"system-ui,sans-serif",colorScheme:"light"}}>
    {open&&<section id="nbj-chat" aria-label="NBJ Intelligence" style={{background:"#ffffff",color:"#172033",border:"2px solid #0f766e",borderRadius:16,padding:16,boxShadow:"0 8px 30px #0004",marginBottom:12,maxHeight:"70vh",overflowY:"auto"}}>
      <h2 style={{fontSize:22,fontWeight:700,margin:"0 0 8px"}}>NBJ Intelligence</h2>
      <p>Ask about Marketplace, Vendor Centre, Academy, Work or Business. I can help you write and improve content. Please do not share private information. Recent messages may be sent to the AI provider; they are not saved as chat history.</p>
      {messages.map((m,i)=><div key={i} style={{margin:"12px 0",padding:12,background:m.role==="You"?"#e6f4f1":"#f1f5f9",borderRadius:8,whiteSpace:"pre-wrap"}}><strong>{m.role}</strong><p>{m.text}</p></div>)}
      {error&&<p role="alert" style={{color:"#b91c1c",fontWeight:600}}>{error}</p>}
      <form onSubmit={send}><label htmlFor="nbj-ai-message" style={{display:"block",fontWeight:700,margin:"12px 0 6px"}}>Your question</label><textarea id="nbj-ai-message" placeholder="Type your question here…" value={message} onChange={e=>setMessage(e.target.value)} maxLength={1000} style={{display:"block",boxSizing:"border-box",width:"100%",minHeight:80,padding:12,border:"2px solid #475569",borderRadius:8,background:"#ffffff",color:"#172033",fontSize:16}}/><button type="submit" disabled={busy||!message.trim()} style={{marginTop:10,padding:"12px 24px",border:"2px solid #0f766e",borderRadius:8,background:"#0f766e",color:"#ffffff",fontSize:16,fontWeight:700,opacity:busy?0.65:1}}>{busy?"Thinking…":"Ask"}</button></form>
    </section>}
    <button type="button" aria-expanded={open} aria-controls="nbj-chat" onClick={()=>setOpen(!open)} style={{display:"block",marginLeft:"auto",padding:"14px 22px",border:"2px solid #ffffff",borderRadius:30,background:"#0f766e",color:"#ffffff",fontSize:16,fontWeight:700,boxShadow:"0 4px 16px #0006",cursor:"pointer"}}>{open?"Close chat":"NBJ Intelligence"}</button>
  </aside>;
}
