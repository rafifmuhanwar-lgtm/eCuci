import { NextResponse } from "next/server";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { SAAS_CONFIG, isValidIndoPhone, normalizePhone } from "@/lib/types";
import { getStoreNtfyTopic, sendNtfyNotification } from "@/lib/ntfy";
import { sendTelegramMessage } from "@/lib/telegram";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const storeId = searchParams.get("storeId") ?? "";
  const phone = normalizePhone(searchParams.get("phone") ?? "");

  if (!storeId || !phone) {
    return NextResponse.json({ orders: [] });
  }

  const admin = createAdminSupabase();
  if (!admin) {
    return NextResponse.json(
      { error: "Supabase belum dikonfigurasi." },
      { status: 500 }
    );
  }

  const { data: orders, error } = await admin
    .from("orders")
    .select("*")
    .eq("store_id", storeId)
    .eq("customer_phone", phone)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ orders: orders ?? [] });
}

export async function POST(request: Request) {
  const body = await request.json();
  const storeId = String(body.storeId ?? "");
  const phone = normalizePhone(String(body.phone ?? ""));
  const name = String(body.name ?? "").trim();
  const address = String(body.address ?? "").trim();
  const notes = String(body.notes ?? "").trim();
  let serviceId = body.service_id ? String(body.service_id) : null;
  let serviceName = String(body.service_name ?? "Cuci Kiloan");
  let unit = String(body.unit ?? "kg");
  const requestedQty = Math.max(1, Math.round(Number(body.quantity ?? 1)));
  const pickupType =
    body.pickup_type === "drop_off" ? "drop_off" : "pickup_delivery";
  const requestedPayMethod: "cash" | "qris_escrow" | "deposit" =
    body.payment_method === "qris_escrow"
      ? "qris_escrow"
      : body.payment_method === "deposit"
      ? "deposit"
      : "cash";
  const pickupSchedule = String(body.pickup_schedule ?? "Secepatnya").trim();
  const landmark = String(body.landmark ?? "").trim();
  const promoCode = body.promo_code ? String(body.promo_code).trim().toUpperCase() : null;

  if (!storeId || !isValidIndoPhone(phone) || !name) {
    return NextResponse.json(
      { error: "Nama dan Nomor HP valid (08..., 10-14 digit) wajib diisi." },
      { status: 400 }
    );
  }
  if (pickupType === "pickup_delivery" && !address) {
    return NextResponse.json(
      { error: "Alamat lengkap wajib diisi untuk layanan Antar Jemput." },
      { status: 400 }
    );
  }

  const finalAddress =
    pickupType === "drop_off" && !address ? "Antar Sendiri ke Toko" : address;

  const combinedNotes = [
    pickupType === "pickup_delivery"
      ? `Jadwal Jemput: ${pickupSchedule}`
      : `Perkiraan Datang: ${pickupSchedule}`,
    landmark ? `Patokan/Maps: ${landmark}` : "",
    notes ? `Catatan: ${notes}` : "",
  ]
    .filter(Boolean)
    .join(" • ");

  const admin = createAdminSupabase();
  if (!admin) {
    return NextResponse.json(
      { error: "Supabase belum dikonfigurasi." },
      { status: 500 }
    );
  }

  const { data: globalCfg } = await admin
    .from("platform_settings")
    .select("maintenance_mode, maintenance_message")
    .eq("id", "global")
    .maybeSingle();

  if (globalCfg?.maintenance_mode) {
    return NextResponse.json(
      {
        error:
          globalCfg.maintenance_message ||
          "Sistem sedang dalam pemeliharaan sementara.",
      },
      { status: 503 }
    );
  }

  const { data: storeMeta } = await admin
    .from("stores")
    .select("id, name, slug, token_points, telegram_chat_id")
    .eq("id", storeId)
    .maybeSingle();

  if (!storeMeta) {
    return NextResponse.json(
      { error: "Toko laundry tidak ditemukan." },
      { status: 404 }
    );
  }

  if ((storeMeta.token_points ?? 0) < SAAS_CONFIG.MANUAL_ORDER_TOKEN_COST) {
    return NextResponse.json(
      {
        error:
          "Toko belum bisa menerima pesanan online karena kuota token poin toko sedang habis. Silakan hubungi pemilik laundry via WhatsApp.",
      },
      { status: 402 }
    );
  }

  const { data: customer, error: custError } = await admin
    .from("customers")
    .upsert(
      {
        store_id: storeId,
        phone,
        name,
        address: finalAddress,
        notes: landmark || notes || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "store_id,phone" }
    )
    .select("id, deposit_balance")
    .single();

  if (custError || !customer) {
    return NextResponse.json(
      { error: custError?.message ?? "Gagal menyimpan data pelanggan." },
      { status: 500 }
    );
  }

  // Hitung harga pasti di server jika layanan bukan kiloan ('item' / 'paket')
  let finalQty = 1;
  let finalTotalPrice = 0;
  let isWeightConfirmed = false;
  let multiItemNotes = "";

  const rawItems = Array.isArray(body.items) ? body.items : null;
  if (rawItems && rawItems.length > 0) {
    const requestedIds = rawItems
      .map((it: Record<string, unknown>) => String(it.service_id ?? ""))
      .filter(Boolean);
    const [{ data: svcRows }, { data: storeCfg }] = await Promise.all([
      admin
        .from("services")
        .select("id, name, price, unit")
        .eq("store_id", storeId)
        .in("id", requestedIds),
      admin
        .from("stores")
        .select("delivery_fee, free_delivery_min")
        .eq("id", storeId)
        .maybeSingle(),
    ]);

    const svcMap = new Map((svcRows ?? []).map((s) => [s.id, s]));
    const resolved: {
      id: string;
      name: string;
      price: number;
      unit: string;
      qty: number;
    }[] = [];

    for (const it of rawItems as Record<string, unknown>[]) {
      const sid = String(it.service_id ?? "");
      const svc = svcMap.get(sid);
      if (!svc) continue;
      const qty =
        svc.unit === "kg"
          ? 1
          : Math.max(1, Math.round(Number(it.quantity ?? 1)));
      resolved.push({
        id: svc.id,
        name: svc.name,
        price: svc.price,
        unit: svc.unit,
        qty,
      });
    }

    if (resolved.length > 0) {
      serviceId = resolved[0].id;
      const hasKg = resolved.some((r) => r.unit === "kg");
      const allSameUnit = resolved.every((r) => r.unit === resolved[0].unit);

      serviceName =
        resolved.length === 1
          ? resolved[0].name
          : resolved.length === 2
          ? resolved
              .map((r) =>
                r.unit === "kg" ? r.name : `${r.name} (${r.qty} ${r.unit})`
              )
              .join(" + ")
          : `${resolved[0].name} + ${resolved.length - 1} layanan lainnya`;

      unit = resolved.length > 1 && !allSameUnit ? "paket" : resolved[0].unit;
      finalQty = allSameUnit
        ? resolved.reduce((s, r) => s + r.qty, 0)
        : resolved.length;

      if (!hasKg) {
        const subtotal = resolved.reduce((s, r) => s + r.price * r.qty, 0);
        const fee = storeCfg?.delivery_fee ?? 0;
        const freeMin = storeCfg?.free_delivery_min ?? 0;
        const applyDelivery =
          pickupType === "pickup_delivery" &&
          fee > 0 &&
          !(freeMin > 0 && subtotal >= freeMin);
        finalTotalPrice = subtotal + (applyDelivery ? fee : 0);
        isWeightConfirmed = true;
      }

      if (resolved.length > 1) {
        multiItemNotes = `Layanan: ${resolved
          .map((r) =>
            r.unit === "kg" ? `${r.name} (kg)` : `${r.name} (${r.qty} ${r.unit})`
          )
          .join(", ")}`;
      }
    }
  } else if (serviceId) {
    const [{ data: svc }, { data: storeCfg }] = await Promise.all([
      admin
        .from("services")
        .select("name, price, unit")
        .eq("id", serviceId)
        .eq("store_id", storeId)
        .maybeSingle(),
      admin
        .from("stores")
        .select("delivery_fee, free_delivery_min")
        .eq("id", storeId)
        .maybeSingle(),
    ]);

    if (svc) {
      serviceName = svc.name;
      unit = svc.unit;
      if (svc.unit !== "kg") {
        finalQty = requestedQty;
        const subtotal = Math.round(svc.price * finalQty);
        const fee = storeCfg?.delivery_fee ?? 0;
        const freeMin = storeCfg?.free_delivery_min ?? 0;
        const applyDelivery =
          pickupType === "pickup_delivery" &&
          fee > 0 &&
          !(freeMin > 0 && subtotal >= freeMin);
        finalTotalPrice = subtotal + (applyDelivery ? fee : 0);
        isWeightConfirmed = true;
      }
    }
  }

  const orderCode =
    "EC" +
    new Date().toISOString().slice(2, 4) +
    String(Math.floor(100000 + Math.random() * 900000));

  const fullNotes = [multiItemNotes, combinedNotes]
    .filter(Boolean)
    .join(" • ");

  let appliedPromoCode: string | null = null;
  let appliedDiscountAmount = 0;

  if (promoCode) {
    const { data: promo } = await admin
      .from("promos")
      .select("*")
      .eq("store_id", storeId)
      .eq("code", promoCode)
      .eq("is_active", true)
      .maybeSingle();

    const notExpired =
      !promo?.expires_at || new Date(promo.expires_at).getTime() >= Date.now();
    const withinLimit =
      !promo?.usage_limit || promo.used_count < promo.usage_limit;

    if (promo && notExpired && withinLimit) {
      appliedPromoCode = promo.code;
      if (isWeightConfirmed && finalTotalPrice > 0) {
        if (finalTotalPrice >= (promo.min_order ?? 0)) {
          if (promo.discount_type === "percent") {
            appliedDiscountAmount = Math.round(
              (finalTotalPrice * promo.discount_value) / 100
            );
            if (promo.max_discount > 0) {
              appliedDiscountAmount = Math.min(
                appliedDiscountAmount,
                promo.max_discount
              );
            }
          } else {
            appliedDiscountAmount = Math.min(
              finalTotalPrice,
              promo.discount_value
            );
          }
          finalTotalPrice = Math.max(0, finalTotalPrice - appliedDiscountAmount);
        }
      }
      await admin
        .from("promos")
        .update({ used_count: (promo.used_count ?? 0) + 1 })
        .eq("id", promo.id);
    }
  }

  let finalPayMethod: "cash" | "qris_escrow" | "deposit" = "cash";
  let finalPayStatus: "unpaid" | "paid" = "unpaid";
  let finalPaidAmount = 0;
  let updatedDepositBalance: number | undefined = undefined;

  if (isWeightConfirmed && finalTotalPrice > 0) {
    if (requestedPayMethod === "deposit") {
      const currentDeposit = customer.deposit_balance ?? 0;
      if (currentDeposit < finalTotalPrice) {
        return NextResponse.json(
          {
            error: `Saldo deposit member tidak mencukupi (tersedia Rp${currentDeposit.toLocaleString(
              "id-ID"
            )}, butuh Rp${finalTotalPrice.toLocaleString("id-ID")}).`,
          },
          { status: 400 }
        );
      }
      updatedDepositBalance = currentDeposit - finalTotalPrice;
      await admin
        .from("customers")
        .update({
          deposit_balance: updatedDepositBalance,
          updated_at: new Date().toISOString(),
        })
        .eq("id", customer.id);
      finalPayMethod = "deposit";
      finalPayStatus = "paid";
      finalPaidAmount = finalTotalPrice;
    } else if (requestedPayMethod === "qris_escrow") {
      finalPayMethod = "qris_escrow";
    }
  }

  const { data: order, error: orderError } = await admin
    .from("orders")
    .insert({
      store_id: storeId,
      order_code: orderCode,
      customer_id: customer.id,
      customer_name: name,
      customer_phone: phone,
      customer_address: finalAddress,
      service_id: serviceId,
      service_name: serviceName,
      quantity: finalQty,
      unit,
      total_price: finalTotalPrice,
      paid_amount: finalPaidAmount,
      pickup_type: pickupType,
      order_source: "online",
      status: "received",
      payment_status: finalPayStatus,
      payment_method: finalPayMethod,
      is_weight_confirmed: isWeightConfirmed,
      ...(appliedPromoCode
        ? { promo_code: appliedPromoCode, discount_amount: appliedDiscountAmount }
        : {}),
      notes: fullNotes || null,
    })
    .select("*")
    .single();

  if (orderError) {
    return NextResponse.json({ error: orderError.message }, { status: 500 });
  }

  // Potong 2 token poin pemilik laundry secara atomic (berlaku untuk order Link-in-Bio juga)
  let nextTokens = Math.max(
    0,
    (storeMeta.token_points ?? 0) - SAAS_CONFIG.MANUAL_ORDER_TOKEN_COST
  );
  const { data: rpcRemaining, error: rpcErr } = await admin.rpc(
    "deduct_manual_order_tokens",
    {
      p_store_id: storeId,
      p_cost: SAAS_CONFIG.MANUAL_ORDER_TOKEN_COST,
    }
  );
  if (!rpcErr && typeof rpcRemaining === "number") {
    if (rpcRemaining < 0) {
      await admin.from("orders").delete().eq("id", order.id);
      return NextResponse.json(
        {
          error:
            "Kuota token poin toko tidak mencukupi. Silakan hubungi pemilik laundry via WhatsApp.",
        },
        { status: 402 }
      );
    }
    nextTokens = rpcRemaining;
  } else if (rpcErr) {
    await admin
      .from("stores")
      .update({
        token_points: nextTokens,
        updated_at: new Date().toISOString(),
      })
      .eq("id", storeId);
  }

  if (nextTokens < 10 && storeMeta.slug) {
    await sendNtfyNotification({
      topic: getStoreNtfyTopic(storeId, storeMeta.slug),
      title: `Token Poin Menipis — ${storeMeta.name}`,
      message:
        nextTokens === 0
          ? "Token Poin toko habis (0 poin). Pesanan baru sementara tertahan sampai isi ulang."
          : `Sisa Token Poin tinggal ${nextTokens} poin. Segera isi ulang di menu Token & Keuangan.`,
      priority: "high",
    });
  }

  if (finalPayMethod === "deposit" && updatedDepositBalance !== undefined) {
    await admin.from("deposit_mutations").insert({
      store_id: storeId,
      customer_id: customer.id,
      order_id: order.id,
      type: "deduct",
      amount: finalTotalPrice,
      balance_after: updatedDepositBalance,
      notes: `Pembayaran Order Online ${orderCode}`,
    });
  }

  // Kirim notifikasi Telegram & ntfy ke pemilik toko
  const { data: storeTg } = await admin
    .from("stores")
    .select("name, slug, telegram_chat_id")
    .eq("id", storeId)
    .maybeSingle();

  const methodLabel =
    pickupType === "pickup_delivery" ? "Antar Jemput" : "Antar Sendiri";

  if (storeTg?.telegram_chat_id) {
    await sendTelegramMessage(
      storeTg.telegram_chat_id,
      `🧺 <b>Pesanan Online Baru (#${orderCode})</b>\n• Toko: ${storeTg.name}\n• Pelanggan: <b>${name}</b> (${phone})\n• Layanan: ${serviceName} (${methodLabel})\n• Alamat: ${finalAddress}\n${combinedNotes ? `• Info: ${combinedNotes}` : ""}`
    );
  }

  if (storeTg?.slug) {
    await sendNtfyNotification({
      topic: getStoreNtfyTopic(storeId, storeTg.slug),
      title: `Pesanan Baru #${orderCode} — ${storeTg.name}`,
      message: `${name} (${phone}) memesan ${serviceName} (${methodLabel}).`,
      priority: "high",
    });
  }

  return NextResponse.json({
    order,
    ...(updatedDepositBalance !== undefined
      ? { deposit_balance: updatedDepositBalance }
      : {}),
  });
}
