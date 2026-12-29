import { NextResponse } from "next/server";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { getAuthenticatedOwnerStore } from "@/lib/supabase/owner-auth";
import {
  buildDynamicQrisPayload,
  selectMasterQrisForIntent,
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

  const { data: intent, error } = await admin
    .from("payment_intents")
    .select("*")
    .eq("id", intentId)
    .maybeSingle();

  if (error || !intent) {
    return NextResponse.json(
      { error: "Tagihan tidak ditemukan." },
      { status: 404 }
    );
  }

  const [{ data: store }, { data: ord }, { data: globalCfg }] =
    await Promise.all([
      admin
        .from("stores")
        .select("name, slug")
        .eq("id", intent.store_id)
        .maybeSingle(),
      intent.order_id
        ? admin
            .from("orders")
            .select("order_code, customer_name, service_name")
            .eq("id", intent.order_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      admin
        .from("platform_settings")
        .select("qris_mode, qris_payload_1, qris_payload_2")
        .eq("id", "global")
        .maybeSingle(),
    ]);

  const qrisInfo = selectMasterQrisForIntent(
    globalCfg,
    intent.id,
    intent.total_amount
  );

  const newsLabel =
    intent.intent_type === "order"
      ? `Pembayaran Order #${ord?.order_code ?? "-"} — ${
          store?.name ?? "eCuci"
        }`
      : intent.intent_type === "subscription"
      ? `Upgrade eCuci Pro (30 Hari) — ${store?.name ?? "eCuci"}`
      : `Top Up ${intent.token_amount} Token Poin — ${store?.name ?? "eCuci"}`;

  return NextResponse.json({
    intent,
    store_name: store?.name ?? "eCuci",
    store_slug: store?.slug ?? "",
    order_code: ord?.order_code ?? null,
    news_label: newsLabel,
    qris_slot: qrisInfo.qrisSlot,
    qris_label: qrisInfo.qrisLabel,
    qris_payload: qrisInfo.qrisPayload,
    qris_static_image: qrisInfo.qrisStaticImage,
  });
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
      .select("id, store_id, total_price, paid_amount, payment_status, is_weight_confirmed")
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
    const remaining = Math.max(
      0,
      order.total_price - (order.paid_amount ?? 0)
    );
    const requestedCustom = Math.round(Number(body.amount ?? 0));
    storeId = order.store_id;
    baseAmount =
      requestedCustom > 0 && requestedCustom <= remaining
        ? requestedCustom
        : remaining;
    if (baseAmount <= 0) {
      return NextResponse.json(
        { error: "Sisa tagihan sudah Rp0." },
        { status: 400 }
      );
    }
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
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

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

  const { data: globalCfg } = await admin
    .from("platform_settings")
    .select("qris_mode, qris_payload_1, qris_payload_2")
    .eq("id", "global")
    .maybeSingle();

  const qrisInfo = selectMasterQrisForIntent(
    globalCfg,
    intent.id,
    totalAmount
  );

  return NextResponse.json({
    intent,
    qris_payload: qrisInfo.qrisPayload,
    qris_static_image: qrisInfo.qrisStaticImage,
    qris_slot: qrisInfo.qrisSlot,
    qris_label: qrisInfo.qrisLabel,
  });
}

export async function PATCH(request: Request) {
  const admin = createAdminSupabase();
  if (!admin) {
    return NextResponse.json(
      { error: "Supabase belum dikonfigurasi." },
      { status: 500 }
    );
  }

  const body = await request.json();
  const intentId = String(body.intent_id ?? "").trim();
  const action = String(body.action ?? "");

  if (!intentId || action !== "cancel") {
    return NextResponse.json(
      { error: "Permintaan pembatalan tidak valid." },
      { status: 400 }
    );
  }

  const { data: existing } = await admin
    .from("payment_intents")
    .select("*")
    .eq("id", intentId)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json(
      { error: "Tagihan tidak ditemukan." },
      { status: 404 }
    );
  }

  if (existing.status !== "PENDING") {
    return NextResponse.json({ intent: existing });
  }

  const { data: updated, error } = await admin
    .from("payment_intents")
    .update({ status: "EXPIRED" })
    .eq("id", intentId)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (existing.intent_type === "order" && existing.order_id) {
    const { data: ord } = await admin
      .from("orders")
      .select("id, store_id, order_source, payment_status, paid_amount")
      .eq("id", existing.order_id)
      .maybeSingle();

    if (ord && ord.payment_status === "unpaid" && (ord.paid_amount ?? 0) === 0) {
      await admin
        .from("orders")
        .update({ status: "cancelled", updated_at: new Date().toISOString() })
        .eq("id", ord.id);

      if (ord.order_source === "manual") {
        await admin.rpc("increment_store_balances", {
          p_store_id: ord.store_id,
          p_escrow_delta: 0,
          p_token_delta: SAAS_CONFIG.MANUAL_ORDER_TOKEN_COST,
        });
      }
    }
  }

  return NextResponse.json({ intent: updated });
}
