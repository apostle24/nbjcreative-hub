"use client";

import { useState } from "react";

type Props = { title: string; task: string; context: string; onUse: (draft: string) => void; useLabel?: string };

export default function NBJWritingAssistant({ title, task, context, onUse, useLabel = "Use this draft" }: Props) {
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function generate() {
    setBusy(true); setError(""); setDraft("");
    try {
      const response = await fetch("/api/intelligence", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "writing", message: task, context }) });
      const data = await response.json();
      if (!response.ok || typeof data.answer !== "string") throw new Error(data.error || "The writing assistant is temporarily unavailable.");
      setDraft(data.answer);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not create a draft. Please try again."); }
    finally { setBusy(false); }
  }
  return <section className="md:col-span-2 rounded-xl border border-teal-200 bg-teal-50/60 p-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-bold text-teal-900">{title}</p><p className="mt-1 text-xs text-slate-600">When you generate, the context you provide is sent to the AI provider. Avoid including sensitive details. Drafts are not saved, published or sent automatically.</p></div><button type="button" onClick={generate} disabled={busy} className="rounded-lg bg-teal-800 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">{busy ? "Preparing draft…" : draft ? "Generate another draft" : "Draft with NBJ Intelligence"}</button></div>
    {error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}
    {draft && <div className="mt-4"><textarea readOnly rows={9} value={draft} className="w-full rounded-lg border border-teal-200 bg-white p-3 text-sm text-slate-800"/><button type="button" onClick={() => onUse(draft)} className="mt-2 rounded-lg border border-teal-800 bg-white px-4 py-2 text-sm font-bold text-teal-900">{useLabel}</button></div>}
  </section>;
}
