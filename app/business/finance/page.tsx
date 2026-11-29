"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type Transaction = {
  id: string;
  transaction_type: "income" | "expense";
  category: string;
  description: string;
  amount: number;
  currency: string;
  transaction_date: string;
  payment_method: string | null;
  reference: string | null;
  notes: string | null;
  status: "recorded" | "voided";
  created_at: string;
};

type Budget = {
  id: string;
  name: string;
  category: string;
  amount: number;
  currency: string;
  period: "monthly" | "quarterly" | "yearly" | "custom";
  start_date: string;
  end_date: string | null;
  notes: string | null;
  status: "active" | "archived";
};

const today = () => {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
};

function money(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(Number(amount || 0));
  } catch {
    return currency + " " + Number(amount || 0).toFixed(2);
  }
}

function budgetEndDate(start: string, period: Budget["period"]) {
  if (period === "custom") return null;
  const [year, month, day] = start.split("-").map(Number);
  const months = period === "monthly" ? 1 : period === "quarterly" ? 3 : 12;
  const end = new Date(Date.UTC(year, month - 1 + months, day));
  end.setUTCDate(end.getUTCDate() - 1);
  return [end.getUTCFullYear(), String(end.getUTCMonth() + 1).padStart(2, "0"), String(end.getUTCDate()).padStart(2, "0")].join("-");
}

function totalsByCurrency(rows: Transaction[], type: "income" | "expense") {
  return rows.filter(row => row.status === "recorded" && row.transaction_type === type)
    .reduce<Record<string, number>>((acc, row) => {
      acc[row.currency] = (acc[row.currency] || 0) + Number(row.amount);
      return acc;
    }, {});
}

export default function BusinessFinancePage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [workspaceId, setWorkspaceId] = useState("");
  const [canManage, setCanManage] = useState(true);
  const [businessName, setBusinessName] = useState("");
  const [defaultCurrency, setDefaultCurrency] = useState("GHS");
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [filterCurrency, setFilterCurrency] = useState("all");
  const [showVoided, setShowVoided] = useState(false);

  const [type, setType] = useState<"income" | "expense">("income");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("GHS");
  const [transactionDate, setTransactionDate] = useState(today());
  const [paymentMethod, setPaymentMethod] = useState("");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");

  const [budgetName, setBudgetName] = useState("");
  const [budgetCategory, setBudgetCategory] = useState("");
  const [budgetAmount, setBudgetAmount] = useState("");
  const [budgetCurrency, setBudgetCurrency] = useState("GHS");
  const [budgetPeriod, setBudgetPeriod] = useState<Budget["period"]>("monthly");
  const [budgetStart, setBudgetStart] = useState(today().slice(0, 7) + "-01");
  const [budgetEnd, setBudgetEnd] = useState("");
  const [budgetNotes, setBudgetNotes] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const supabase = createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      window.location.assign("/account?next=/business/finance");
      return;
    }
    let { data: workspace, error: workspaceError } = await supabase
      .from("business_workspaces").select("id,business_name,default_currency").eq("owner_id", user.id).maybeSingle();
    type WorkspaceRole = "owner" | "admin" | "manager" | "member";
    let role: WorkspaceRole = "owner";
    if (!workspace && !workspaceError) {
      const { data: membership, error: membershipError } = await supabase.from("business_workspace_members")
        .select("workspace_id,role").eq("user_id", user.id)
        .order("joined_at", { ascending: true }).limit(1).maybeSingle();
      if (membershipError) workspaceError = membershipError;
      else if (membership) {
        role = membership.role as WorkspaceRole;
        const { data: memberWorkspace, error: memberWorkspaceError } = await supabase.from("business_workspaces")
          .select("id,business_name,default_currency").eq("id", membership.workspace_id).maybeSingle();
        if (memberWorkspaceError) workspaceError = memberWorkspaceError;
        else workspace = memberWorkspace;
      }
    }
    if (workspaceError || !workspace) {
      setError(workspaceError?.message || "No business workspace was found. Create your NBJ Business workspace first.");
      setLoading(false);
      return;
    }
    setWorkspaceId(workspace.id);
    setCanManage(role !== "member");
    setBusinessName(workspace.business_name);
    setDefaultCurrency(workspace.default_currency || "GHS");
    setCurrency(workspace.default_currency || "GHS");
    setBudgetCurrency(workspace.default_currency || "GHS");

    const [transactionResult, budgetResult] = await Promise.all([
      supabase.from("business_financial_transactions")
        .select("id,transaction_type,category,description,amount,currency,transaction_date,payment_method,reference,notes,status,created_at")
        .eq("workspace_id", workspace.id)
        .order("transaction_date", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(500),
      supabase.from("business_budgets")
        .select("id,name,category,amount,currency,period,start_date,end_date,notes,status")
        .eq("workspace_id", workspace.id)
        .order("start_date", { ascending: false })
        .limit(200)
    ]);
    if (transactionResult.error) setError("Could not load financial transactions: " + transactionResult.error.message);
    else setTransactions((transactionResult.data || []) as Transaction[]);
    if (budgetResult.error) setError(current => current ? current + " Budgets: " + budgetResult.error.message : "Could not load budgets: " + budgetResult.error.message);
    else setBudgets((budgetResult.data || []) as Budget[]);
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const recorded = useMemo(() => transactions.filter(row => row.status === "recorded"), [transactions]);
  const incomeTotals = useMemo(() => totalsByCurrency(recorded, "income"), [recorded]);
  const expenseTotals = useMemo(() => totalsByCurrency(recorded, "expense"), [recorded]);
  const netTotals = useMemo(() => {
    const result: Record<string, number> = {};
    Object.keys({ ...incomeTotals, ...expenseTotals }).forEach(code => {
      result[code] = (incomeTotals[code] || 0) - (expenseTotals[code] || 0);
    });
    return result;
  }, [incomeTotals, expenseTotals]);
  const currencies = useMemo(() => Array.from(new Set(transactions.map(row => row.currency))).sort(), [transactions]);
  const visibleTransactions = transactions.filter(row =>
    (showVoided || row.status === "recorded") &&
    (filterType === "all" || row.transaction_type === filterType) &&
    (filterCurrency === "all" || row.currency === filterCurrency)
  );

  async function addTransaction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    const supabase = createClient();
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      setError("Enter an amount greater than zero.");
      setSaving(false);
      return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    const { error: insertError } = await supabase.from("business_financial_transactions").insert({
      workspace_id: workspaceId,
      transaction_type: type,
      category: category.trim(),
      description: description.trim(),
      amount: value,
      currency: currency.trim().toUpperCase(),
      transaction_date: transactionDate,
      payment_method: paymentMethod || null,
      reference: reference.trim() || null,
      notes: notes.trim() || null,
      created_by: user?.id
    });
    if (insertError) setError("The transaction could not be saved: " + insertError.message);
    else {
      setNotice("Financial transaction recorded.");
      setCategory(""); setDescription(""); setAmount(""); setPaymentMethod(""); setReference(""); setNotes("");
      await load();
    }
    setSaving(false);
  }

  async function addBudget(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    const value = Number(budgetAmount);
    if (!Number.isFinite(value) || value <= 0) {
      setError("Enter a budget amount greater than zero.");
      setSaving(false);
      return;
    }
    if (budgetPeriod === "custom" && !budgetEnd) {
      setError("Choose an end date for a custom budget period.");
      setSaving(false);
      return;
    }
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    const { error: insertError } = await supabase.from("business_budgets").insert({
      workspace_id: workspaceId,
      name: budgetName.trim(),
      category: budgetCategory.trim(),
      amount: value,
      currency: budgetCurrency.trim().toUpperCase(),
      period: budgetPeriod,
      start_date: budgetStart,
      end_date: budgetPeriod === "custom" ? budgetEnd : budgetEndDate(budgetStart, budgetPeriod),
      notes: budgetNotes.trim() || null,
      created_by: user?.id
    });
    if (insertError) setError("The budget could not be saved: " + insertError.message);
    else {
      setNotice("Budget created.");
      setBudgetName(""); setBudgetCategory(""); setBudgetAmount(""); setBudgetNotes("");
      await load();
    }
    setSaving(false);
  }

  async function voidTransaction(id: string) {
    if (!window.confirm("Void this transaction? It will remain in the record but no longer count in totals.")) return;
    setError(""); setNotice("");
    const supabase = createClient();
    const { error: updateError } = await supabase.from("business_financial_transactions")
      .update({ status: "voided", voided_at: new Date().toISOString() })
      .eq("id", id).eq("workspace_id", workspaceId).eq("status", "recorded");
    if (updateError) setError("The transaction could not be voided: " + updateError.message);
    else { setNotice("Transaction voided and retained in the audit history."); await load(); }
  }

  async function archiveBudget(id: string) {
    setError(""); setNotice("");
    const supabase = createClient();
    const { error: updateError } = await supabase.from("business_budgets")
      .update({ status: "archived" }).eq("id", id).eq("workspace_id", workspaceId).eq("status", "active");
    if (updateError) setError("The budget could not be archived: " + updateError.message);
    else { setNotice("Budget archived."); await load(); }
  }

  if (loading) return <main className="min-h-screen grid place-items-center bg-[#F5F7F8] text-sm text-slate-500">Loading business finance centre...</main>;

  const inputClass = "mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-900 outline-none focus:border-teal-600";
  const labelClass = "block text-sm font-semibold text-slate-700";

  return <main className="min-h-screen bg-[#F5F7F8] px-4 py-8 sm:px-6">
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/business" className="text-sm font-bold text-teal-700 hover:underline">← NBJ Business</Link>
        <div className="flex flex-wrap gap-4 text-sm font-semibold text-slate-600">
          <Link href="/business/enquiries" className="hover:text-teal-700">Enquiries</Link>
          <Link href="/vendor/orders" className="hover:text-teal-700">Sales & orders</Link>
          <Link href="/dashboard" className="hover:text-teal-700">Dashboard</Link>
        </div>
      </div>

      <header className="mt-6 rounded-3xl bg-slate-950 p-7 text-white sm:p-9">
        <p className="text-xs font-bold uppercase tracking-[.2em] text-teal-300">NBJ Business · Finance</p>
        <h1 className="mt-3 text-3xl font-extrabold sm:text-4xl">Business finance centre</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-300">{businessName} · Review income and expenses, manage budgets and understand your business cash position. Each currency is reported separately.</p>
        {!canManage && <p className="mt-3 rounded-xl bg-white/10 p-3 text-sm text-teal-100">View-only team access: you can review financial records and budgets, but cannot add, void or archive entries.</p>}
      </header>

      {error && <p role="alert" className="mt-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</p>}
      {notice && <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</p>}

      <section className="mt-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><h2 className="text-xl font-extrabold text-slate-900">Financial overview</h2><p className="mt-1 text-sm text-slate-500">Based on recorded entries, excluding voided transactions. No currencies are combined.</p></div>
          <button onClick={() => void load()} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:border-teal-600">Refresh figures</button>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {[
            { title: "Income recorded", values: incomeTotals },
            { title: "Expenses recorded", values: expenseTotals },
            { title: "Net recorded position", values: netTotals }
          ].map(card => <article key={card.title} className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-sm font-semibold text-slate-500">{card.title}</p>
            {Object.keys(card.values).length ? Object.entries(card.values).sort(([a],[b])=>a.localeCompare(b)).map(([code,value])=><p key={code} className="mt-3 text-xl font-extrabold text-slate-950">{money(value,code)} <span className="text-xs font-semibold text-slate-500">{code}</span></p>) : <p className="mt-3 text-sm text-slate-400">No entries yet</p>}
          </article>)}
        </div>
      </section>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        {canManage && <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="text-lg font-extrabold text-slate-900">Record a transaction</h2>
          <p className="mt-1 text-sm text-slate-500">Add business income or an expense. These are manual bookkeeping entries, separate from Marketplace order payments.</p>
          <form onSubmit={addTransaction} className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>Transaction type
              <select value={type} onChange={e=>setType(e.target.value as "income"|"expense")} className={inputClass}><option value="income">Income</option><option value="expense">Expense</option></select>
            </label>
            <label className={labelClass}>Category
              <input required maxLength={100} value={category} onChange={e=>setCategory(e.target.value)} className={inputClass} placeholder={type === "income" ? "e.g. Consulting" : "e.g. Transport"} />
            </label>
            <label className={labelClass + " sm:col-span-2"}>Description
              <input required minLength={1} maxLength={250} value={description} onChange={e=>setDescription(e.target.value)} className={inputClass} placeholder="What was this transaction for?" />
            </label>
            <label className={labelClass}>Amount
              <input required type="number" min="0.01" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)} className={inputClass} placeholder="0.00" />
            </label>
            <label className={labelClass}>Currency
              <input required minLength={3} maxLength={3} pattern="[A-Za-z]{3}" value={currency} onChange={e=>setCurrency(e.target.value.toUpperCase())} className={inputClass} placeholder={defaultCurrency} />
            </label>
            <label className={labelClass}>Transaction date
              <input required type="date" value={transactionDate} onChange={e=>setTransactionDate(e.target.value)} className={inputClass} />
            </label>
            <label className={labelClass}>Payment method
              <select value={paymentMethod} onChange={e=>setPaymentMethod(e.target.value)} className={inputClass}><option value="">Not specified</option><option value="cash">Cash</option><option value="bank_transfer">Bank transfer</option><option value="mobile_money">Mobile money</option><option value="card">Card</option><option value="other">Other</option></select>
            </label>
            <label className={labelClass + " sm:col-span-2"}>Reference (optional)
              <input maxLength={250} value={reference} onChange={e=>setReference(e.target.value)} className={inputClass} placeholder="Receipt, invoice or transaction reference" />
            </label>
            <label className={labelClass + " sm:col-span-2"}>Notes (optional)
              <textarea rows={2} maxLength={2000} value={notes} onChange={e=>setNotes(e.target.value)} className={inputClass} placeholder="Additional details" />
            </label>
            <button disabled={saving || !workspaceId} className="rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white hover:bg-teal-700 disabled:opacity-50 sm:col-span-2">{saving ? "Saving..." : "Save transaction"}</button>
          </form>
        </section>}

        {canManage && <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="text-lg font-extrabold text-slate-900">Create a budget</h2>
          <p className="mt-1 text-sm text-slate-500">Set a spending limit for a category and period. Budget progress uses recorded expenses in the same category and currency.</p>
          <form onSubmit={addBudget} className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className={labelClass + " sm:col-span-2"}>Budget name
              <input required maxLength={120} value={budgetName} onChange={e=>setBudgetName(e.target.value)} className={inputClass} placeholder="e.g. Monthly marketing" />
            </label>
            <label className={labelClass}>Expense category
              <input required maxLength={100} value={budgetCategory} onChange={e=>setBudgetCategory(e.target.value)} className={inputClass} placeholder="e.g. Marketing" />
            </label>
            <label className={labelClass}>Budget amount
              <input required type="number" min="0.01" step="0.01" value={budgetAmount} onChange={e=>setBudgetAmount(e.target.value)} className={inputClass} placeholder="0.00" />
            </label>
            <label className={labelClass}>Currency
              <input required minLength={3} maxLength={3} pattern="[A-Za-z]{3}" value={budgetCurrency} onChange={e=>setBudgetCurrency(e.target.value.toUpperCase())} className={inputClass} />
            </label>
            <label className={labelClass}>Period
              <select value={budgetPeriod} onChange={e=>setBudgetPeriod(e.target.value as Budget["period"])} className={inputClass}><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option><option value="yearly">Yearly</option><option value="custom">Custom dates</option></select>
            </label>
            <label className={labelClass}>Start date
              <input required type="date" value={budgetStart} onChange={e=>setBudgetStart(e.target.value)} className={inputClass} />
            </label>
            {budgetPeriod === "custom" && <label className={labelClass}>End date
              <input required type="date" min={budgetStart} value={budgetEnd} onChange={e=>setBudgetEnd(e.target.value)} className={inputClass} />
            </label>}
            <label className={labelClass + " sm:col-span-2"}>Notes (optional)
              <textarea rows={2} maxLength={2000} value={budgetNotes} onChange={e=>setBudgetNotes(e.target.value)} className={inputClass} placeholder="What should this budget cover?" />
            </label>
            <button disabled={saving || !workspaceId} className="rounded-xl bg-teal-700 px-5 py-3 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-50 sm:col-span-2">{saving ? "Saving..." : "Create budget"}</button>
          </form>
        </section>}
      </div>

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><h2 className="text-xl font-extrabold text-slate-900">Budgets</h2><p className="mt-1 text-sm text-slate-500">Progress is calculated from recorded expense entries matching the budget category, currency and dates.</p></div>
        </div>
        {budgets.filter(item=>item.status==="active").length === 0 ? <p className="mt-5 rounded-xl bg-slate-50 p-5 text-sm text-slate-500">No active budgets yet. Create one above to start tracking planned spending.</p> :
          <div className="mt-5 grid gap-3 md:grid-cols-2">{budgets.filter(item=>item.status==="active").map(budget=>{
            const spent = recorded.filter(row=>row.transaction_type==="expense" && row.currency===budget.currency && row.category.toLowerCase()===budget.category.toLowerCase() && row.transaction_date>=budget.start_date && (!budget.end_date || row.transaction_date<=budget.end_date)).reduce((sum,row)=>sum+Number(row.amount),0);
            const pct = budget.amount > 0 ? Math.min(100,spent/budget.amount*100) : 0;
            const over = spent > budget.amount;
            return <article key={budget.id} className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-start justify-between gap-3"><div><h3 className="font-bold text-slate-900">{budget.name}</h3><p className="mt-1 text-xs text-slate-500">{budget.category} · {budget.period} · {budget.currency}</p></div>{canManage && <button onClick={()=>void archiveBudget(budget.id)} className="text-xs font-bold text-slate-500 hover:text-rose-700">Archive</button>}</div>
              <p className="mt-4 text-sm font-semibold text-slate-700">{money(spent,budget.currency)} spent <span className="font-normal text-slate-400">of</span> {money(Number(budget.amount),budget.currency)}</p>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className={"h-full rounded-full "+(over?"bg-rose-500":"bg-teal-600")} style={{width:pct+"%"}} /></div>
              <p className={"mt-2 text-xs font-semibold "+(over?"text-rose-700":"text-slate-500")}>{over ? "Over budget by "+money(spent-Number(budget.amount),budget.currency) : money(Math.max(0,Number(budget.amount)-spent),budget.currency)+" remaining"}</p>
              <p className="mt-1 text-xs text-slate-400">{budget.start_date}{budget.end_date ? " to "+budget.end_date : ""}</p>
            </article>;
          })}</div>}
      </section>

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><h2 className="text-xl font-extrabold text-slate-900">Transaction history</h2><p className="mt-1 text-sm text-slate-500">{visibleTransactions.length} entries shown · Maximum 500 recent records loaded</p></div>
          <div className="flex flex-wrap gap-2">
            <select aria-label="Filter by transaction type" value={filterType} onChange={e=>setFilterType(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"><option value="all">All types</option><option value="income">Income</option><option value="expense">Expenses</option></select>
            <select aria-label="Filter by currency" value={filterCurrency} onChange={e=>setFilterCurrency(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"><option value="all">All currencies</option>{currencies.map(code=><option key={code} value={code}>{code}</option>)}</select>
            <label className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600"><input type="checkbox" checked={showVoided} onChange={e=>setShowVoided(e.target.checked)} /> Show voided</label>
          </div>
        </div>
        {visibleTransactions.length === 0 ? <p className="mt-5 rounded-xl bg-slate-50 p-5 text-sm text-slate-500">No transactions match these filters.</p> :
          <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm">
            <thead><tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500"><th className="px-3 py-3">Date</th><th className="px-3 py-3">Description</th><th className="px-3 py-3">Type / category</th><th className="px-3 py-3 text-right">Amount</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Action</th></tr></thead>
            <tbody>{visibleTransactions.map(row=><tr key={row.id} className="border-b border-slate-100 last:border-0">
              <td className="px-3 py-3 whitespace-nowrap text-slate-600">{row.transaction_date}</td>
              <td className="px-3 py-3"><p className="font-semibold text-slate-900">{row.description}</p><p className="text-xs text-slate-500">{row.reference || row.payment_method?.replace("_"," ") || ""}</p></td>
              <td className="px-3 py-3"><span className="capitalize text-slate-700">{row.transaction_type}</span><p className="text-xs text-slate-500">{row.category}</p></td>
              <td className={"px-3 py-3 text-right font-bold whitespace-nowrap "+(row.status==="voided"?"text-slate-400 line-through":row.transaction_type==="income"?"text-emerald-700":"text-rose-700")}>{money(Number(row.amount),row.currency)}</td>
              <td className="px-3 py-3"><span className={"rounded-full px-2.5 py-1 text-xs font-semibold "+(row.status==="recorded"?"bg-emerald-50 text-emerald-700":"bg-slate-100 text-slate-500")}>{row.status}</span></td>
              <td className="px-3 py-3">{row.status==="recorded" && canManage ? <button onClick={()=>void voidTransaction(row.id)} className="text-xs font-bold text-rose-700 hover:underline">Void entry</button> : <span className="text-xs text-slate-400">{row.status === "voided" ? "Retained" : "View only"}</span>}</td>
            </tr>)}</tbody>
          </table></div>}
      </section>
      <p className="mt-5 text-xs leading-5 text-slate-500">This finance centre is a manual business bookkeeping tool. It does not automatically import Marketplace payments, bank statements or Paystack settlements. Record those only where appropriate to avoid double-counting. Voided entries remain in history and are excluded from totals.</p>
    </div>
  </main>;
}
