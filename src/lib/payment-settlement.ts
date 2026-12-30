import { SupabaseClient } from "@supabase/supabase-js";
import { SAAS_CONFIG, formatRupiah } from "./types";
import { getStoreNtfyTopic, sendNtfyNotification } from "./ntfy";
import { notifyMasterTelegram, sendTelegramMessage } from "./telegram";

/**
 * Memproses penyelesaian payment_intent (Order Escrow, Deposit Token Poin, atau Langganan Pro).
 * Dipakai bersama oleh Webhook Payhook Android dan verifikasi manual Master Portal.
 */
export async function settlePaymentIntent(
  admin: SupabaseClient,
  intent: {
    id: string;
    store_id: string;
    order_id?: string | null;
    intent_type: "order" | "token_deposit" | "subscription";
    base_amount: number;
    token_amount: number;
  }
) {
  const nowIso = new Date().toISOString();

  await admin
    .from("payment_intents")
    .update({ status: "PAID", paid_at: nowIso })
    .eq("id", intent.id);

  const { data: store } = await admin
    .from("stores")
    .select("id, name, slug, escrow_balance, token_points, plan, plan_expires_at, telegram_chat_id")
    .eq("id", intent.store_id)
    .single();

  if (!store) return;

  if (intent.intent_type === "order" && intent.order_id) {
    const { data: ord } = await admin
      .from("orders")
      .select("total_price, paid_amount")
      .eq("id", intent.order_id)
      .maybeSingle();

    const newPaid = (ord?.paid_amount ?? 0) + intent.base_amount;
    const isFullyPaid = ord ? newPaid >= ord.total_price : true;

    await admin
      .from("orders")
      .update({
        paid_amount: newPaid,
        payment_status: isFullyPaid ? "paid" : "unpaid",
        payment_method: "qris_escrow",
        updated_at: nowIso,
      })
      .eq("id", intent.order_id);

    const { error: rpcErr } = await admin.rpc("increment_store_balances", {
      p_store_id: store.id,
      p_escrow_delta: intent.base_amount,
      p_token_delta: 0,
    });
    if (rpcErr) {
      await admin
        .from("stores")
        .update({
          escrow_balance: (store.escrow_balance || 0) + intent.base_amount,
          updated_at: nowIso,
        })
        .eq("id", store.id);
    }

    await notifyMasterTelegram(
      `💰 <b>QRIS Order Lunas</b>\n• Toko: <b>${store.name}</b>\n• Masuk Saldo: <b>${formatRupiah(intent.base_amount)}</b>`
    );
    if (store.telegram_chat_id) {
      await sendTelegramMessage(
        store.telegram_chat_id,
        `✅ <b>Pembayaran QRIS Diterima!</b>\nSaldo toko bertambah <b>${formatRupiah(intent.base_amount)}</b>.`
      );
    }
    if (store.slug) {
      await sendNtfyNotification({
        topic: getStoreNtfyTopic(store.id, store.slug),
        title: `QRIS Lunas — ${store.name}`,
        message: `Pembayaran QRIS sebesar ${formatRupiah(
          intent.base_amount
        )} diterima (masuk Settlement H+1).`,
        priority: "high",
      });
    }
  } else if (intent.intent_type === "token_deposit") {
    const { error: rpcErr } = await admin.rpc("increment_store_balances", {
      p_store_id: store.id,
      p_escrow_delta: 0,
      p_token_delta: intent.token_amount,
    });
    if (rpcErr) {
      await admin
        .from("stores")
        .update({
          token_points: (store.token_points || 0) + intent.token_amount,
          updated_at: nowIso,
        })
        .eq("id", store.id);
    }

    await notifyMasterTelegram(
      `🪙 <b>Deposit Token Poin Lunas</b>\n• Toko: <b>${store.name}</b>\n• Nominal: <b>${formatRupiah(intent.base_amount)}</b> (+${intent.token_amount} Poin)`
    );
    if (store.slug) {
      await sendNtfyNotification({
        topic: getStoreNtfyTopic(store.id, store.slug),
        title: `Top Up +${intent.token_amount} Token Poin Berhasil!`,
        message: `Pembayaran ${formatRupiah(
          intent.base_amount
        )} lunas. Saldo token poin ${store.name} sudah bertambah.`,
        priority: "high",
      });
    }
  } else if (intent.intent_type === "subscription") {
    const currentExp = store.plan_expires_at
      ? new Date(store.plan_expires_at).getTime()
      : 0;
    const baseTime = currentExp > Date.now() ? currentExp : Date.now();
    const nextExp = new Date(
      baseTime + 30 * 24 * 60 * 60 * 1000
    ).toISOString();

    await admin
      .from("stores")
      .update({
        plan: "pro",
        plan_expires_at: nextExp,
        updated_at: nowIso,
      })
      .eq("id", store.id);

    const { error: rpcErr } = await admin.rpc("increment_store_balances", {
      p_store_id: store.id,
      p_escrow_delta: 0,
      p_token_delta: SAAS_CONFIG.PRO_BONUS_TOKENS,
    });
    if (rpcErr) {
      await admin
        .from("stores")
        .update({
          token_points:
            (store.token_points || 0) + SAAS_CONFIG.PRO_BONUS_TOKENS,
          updated_at: nowIso,
        })
        .eq("id", store.id);
    }

    await notifyMasterTelegram(
      `👑 <b>Langganan Pro 99k Aktif!</b>\n• Toko: <b>${store.name}</b>\n• Nominal: <b>${formatRupiah(intent.base_amount)}</b> (+${SAAS_CONFIG.PRO_BONUS_TOKENS} Poin)`
    );
    if (store.slug) {
      await sendNtfyNotification({
        topic: getStoreNtfyTopic(store.id, store.slug),
        title: `Paket eCuci Pro Aktif — ${store.name}`,
        message: `Langganan Pro 30 hari & bonus +${SAAS_CONFIG.PRO_BONUS_TOKENS} Token Poin sudah aktif!`,
        priority: "high",
      });
    }
  }
}
