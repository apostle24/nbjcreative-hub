import { NextResponse } from "next/server";
import { requirePlatformAdmin } from "@/lib/auth/platform-admin";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request) {
  try {
    const access = await requirePlatformAdmin();
    if ("response" in access) return access.response;
    const adminClient = access.admin;

    const body = await request.json();
    const productId = typeof body?.productId === "string" ? body.productId.trim() : "";
    const status = body?.status;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(productId)) {
      return NextResponse.json({ ok: false, error: "The product ID is invalid." }, { status: 400 });
    }
    if (!["published", "archived", "draft"].includes(status)) {
      return NextResponse.json({ ok: false, error: "Choose a valid moderation decision." }, { status: 400 });
    }

    const { data: saved, error: updateError } = await adminClient
      .from("products")
      .update({ status })
      .eq("id", productId)
      .not("vendor_id", "is", null)
      .select("id,title,slug,status,vendor_id")
      .maybeSingle();

    if (updateError) {
      return NextResponse.json({ ok: false, error: "The product decision could not be saved: " + updateError.message }, { status: 500 });
    }
    if (!saved) {
      return NextResponse.json({ ok: false, error: "No vendor product matched this ID. Refresh the queue and try again." }, { status: 404 });
    }
    if (saved.status !== status) {
      return NextResponse.json({ ok: false, error: "The database did not confirm the requested decision." }, { status: 409 });
    }
    return NextResponse.json({ ok: true, product: saved });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Unexpected moderation error." }, { status: 500 });
  }
}
