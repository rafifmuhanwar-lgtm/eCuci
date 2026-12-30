import { NextResponse } from "next/server";
import { getAuthenticatedOwnerStore } from "@/lib/supabase/owner-auth";
import { getStoreNtfyTopic, sendNtfyNotification } from "@/lib/ntfy";
import { SAAS_CONFIG, normalizePhone } from "@/lib/types";

export async function POST(request: Request) {
  const ctx = await getAuthenticatedOwnerStore();
  if (!ctx || !ctx.store) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Cek Token Poin untuk transaksi manual (2 poin per transaksi)
  if (ctx.store.token_points < SAAS_CONFIG.MANUAL_ORDER_TOKEN_COST) {
    return NextResponse.json(
      {
        error: `Token poin tidak cukup (butuh ${SAAS_CONFIG.MANUAL_ORDER_TOKEN_COST} poin, sisa ${ctx.store.token_points} poin). Silakan deposit token poin dulu.`,
        code: "INSUFFICIENT_TOKENS",
      },
      { status: 402 }
    );
  }

  const body = await request.json();
  const name = String(body.customer_name ?? "").trim();
  const rawPhone = String(body.customer_phone ?? "").trim();
  const phone = rawPhone ? normalizePhone(rawPhone) : "-";
  const address = String(body.customer_address ?? "").trim() || "Datang ke Toko";
  const rawItems = Array.isArray(body.items) ? body.items : null;
  const parsedItems: {
    service_id: string | null;
    service_name: string;
    quantity: number;
    unit: string;
    price: number;
  }[] = rawItems
    ? rawItems
        .map((it: Record<string, unknown>) => ({
          service_id: it.service_id ? String(it.service_id) : null,
          service_name: String(it.service_name ?? "Layanan"),
          quantity: Math.max(
            0.1,
            Math.round(
              (Number(String(it.quantity ?? 1).replace(",", ".")) || 1) * 100
            ) / 100
          ),
          unit: String(it.unit ?? "kg"),
          price: Math.max(0, Math.round(Number(it.price ?? 0))),
        }))
        .filter((it: { service_name: string }) => Boolean(it.service_name))
    : [];

  const serviceId =
    parsedItems[0]?.service_id ??
    (body.service_id ? String(body.service_id) : null);
  const serviceName =
    parsedItems.length > 1
      ? parsedItems.length === 2
        ? parsedItems
            .map((it) => `${it.service_name} (${it.quantity} ${it.unit})`)
            .join(" + ")
        : `${parsedItems[0].service_name} + ${
            parsedItems.length - 1
          } layanan lainnya`
      : parsedItems[0]?.service_name ??
        String(body.service_name ?? "Cuci Kiloan");
  const allSameUnit =
    parsedItems.length > 0 &&
    parsedItems.every((it) => it.unit === parsedItems[0].unit);
  const unit =
    parsedItems.length > 1 && !allSameUnit
      ? "paket"
      : parsedItems[0]?.unit ?? String(body.unit ?? "kg");
  const quantity =
    parsedItems.length > 0
      ? allSameUnit
        ? Math.round(
            parsedItems.reduce((s, it) => s + it.quantity, 0) * 100
          ) / 100
        : parsedItems.length
      : Math.max(
          0.1,
          Math.round(
            (Number(String(body.quantity ?? 1).replace(",", ".")) || 1) * 100
          ) / 100
        );
  const itemNotes =
    parsedItems.length > 1
      ? `Rincian: ${parsedItems
          .map((it) => `${it.service_name} (${it.quantity} ${it.unit})`)
          .join(", ")}`
      : null;
  const totalPrice = Math.max(0, Math.round(Number(body.total_price ?? 0)));
  const promoCode = body.promo_code ? String(body.promo_code).trim().toUpperCase() : null;
  const discountAmount = Math.max(0, Math.round(Number(body.discount_amount ?? 0)));
  const qcPhotoUrl = body.qc_photo_url ? String(body.qc_photo_url) : null;
  const pickupType =
    body.pickup_type === "pickup_delivery" ? "pickup_delivery" : "drop_off";
  const paymentOption = String(body.payment_option ?? "");
  const paymentMethod: "cash" | "qris_escrow" | "deposit" =
    body.payment_method === "qris_escrow"
      ? "qris_escrow"
      : body.payment_method === "deposit"
      ? "deposit"
      : "cash";

  let paymentStatus: "paid" | "unpaid" =
    body.payment_status === "paid" ? "paid" : "unpaid";
  let paidAmount = 0;

  if (paymentMethod === "cash") {
    if (paymentOption === "paid" || paymentStatus === "paid") {
      paymentStatus = "paid";
      paidAmount = totalPrice;
    } else if (paymentOption === "dp") {
      const dp = Math.min(totalPrice, Math.max(0, Math.round(Number(body.paid_amount ?? 0))));
      paidAmount = dp;
      paymentStatus = dp >= totalPrice && totalPrice > 0 ? "paid" : "unpaid";
    }
  } else {
    // Jika pilih QRIS, status tetap unpaid & paid_amount 0 sampai webhook Payhook masuk
    paymentStatus = "unpaid";
    paidAmount = 0;
  }

  if (!name) {
    return NextResponse.json(
      { error: "Nama pelanggan wajib diisi." },
      { status: 400 }
    );
  }

  const orderCode =
    "EC" +
    new Date().toISOString().slice(2, 4) +
    String(Math.floor(100000 + Math.random() * 900000));

  const dbCustomerPhone =
    phone !== "-" && phone.length >= 6 ? phone : `OFFLINE-${orderCode}`;

  const { data: savedCustomer } = await ctx.admin
    .from("customers")
    .upsert(
      {
        store_id: ctx.store.id,
        phone: dbCustomerPhone,
        name,
        address,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "store_id,phone" }
    )
    .select("*")
    .single();
  const customerId: string | null = savedCustomer?.id ?? null;
  let finalCustomer = savedCustomer;

  if (paymentMethod === "deposit") {
    const chargeAmount =
      paymentOption === "dp"
        ? Math.min(totalPrice, Math.max(0, Math.round(Number(body.paid_amount ?? 0))))
        : totalPrice;
    const currentDeposit = savedCustomer?.deposit_balance ?? 0;
    if (!savedCustomer || currentDeposit < chargeAmount) {
      return NextResponse.json(
        {
          error: `Saldo deposit member tidak mencukupi (tersedia Rp${currentDeposit.toLocaleString(
            "id-ID"
          )}, butuh Rp${chargeAmount.toLocaleString("id-ID")}).`,
        },
        { status: 400 }
      );
    }

    const { data: debitedCust } = await ctx.admin
      .from("customers")
      .update({
        deposit_balance: currentDeposit - chargeAmount,
        updated_at: new Date().toISOString(),
      })
      .eq("id", savedCustomer.id)
      .select("*")
      .single();

    if (debitedCust) finalCustomer = debitedCust;
    paidAmount = chargeAmount;
    paymentStatus =
      chargeAmount >= totalPrice && totalPrice > 0 ? "paid" : "unpaid";
  }

  const { data: order, error: orderError } = await ctx.admin
    .from("orders")
    .insert({
      store_id: ctx.store.id,
      order_code: orderCode,
      customer_id: customerId,
      customer_name: name,
      customer_phone: phone,
      customer_address: address,
      service_id: serviceId,
      service_name: serviceName,
      quantity,
      unit,
      total_price: totalPrice,
      paid_amount: paidAmount,
      pickup_type: pickupType,
      order_source: "manual",
      status: "received",
      payment_status: paymentStatus,
      payment_method: paymentMethod,
      is_weight_confirmed: true,
      ...(qcPhotoUrl ? { qc_photo_url: qcPhotoUrl } : {}),
      ...(promoCode ? { promo_code: promoCode, discount_amount: discountAmount } : {}),
      ...(itemNotes ? { notes: itemNotes } : {}),
    })
    .select("*")
    .single();

  if (orderError || !order) {
    return NextResponse.json(
      { error: orderError?.message ?? "Gagal membuat pesanan." },
      { status: 500 }
    );
  }

  if (paymentMethod === "deposit" && finalCustomer) {
    await ctx.admin.from("deposit_mutations").insert({
      store_id: ctx.store.id,
      customer_id: finalCustomer.id,
      order_id: order.id,
      type: "deduct",
      amount: paidAmount,
      balance_after: finalCustomer.deposit_balance ?? 0,
      notes: `Pembayaran Kasir Order ${orderCode}`,
    });
  }

  if (promoCode) {
    const { data: pRow } = await ctx.admin
      .from("promos")
      .select("id, used_count")
      .eq("store_id", ctx.store.id)
      .eq("code", promoCode)
      .maybeSingle();
    if (pRow) {
      await ctx.admin
        .from("promos")
        .update({ used_count: (pRow.used_count ?? 0) + 1 })
        .eq("id", pRow.id);
    }
  }

  // Potong 2 token poin secara atomic via RPC (dengan fallback aman)
  let nextTokens = Math.max(
    0,
    ctx.store.token_points - SAAS_CONFIG.MANUAL_ORDER_TOKEN_COST
  );
  const { data: rpcRemaining, error: rpcErr } = await ctx.admin.rpc(
    "deduct_manual_order_tokens",
    {
      p_store_id: ctx.store.id,
      p_cost: SAAS_CONFIG.MANUAL_ORDER_TOKEN_COST,
    }
  );
  if (!rpcErr && typeof rpcRemaining === "number") {
    if (rpcRemaining < 0) {
      await ctx.admin.from("orders").delete().eq("id", order.id);
      return NextResponse.json(
        { error: "Token poin tidak mencukupi.", code: "INSUFFICIENT_TOKENS" },
        { status: 402 }
      );
    }
    nextTokens = rpcRemaining;
  } else if (rpcErr) {
    await ctx.admin
      .from("stores")
      .update({
        token_points: nextTokens,
        updated_at: new Date().toISOString(),
      })
      .eq("id", ctx.store.id);
  }

  if (nextTokens < 10 && ctx.store.slug) {
    await sendNtfyNotification({
      topic: getStoreNtfyTopic(ctx.store.id, ctx.store.slug),
      title: `Token Poin Menipis — ${ctx.store.name}`,
      message:
        nextTokens === 0
          ? "Token Poin kasir manual habis (0 poin). Segera isi ulang di menu Token & Keuangan."
          : `Sisa Token Poin tinggal ${nextTokens} poin. Segera isi ulang agar kasir tetap lancar.`,
      priority: "high",
    });
  }

  return NextResponse.json({
    order,
    customer: finalCustomer ?? null,
    token_points: nextTokens,
  });
}

export async function PATCH(request: Request) {
  const ctx = await getAuthenticatedOwnerStore();
  if (!ctx || !ctx.store) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const id = String(body.id ?? "");
  if (!id) {
    return NextResponse.json({ error: "Order ID wajib ada." }, { status: 400 });
  }

  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (body.status) {
    updates.status = String(body.status);
    if (body.status !== "received") {
      updates.is_weight_confirmed = true;
    }
  }
  if (body.payment_status) updates.payment_status = String(body.payment_status);
  if (body.qc_photo_url !== undefined) {
    updates.qc_photo_url = body.qc_photo_url ? String(body.qc_photo_url) : null;
  }
  if (body.quantity !== undefined) {
    updates.quantity = Math.max(
      0.1,
      Math.round(
        (Number(String(body.quantity).replace(",", ".")) || 0.5) * 100
      ) / 100
    );
    updates.is_weight_confirmed = true;
  }
  if (body.total_price !== undefined) {
    updates.total_price = Math.max(0, Math.round(Number(body.total_price)));
    updates.is_weight_confirmed = true;

    // Batalkan tagihan QRIS PENDING lama agar nominal tidak kedaluwarsa/kurang bayar
    await ctx.admin
      .from("payment_intents")
      .update({ status: "EXPIRED" })
      .eq("order_id", id)
      .eq("status", "PENDING");
  }

  const { data, error } = await ctx.admin
    .from("orders")
    .update(updates)
    .eq("id", id)
    .eq("store_id", ctx.store.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ order: data });
}
