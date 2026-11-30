"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    createClient().auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError || !data.session) setError("This reset link is invalid or has expired. Request a new password reset link.");
      else setReady(true);
    });
    return () => { active = false; };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password.length < 8) { setError("Use at least 8 characters for your password."); return; }
    if (password !== confirm) { setError("The passwords do not match."); return; }
    setBusy(true); setError(""); setMessage("");
    const { error: updateError } = await createClient().auth.updateUser({ password });
    if (updateError) setError("Your password could not be updated. Request a fresh reset link and try again.");
    else {
      setMessage("Your password has been changed. You can now sign in with your new password.");
      setPassword(""); setConfirm("");
    }
    setBusy(false);
  }

  return <main className="min-h-screen bg-mist px-5 py-14"><div className="mx-auto max-w-md">
    <Link href="/" className="text-xl font-extrabold tracking-tight text-ink">NBJCreative <span className="text-teal">Hub</span></Link>
    <section className="mt-9 rounded-3xl border border-slate-100 bg-white p-8 shadow-soft">
      <p className="eyebrow">Account security</p><h1 className="mt-3 text-3xl font-extrabold tracking-tight text-ink">Choose a new password</h1>
      <p className="mt-2 text-sm leading-6 text-slate-500">Create a new password for your NBJCreative Hub account.</p>
      {error && <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      {message && <p role="status" className="mt-5 rounded-xl bg-teal-50 p-3 text-sm text-teal-800">{message}</p>}
      {ready && !message && <form onSubmit={submit} className="mt-6 space-y-4">
        <label className="block text-sm font-semibold text-slate-700">New password<input required minLength={8} type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-teal"/></label>
        <label className="block text-sm font-semibold text-slate-700">Confirm new password<input required minLength={8} type="password" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-teal"/></label>
        <button disabled={busy} className="w-full rounded-xl bg-ink px-5 py-3.5 text-sm font-bold text-white hover:bg-teal disabled:opacity-50">{busy ? "Updating..." : "Update password"}</button>
      </form>}
      <Link href="/account" className="mt-6 inline-block text-sm font-semibold text-teal hover:underline">Back to sign in</Link>
    </section>
  </div></main>;
}
