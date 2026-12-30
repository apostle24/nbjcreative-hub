import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isAllowedAIOrigin } from "@/lib/intelligence-origin";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
 const reply=(body:{answer?:string;error?:string},status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"no-store"}});
 if(!isAllowedAIOrigin(request.headers.get("origin"),process.env.NBJ_AI_ALLOWED_ORIGINS,process.env.NODE_ENV==="development")) return reply({error:"Invalid request."},403);
 const db=await createClient(); const {data:{user},error:authError}=await db.auth.getUser();
 if(authError||!user)return reply({error:"Sign in to view your vendor summary."},401);
 const {data:vendor,error}=await db.from("vendor_profiles").select("id").eq("owner_id",user.id).eq("status","approved").maybeSingle();
 if(error)return reply({error:"Could not load vendor profile."},503);
 if(!vendor)return reply({error:"An approved vendor account is required."},403);
 const [products,sales]=await Promise.all([
 db.from("products").select("title,status",{count:"exact"}).eq("vendor_id",vendor.id).order("created_at",{ascending:false}).limit(5),
 db.from("order_items").select("product_title,item_fulfillment_status",{count:"exact"}).eq("vendor_id",vendor.id).order("created_at",{ascending:false}).limit(5)]);
 if(products.error||sales.error)return reply({error:"Could not load vendor summary."},503);
 return reply({answer:["Your private Vendor Centre summary:","Total listings: "+(products.count??0)+".","Recorded order line items (not paid revenue): "+(sales.count??0)+".","Recent listings:",...(products.data??[]).map(p=>p.title+" — "+p.status),"Recent order items:",...(sales.data??[]).map(s=>s.product_title+" — "+(s.item_fulfillment_status??"status unavailable")),"This summary was read directly from your account and was not sent to the AI provider."].join("\n")});
}