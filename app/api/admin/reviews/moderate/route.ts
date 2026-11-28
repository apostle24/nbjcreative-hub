import { NextResponse } from "next/server";
import { requirePlatformAdmin } from "@/lib/auth/platform-admin";
export const dynamic = "force-dynamic";
export async function PATCH(request: Request) {
  try {
    const access = await requirePlatformAdmin();
    if ("response" in access) return access.response;
    const admin = access.admin;
    const body = await request.json();
    const reviewId = typeof body?.reviewId === "string" ? body.reviewId.trim() : "";
    const status = body?.status;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reviewId)) return NextResponse.json({ok:false,error:"Invalid review ID."},{status:400});
    if (!["published","rejected"].includes(status)) return NextResponse.json({ok:false,error:"Choose publish or reject."},{status:400});
    const {data:saved,error} = await admin.from("product_reviews").update({status}).eq("id",reviewId).select("id,status").maybeSingle();
    if(error)return NextResponse.json({ok:false,error:error.message},{status:500});
    if(!saved)return NextResponse.json({ok:false,error:"Review not found."},{status:404});
    return NextResponse.json({ok:true,review:saved});
  } catch(error) { return NextResponse.json({ok:false,error:error instanceof Error?error.message:"Unexpected review moderation error."},{status:500}); }
}