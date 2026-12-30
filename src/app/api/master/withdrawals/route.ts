import { NextResponse } from "next/server";
import { getAuthenticatedMasterAdmin } from "@/lib/supabase/master-auth";
import { getStoreNtfyTopic, sendNtfyNotification } from "@/lib/ntfy";
import { formatRupiah } from "@/lib/types";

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

  const { data: storeInfo } = await ctx.admin
    .from("stores")
    .select("id, name, slug, escrow_balance")
    .eq("id", wd.store_id)
    .maybeSingle();

  // Jika ditolak, kembalikan gross_amount ke escrow_balance toko
  if (status === "rejected" && storeInfo) {
    await ctx.admin
      .from("stores")
      .update({
        escrow_balance: (storeInfo.escrow_balance || 0) + wd.gross_amount,
        updated_at: new Date().toISOString(),
      })
      .eq("id", storeInfo.id);
  }

  if (storeInfo?.slug) {
    await sendNtfyNotification({
      topic: getStoreNtfyTopic(storeInfo.id, storeInfo.slug),
      title:
        status === "completed"
          ? `Dana Cair ${formatRupiah(wd.net_amount)} — ${storeInfo.name}`
          : `Penarikan Ditolak — ${storeInfo.name}`,
      message:
        status === "completed"
          ? `Penarikan ke ${wd.bank_name} (${wd.account_number}) sudah ditransfer.`
          : `Penarikan ${formatRupiah(
              wd.gross_amount
            )} ditolak dan saldo sudah dikembalikan ke akun toko.`,
      priority: "high",
    });
  }

  return NextResponse.json({ withdrawal: updated });
}
