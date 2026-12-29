"use client";
import { useState, type FormEvent } from "react";

export default function NBJIntelligence() {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(event: FormEvent) {
    event.preventDefault();
    if (busy || !message.trim()) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/intelligence", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to answer.");
      setAnswer(data.answer); setMessage("");
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to answer."); }
    finally { setBusy(false); }
  }
  return <aside className="fixed bottom-4 right-4 z-50 w-[min(24rem,calc(100vw-2rem))]">
    {open && <section aria-label="NBJ Intelligence" className="mb-2 rounded-xl border bg-white p-4 text-slate-900 shadow-xl">
      <h2 className="font-bold">NBJ Intelligence</h2>
      <p className="text-sm">Platform navigation help. Please do not share private information.</p>
      {answer && <p className="my-3 whitespace-pre-wrap text-sm" aria-live="polite">{answer}</p>}
      {error && <p role="alert" className="my-2 text-sm text-red-700">{error}</p>}
      <form onSubmit={send}><label htmlFor="nbj-ai-message" className="sr-only">Your question</label><textarea id="nbj-ai-message" className="mt-2 w-full rounded border p-2" value={message} onChange={e => setMessage(e.target.value)} maxLength={1000} /><button disabled={busy || !message.trim()} className="rounded bg-teal-700 px-4 py-2 text-white disabled:opacity-50">{busy ? "Thinking…" : "Ask"}</button></form>
    </section>}
    <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="ml-auto block rounded-full bg-teal-700 px-4 py-3 text-white shadow-lg">{open ? "Close" : "NBJ Intelligence"}</button>
  </aside>;
}
