import { NextResponse } from "next/server";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { getAuthenticatedOwnerStore } from "@/lib/supabase/owner-auth";
import {
  DEFAULT_PLATFORM_QRIS_STATIC,
  buildDynamicQrisPayload,
} from "@/lib/qris";
import { PaymentIntentType, SAAS_CONFIG } from "@/lib/types";

const UNIQUE_RANGES: Record<PaymentIntentType, { min: number; max: number }> = {
  order: { min: 10, max: 250 },
  token_deposit: { min: 50, max: 200 },
  subscription: { min: 500, max: 999 },
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const intentId = searchParams.get("intentId") ?? "";
  if (!intentId) {
    return NextResponse.json({ error: "intentId wajib ada." }, { status: 400 });
  }

  const admin = createAdminSupabase();
  if (!admin) {
    return NextResponse.json(
      { error: "Supabase belum dikonfigurasi." },
      { status: 500 }
    );
  }

  const { data, error } = await admin
    .from("payment_intents")
    .select("*")
    .eq("id", intentId)
    .maybeSingle();

  if (error || !data) {
    return NextResponse.json(
      { error: "Tagihan tidak ditemukan." },
      { status: 404 }
    );
  }

  return NextResponse.json({ intent: data });
}

export async function POST(request: Request) {
  const admin = createAdminSupabase();
  if (!admin) {
    return NextResponse.json(
      { error: "Supabase belum dikonfigurasi." },
      { status: 500 }
    );
  }

  const body = await request.json();
  const intentType = body.intent_type as PaymentIntentType;
  if (!["order", "token_deposit", "subscription"].includes(intentType)) {
    return NextResponse.json(
      { error: "Jenis pembayaran tidak valid." },
      { status: 400 }
    );
  }

  let storeId = String(body.store_id ?? "");
  let orderId: string | null = null;
  let baseAmount = 0;
  let tokenAmount = 0;

  if (intentType === "order") {
    orderId = String(body.order_id ?? "");
    if (!orderId) {
      return NextResponse.json(
        { error: "order_id wajib ada." },
        { status: 400 }
      );
    }
    const { data: order } = await admin
      .from("orders")
      .select("id, store_id, total_price, payment_status, is_weight_confirmed")
      .eq("id", orderId)
      .maybeSingle();

    if (!order) {
      return NextResponse.json(
        { error: "Pesanan tidak ditemukan." },
        { status: 404 }
      );
    }
    if (order.payment_status === "paid") {
      return NextResponse.json(
        { error: "Pesanan ini sudah lunas." },
        { status: 400 }
      );
    }
    if (order.is_weight_confirmed === false) {
      return NextResponse.json(
        {
          error:
            "Berat cucian masih estimasi dan belum ditimbang oleh kasir.",
        },
        { status: 400 }
      );
    }
    storeId = order.store_id;
    baseAmount = order.total_price;
  } else {
    // token_deposit & subscription hanya boleh dibuat oleh Owner yang login
    const ctx = await getAuthenticatedOwnerStore();
    if (!ctx || !ctx.store) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    storeId = ctx.store.id;

    if (intentType === "token_deposit") {
      const requestedRp = Math.round(Number(body.amount ?? 0));
      if (requestedRp < SAAS_CONFIG.MIN_TOKEN_DEPOSIT_RP) {
        return NextResponse.json(
          {
            error: `Minimal deposit token adalah Rp${SAAS_CONFIG.MIN_TOKEN_DEPOSIT_RP.toLocaleString("id-ID")} (10 poin).`,
          },
          { status: 400 }
        );
      }
      baseAmount = requestedRp;
      tokenAmount = Math.floor(requestedRp / SAAS_CONFIG.RP_PER_TOKEN);
    } else {
      baseAmount = SAAS_CONFIG.PRO_PRICE;
      tokenAmount = SAAS_CONFIG.PRO_BONUS_TOKENS;
    }
  }

  // Ambil semua tagihan PENDING yang masih berlaku agar total_amount tidak bentrok
  const nowIso = new Date().toISOString();
  const { data: pendingRows } = await admin
    .from("payment_intents")
    .select("total_amount")
    .eq("status", "PENDING")
    .gt("expires_at", nowIso);

  const usedAmounts = new Set((pendingRows ?? []).map((r) => r.total_amount));
  const range = UNIQUE_RANGES[intentType];

  let chosenCode = range.min;
  let found = false;
  for (let attempt = 0; attempt < 50; attempt++) {
    const candidate =
      Math.floor(Math.random() * (range.max - range.min + 1)) + range.min;
    if (!usedAmounts.has(baseAmount + candidate)) {
      chosenCode = candidate;
      found = true;
      break;
    }
  }

  if (!found) {
    for (let c = range.min; c <= range.max; c++) {
      if (!usedAmounts.has(baseAmount + c)) {
        chosenCode = c;
        found = true;
        break;
      }
    }
  }

  if (!found) {
    return NextResponse.json(
      { error: "Antrean kode unik penuh, coba beberapa detik lagi." },
      { status: 429 }
    );
  }

  const totalAmount = baseAmount + chosenCode;
  const expiresAt = new Date(Date.now() + 20 * 60 * 1000).toISOString();

  const { data: intent, error } = await admin
    .from("payment_intents")
    .insert({
      store_id: storeId,
      order_id: orderId,
      intent_type: intentType,
      base_amount: baseAmount,
      unique_code: chosenCode,
      total_amount: totalAmount,
      token_amount: tokenAmount,
      status: "PENDING",
      expires_at: expiresAt,
    })
    .select("*")
    .single();

  if (error || !intent) {
    return NextResponse.json(
      { error: error?.message ?? "Gagal membuat tagihan QRIS." },
      { status: 500 }
    );
  }

  const staticQris =
    process.env.NEXT_PUBLIC_PLATFORM_QRIS_STATIC ||
    DEFAULT_PLATFORM_QRIS_STATIC;
  const qrisPayload = buildDynamicQrisPayload(staticQris, totalAmount);

  return NextResponse.json({
    intent,
    qris_payload: qrisPayload,
  });
}
