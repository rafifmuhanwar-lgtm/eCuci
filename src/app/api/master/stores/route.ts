import { NextResponse } from "next/server";
import { getAuthenticatedMasterAdmin } from "@/lib/supabase/master-auth";

export async function PATCH(request: Request) {
  const ctx = await getAuthenticatedMasterAdmin();
  if (!ctx) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const storeId = String(body.store_id ?? "");
  if (!storeId) {
    return NextResponse.json({ error: "store_id wajib ada." }, { status: 400 });
  }

  const { data: store } = await ctx.admin
    .from("stores")
    .select("id, plan, token_points")
    .eq("id", storeId)
    .single();

  if (!store) {
    return NextResponse.json(
      { error: "Toko tidak ditemukan." },
      { status: 404 }
    );
  }

  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (body.plan === "free" || body.plan === "pro") {
    updates.plan = body.plan;
    updates.plan_expires_at =
      body.plan === "pro"
        ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
        : null;
  }

  if (body.add_tokens !== undefined) {
    const add = Math.round(Number(body.add_tokens) || 0);
    updates.token_points = Math.max(0, (store.token_points || 0) + add);
  }

  if (
    body.account_status === "ACTIVE" ||
    body.account_status === "PENDING_APPROVAL" ||
    body.account_status === "SUSPENDED"
  ) {
    updates.account_status = body.account_status;
  }

  const { data: updated, error } = await ctx.admin
    .from("stores")
    .update(updates)
    .eq("id", storeId)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ store: updated });
}
