import { NextResponse } from "next/server";
import { getAuthenticatedMasterAdmin } from "@/lib/supabase/master-auth";
import { settlePaymentIntent } from "@/lib/payment-settlement";

export async function PATCH(request: Request) {
  const ctx = await getAuthenticatedMasterAdmin();
  if (!ctx) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const id = String(body.id ?? "");
  if (!id) {
    return NextResponse.json({ error: "Intent ID wajib ada." }, { status: 400 });
  }

  const { data: intent } = await ctx.admin
    .from("payment_intents")
    .select("*")
    .eq("id", id)
    .single();

  if (!intent) {
    return NextResponse.json(
      { error: "Tagihan tidak ditemukan." },
      { status: 404 }
    );
  }
  if (intent.status === "PAID") {
    return NextResponse.json(
      { error: "Tagihan ini sudah berstatus PAID." },
      { status: 400 }
    );
  }

  await settlePaymentIntent(ctx.admin, intent);

  return NextResponse.json({ ok: true });
}
