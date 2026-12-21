import { NextResponse } from "next/server";
import { getAuthenticatedMasterAdmin } from "@/lib/supabase/master-auth";

export async function PATCH(request: Request) {
  const ctx = await getAuthenticatedMasterAdmin();
  if (!ctx) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const id = String(body.id ?? "");
  const status = body.status as "completed" | "rejected";

  if (!id || !["completed", "rejected"].includes(status)) {
    return NextResponse.json(
      { error: "ID dan status valid wajib diisi." },
      { status: 400 }
    );
  }

  const { data: wd } = await ctx.admin
    .from("withdrawals")
    .select("*")
    .eq("id", id)
    .single();

  if (!wd) {
    return NextResponse.json(
      { error: "Data penarikan tidak ditemukan." },
      { status: 404 }
    );
  }
  if (wd.status !== "pending") {
    return NextResponse.json(
      { error: "Penarikan ini sudah diproses sebelumnya." },
      { status: 400 }
    );
  }

  const { data: updated, error } = await ctx.admin
    .from("withdrawals")
    .update({ status })
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Jika ditolak, kembalikan gross_amount ke escrow_balance toko
  if (status === "rejected") {
    const { data: store } = await ctx.admin
      .from("stores")
      .select("id, escrow_balance")
      .eq("id", wd.store_id)
      .single();

    if (store) {
      await ctx.admin
        .from("stores")
        .update({
          escrow_balance: (store.escrow_balance || 0) + wd.gross_amount,
          updated_at: new Date().toISOString(),
        })
        .eq("id", store.id);
    }
  }

  return NextResponse.json({ withdrawal: updated });
}
