import { NextResponse } from "next/server";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { settlePaymentIntent } from "@/lib/payment-settlement";

/**
 * Webhook Payhook Android Listener.
 * Menerima notifikasi mutasi masuk dari HP Android, mencocokkan nominal pas
 * (base_amount + unique_code) di tabel payment_intents yang masih PENDING.
 */
export async function POST(request: Request) {
  const expectedSecret = process.env.PAYHOOK_WEBHOOK_SECRET;
  const receivedSecret = request.headers.get("x-payhook-secret");

  if (expectedSecret && receivedSecret !== expectedSecret) {
    return NextResponse.json({ error: "Invalid secret" }, { status: 401 });
  }

  const admin = createAdminSupabase();
  if (!admin) {
    return NextResponse.json(
      { error: "Supabase belum dikonfigurasi." },
      { status: 500 }
    );
  }

  const body = await request.json();
  const amount = Math.round(Number(body.amount ?? 0));
  if (!amount || amount <= 0) {
    return NextResponse.json({ error: "Nominal tidak valid." }, { status: 400 });
  }

  const nowIso = new Date().toISOString();
  const { data: intent } = await admin
    .from("payment_intents")
    .select("*")
    .eq("status", "PENDING")
    .eq("total_amount", amount)
    .gt("expires_at", nowIso)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!intent) {
    return NextResponse.json(
      {
        matched: false,
        message: "Tidak ada tagihan PENDING dengan nominal tersebut.",
      },
      { status: 200 }
    );
  }

  await settlePaymentIntent(admin, intent);

  return NextResponse.json({
    matched: true,
    intent_id: intent.id,
    intent_type: intent.intent_type,
  });
}
