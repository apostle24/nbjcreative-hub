"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type Mode = "signin" | "signup" | "forgot";

export default function AccountPage() {
  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setMessage(""); setError("");
    const supabase = createClient();
    let destination = "/dashboard";
    if (typeof window !== "undefined") {
      const requested = new URLSearchParams(window.location.search).get("next");
      if (requested && requested.startsWith("/") && !requested.startsWith("//")) destination = requested;
    }

    if (mode === "forgot") {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: window.location.origin + "/account/reset-password"
      });
      if (resetError) setError("We couldn't send the reset email. Check the address and try again.");
      else setMessage("If an account exists for that email, a password reset link has been sent. Check your inbox and spam folder.");
    } else if (mode === "signup") {
      const { data, error: authError } = await supabase.auth.signUp({
        email: email.trim(), password, options: { data: { full_name: name.trim() }, emailRedirectTo: `${window.location.origin}/account` }
      });
      if (authError) setError(authError.message);
      else if (data.session) { window.location.assign(destination); return; }
      else setMessage("Your account has been created. Check your email for a confirmation link, then sign in to continue.");
    } else {
      const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (authError) setError("We couldn't sign you in. Check your email and password.");
      else { window.location.assign(destination); return; }
    }
    setBusy(false);
  }

  function changeMode(next: Mode) { setMode(next); setError(""); setMessage(""); }

  return <main className="min-h-screen bg-mist px-5 py-14">
    <div className="mx-auto max-w-md">
      <Link href="/" className="text-xl font-extrabold tracking-tight text-ink">NBJCreative <span className="text-teal">Hub</span></Link>
      <section className="mt-9 rounded-3xl border border-slate-100 bg-white p-8 shadow-soft">
        <p className="eyebrow">Your NBJCreative Hub account</p>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-ink">{mode === "signin" ? "Welcome back" : mode === "signup" ? "Create your account" : "Reset your password"}</h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">{mode === "signin" ? "Sign in to continue to your orders, learning, work and business." : mode === "signup" ? "One account connects you to every NBJCreative Hub workspace." : "Enter your account email and we'll send you a secure password reset link."}</p>
        {mode !== "forgot" && <div className="mt-6 grid grid-cols-2 rounded-full bg-mist p-1 text-sm font-bold">
          <button type="button" onClick={() => changeMode("signin")} className={mode === "signin" ? "rounded-full bg-white py-2.5 text-ink shadow-sm" : "py-2.5 text-slate-500"}>Sign in</button>
          <button type="button" onClick={() => changeMode("signup")} className={mode === "signup" ? "rounded-full bg-white py-2.5 text-ink shadow-sm" : "py-2.5 text-slate-500"}>Create account</button>
        </div>}
        <form onSubmit={submit} className="mt-6 space-y-4">
          {mode === "signup" && <label className="block text-sm font-semibold text-slate-700">Full name<input required value={name} onChange={e=>setName(e.target.value)} autoComplete="name" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-teal" placeholder="Your full name"/></label>}
          <label className="block text-sm font-semibold text-slate-700">Email address<input required type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-teal" placeholder="you@example.com"/></label>
          {mode !== "forgot" && <label className="block text-sm font-semibold text-slate-700">Password<input required type="password" minLength={8} value={password} onChange={e=>setPassword(e.target.value)} autoComplete={mode === "signin" ? "current-password" : "new-password"} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-teal" placeholder="At least 8 characters"/></label>}
          {mode === "signin" && <div className="text-right"><button type="button" onClick={() => changeMode("forgot")} className="text-sm font-semibold text-teal hover:underline">Forgot password?</button></div>}
          {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
          {message && <p role="status" className="rounded-xl bg-teal-50 p-3 text-sm leading-6 text-teal-800">{message}</p>}
          <button disabled={busy} className="w-full rounded-xl bg-ink px-5 py-3.5 text-sm font-bold text-white hover:bg-teal disabled:opacity-60">{busy ? "Please wait..." : mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Send reset link"}</button>
          {mode === "forgot" && <button type="button" onClick={() => changeMode("signin")} className="w-full text-sm font-semibold text-slate-500 hover:text-teal">Back to sign in</button>}
        </form>
      </section>
      <div className="mt-6 flex flex-wrap justify-center gap-x-4 gap-y-2 text-sm">
        <Link href="/help" className="font-semibold text-teal hover:underline">Help Centre</Link>
        <Link href="/account/profile" className="font-semibold text-teal hover:underline">Profile & settings</Link>
        <Link href="/account/notifications" className="font-semibold text-teal hover:underline">Notifications</Link>
        <Link href="/account/support" className="font-semibold text-teal hover:underline">Support tickets</Link>
        <Link href="/account/orders" className="font-semibold text-teal hover:underline">Orders & downloads</Link>
        <Link href="/account/work-applications" className="font-semibold text-teal hover:underline">Work applications</Link>
        <Link href="/account/work-profile" className="font-semibold text-teal hover:underline">Professional profile</Link>
        <Link href="/business" className="font-semibold text-teal hover:underline">Business workspace</Link>
      </div>
      <p className="mt-4 text-center text-xs text-slate-400"><Link href="/" className="text-teal hover:underline">Return to NBJCreative Hub</Link></p>
    </div>
  </main>;
}
