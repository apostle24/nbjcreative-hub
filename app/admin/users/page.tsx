"use client";
import Link from "next/link";
import { useCallback,useEffect,useMemo,useState } from "react";

type UserRow={id:string;email:string;full_name:string|null;role:string;email_confirmed:boolean;status:"active"|"suspended";created_at:string;last_sign_in_at:string|null;banned_until:string|null};

export default function AdminUsersPage(){
  const [users,setUsers]=useState<UserRow[]>([]);
  const [search,setSearch]=useState("");
  const [role,setRole]=useState("");
  const [status,setStatus]=useState("");
  const [page,setPage]=useState(1);
  const [hasMore,setHasMore]=useState(false);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");

  const load=useCallback(async()=>{
    setLoading(true);setError("");
    try{
      const response=await fetch("/api/admin/users?page="+page+"&perPage=100",{cache:"no-store"});
      const result=await response.json();
      if(!response.ok)throw new Error(result.error||"Could not load platform users.");
      setUsers(result.users??[]);setHasMore(Boolean(result.hasMore));
    }catch(e){setError(e instanceof Error?e.message:"Could not load platform users.");}
    finally{setLoading(false);}
  },[page]);
  useEffect(()=>{void load();},[load]);

  const filtered=useMemo(()=>users.filter(user=>
    (!search.trim()||[user.email,user.full_name||"",user.id].some(value=>value.toLowerCase().includes(search.toLowerCase())))&&
    (!role||user.role===role)&&(!status||user.status===status)
  ),[users,search,role,status]);

  return <main className="min-h-screen bg-[#F5F7F8]"><header className="border-b border-slate-200 bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5"><div><Link href="/admin" className="text-sm font-extrabold text-slate-900">NBJCreative Hub · Admin</Link><h1 className="mt-1 text-2xl font-extrabold text-slate-900">Platform users</h1></div><Link href="/admin" className="text-sm font-bold text-teal-700 hover:underline">Back to Admin Centre</Link></div></header>
    <div className="mx-auto max-w-6xl px-5 py-8"><p className="max-w-3xl text-sm leading-6 text-slate-600">Read-only account directory for support and operational checks. It shows account verification, role and recent sign-in information. It does not expose authentication secrets or change roles, passwords or account status.</p>
      <div className="mt-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 md:grid-cols-3">
        <label className="text-xs font-bold text-slate-600">Search accounts<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Name, email or user ID" className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"/></label>
        <label className="text-xs font-bold text-slate-600">Role<select value={role} onChange={e=>setRole(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"><option value="">All roles</option><option value="admin">Administrator</option><option value="customer">Customer</option></select></label>
        <label className="text-xs font-bold text-slate-600">Account status<select value={status} onChange={e=>setStatus(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"><option value="">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option></select></label>
      </div>
      {error&&<p role="alert" className="mt-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-700">{error}</p>}
      <div className="mt-6 flex items-center justify-between"><p className="text-sm text-slate-500">{loading?"Loading…":filtered.length+" accounts on this page"}</p><div className="flex gap-2"><button disabled={page<=1||loading} onClick={()=>setPage(p=>p-1)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold disabled:opacity-40">Previous</button><span className="px-2 py-2 text-xs font-bold text-slate-500">Page {page}</span><button disabled={!hasMore||loading} onClick={()=>setPage(p=>p+1)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold disabled:opacity-40">Next</button></div></div>
      {loading?<p className="mt-5 text-sm text-slate-500">Loading accounts…</p>:filtered.length===0?<div className="mt-5 rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">No accounts match the current filters.</div>:<div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="divide-y divide-slate-100">{filtered.map(user=><article key={user.id} className="grid gap-3 p-5 md:grid-cols-[1.5fr_1fr_1fr]"><div><p className="font-bold text-slate-900">{user.full_name||"Name not set"}</p><p className="mt-1 text-sm text-slate-600">{user.email||"No email address"}</p><p className="mt-1 break-all text-[11px] text-slate-400">{user.id}</p></div><div className="text-sm"><p className="font-semibold capitalize text-slate-800">{user.role}</p><p className="mt-1 text-xs text-slate-500">{user.status} · {user.email_confirmed?"Email confirmed":"Email not confirmed"}</p></div><div className="text-xs text-slate-500"><p>Joined {new Date(user.created_at).toLocaleDateString()}</p><p className="mt-1">Last sign-in {user.last_sign_in_at?new Date(user.last_sign_in_at).toLocaleString():"Never recorded"}</p></div></article>)}</div></div>}
    </div>
  </main>;
}
