import { NextResponse } from "next/server";
import { getAuthenticatedOwnerStore } from "@/lib/supabase/owner-auth";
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
  const serviceId = body.service_id ? String(body.service_id) : null;
  const serviceName = String(body.service_name ?? "Cuci Kiloan");
  const quantity = Math.max(
    0.1,
    Math.round(
      (Number(String(body.quantity ?? 1).replace(",", ".")) || 1) * 100
    ) / 100
  );
  const unit = String(body.unit ?? "kg");
  const totalPrice = Math.max(0, Math.round(Number(body.total_price ?? 0)));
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
    })
    .select("*")
    .single();

  if (orderError || !order) {
    return NextResponse.json(
      { error: orderError?.message ?? "Gagal membuat pesanan." },
      { status: 500 }
    );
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
