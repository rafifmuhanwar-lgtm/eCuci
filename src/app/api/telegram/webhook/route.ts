import { NextResponse } from "next/server";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { getStoreNtfyTopic, sendNtfyNotification } from "@/lib/ntfy";
import { settlePaymentIntent } from "@/lib/payment-settlement";
import {
  answerTelegramCallback,
  clearTelegramInlineKeyboard,
  sendTelegramMessage,
} from "@/lib/telegram";
import { formatRupiah } from "@/lib/types";

export async function POST(request: Request) {
  const update = await request.json();

  // 1. Handle /start command -> balas dengan Chat ID pengirim
  if (update.message?.text?.startsWith("/start")) {
    const chatId = update.message.chat?.id;
    const firstName = update.message.from?.first_name ?? "Kak";
    if (chatId) {
      await sendTelegramMessage(
        chatId,
        `Halo ${firstName}! 👋\n\n<b>Chat ID Telegram kamu:</b> <code>${chatId}</code>\n\nSalin angka tersebut ke Pengaturan Toko eCuci (untuk notif order masuk) atau ke <code>TELEGRAM_ADMIN_CHAT_ID</code> (untuk Master Admin).`
      );
    }
    return NextResponse.json({ ok: true });
  }

  // 1b. Handle perintah QRIS Master Admin (/qris, /qris1, /qris2, /qrismix)
  const msgText = String(update.message?.text ?? "").trim();
  if (msgText.startsWith("/qris")) {
    const adminChatId = process.env.TELEGRAM_ADMIN_CHAT_ID;
    const chatId = String(update.message?.chat?.id ?? "");
    if (adminChatId && chatId !== String(adminChatId).trim()) {
      await sendTelegramMessage(chatId, "Akses khusus Master Admin eCuci.");
      return NextResponse.json({ ok: true });
    }

    const admin = createAdminSupabase();
    if (!admin) {
      await sendTelegramMessage(chatId, "Supabase belum dikonfigurasi.");
      return NextResponse.json({ ok: true });
    }

    let nextMode: "qris1" | "qris2" | "mix" | null = null;
    if (msgText.startsWith("/qris1")) nextMode = "qris1";
    else if (msgText.startsWith("/qris2")) nextMode = "qris2";
    else if (msgText.startsWith("/qrismix")) nextMode = "mix";

    if (nextMode) {
      await admin
        .from("platform_settings")
        .update({ qris_mode: nextMode, updated_at: new Date().toISOString() })
        .eq("id", "global");
    }

    const { data: cfg } = await admin
      .from("platform_settings")
      .select("qris_mode")
      .eq("id", "global")
      .maybeSingle();

    const activeMode = cfg?.qris_mode ?? "qris1";
    const modeLabel =
      activeMode === "qris2"
        ? "QRIS 2 (KreaWords)"
        : activeMode === "mix"
        ? "Campur / Mix (QRIS 1 & 2)"
        : "QRIS 1 (Utama)";

    await sendTelegramMessage(
      chatId,
      `💳 <b>Mode Master QRIS Aktif:</b> <code>${modeLabel}</code>\n\nPilih mode QRIS atau gunakan perintah:\n• /qris1 — Gunakan QRIS 1\n• /qris2 — Gunakan QRIS 2\n• /qrismix — Campur QRIS 1 & 2`,
      {
        inline_keyboard: [
          [
            { text: "1️⃣ QRIS 1", callback_data: "set_qris:qris1" },
            { text: "2️⃣ QRIS 2", callback_data: "set_qris:qris2" },
            { text: "🔀 Campur", callback_data: "set_qris:mix" },
          ],
        ],
      }
    );
    return NextResponse.json({ ok: true });
  }

  // 2. Handle tombol Inline Keyboard (Withdraw, Verifikasi QRIS, Mode QRIS)
  const cb = update.callback_query;
  if (cb?.data) {
    const adminChatId = process.env.TELEGRAM_ADMIN_CHAT_ID;
    const fromChatId = String(cb.message?.chat?.id ?? "");
    if (adminChatId && fromChatId !== String(adminChatId).trim()) {
      await answerTelegramCallback(cb.id, "Akses khusus Master Admin!");
      return NextResponse.json({ ok: true });
    }

    const [action, targetId] = String(cb.data).split(":");

    if (
      action === "set_qris" &&
      (targetId === "qris1" || targetId === "qris2" || targetId === "mix")
    ) {
      const admin = createAdminSupabase();
      if (admin) {
        await admin
          .from("platform_settings")
          .update({ qris_mode: targetId, updated_at: new Date().toISOString() })
          .eq("id", "global");
        const label =
          targetId === "qris2"
            ? "QRIS 2 (KreaWords)"
            : targetId === "mix"
            ? "Campur (QRIS 1 & 2)"
            : "QRIS 1 (Utama)";
        await clearTelegramInlineKeyboard(fromChatId, cb.message?.message_id);
        await answerTelegramCallback(cb.id, `Mode QRIS diubah ke ${label}`);
        await sendTelegramMessage(
          fromChatId,
          `✅ Mode Master QRIS sekarang: <b>${label}</b>`
        );
      }
      return NextResponse.json({ ok: true });
    }

    if (
      (action === "intent_verify" || action === "intent_reject") &&
      targetId
    ) {
      const admin = createAdminSupabase();
      if (!admin) {
        await answerTelegramCallback(cb.id, "Supabase belum dikonfigurasi.");
        return NextResponse.json({ ok: true });
      }
      const { data: intent } = await admin
        .from("payment_intents")
        .select("*")
        .eq("id", targetId)
        .maybeSingle();

      if (!intent) {
        await answerTelegramCallback(cb.id, "Tagihan tidak ditemukan.");
        return NextResponse.json({ ok: true });
      }
      if (intent.status !== "PENDING") {
        await answerTelegramCallback(
          cb.id,
          `Tagihan sudah berstatus ${intent.status}.`
        );
        return NextResponse.json({ ok: true });
      }

      if (action === "intent_verify") {
        await settlePaymentIntent(admin, intent);
        await clearTelegramInlineKeyboard(fromChatId, cb.message?.message_id);
        await answerTelegramCallback(cb.id, "Pembayaran berhasil diverifikasi LUNAS!");
        await sendTelegramMessage(
          fromChatId,
          `✅ Tagihan <b>${formatRupiah(intent.total_amount)}</b> berhasil diverifikasi <b>LUNAS</b>.`
        );
      } else {
        await admin
          .from("payment_intents")
          .update({ status: "EXPIRED" })
          .eq("id", intent.id);

        if (intent.intent_type === "order" && intent.order_id) {
          const { data: ord } = await admin
            .from("orders")
            .select("id, payment_status, paid_amount")
            .eq("id", intent.order_id)
            .maybeSingle();
          if (
            ord &&
            ord.payment_status === "unpaid" &&
            (ord.paid_amount ?? 0) === 0
          ) {
            await admin
              .from("orders")
              .update({
                status: "cancelled",
                updated_at: new Date().toISOString(),
              })
              .eq("id", ord.id);
          }
        }

        await clearTelegramInlineKeyboard(fromChatId, cb.message?.message_id);
        await answerTelegramCallback(cb.id, "Tagihan ditolak / dibatalkan.");
        await sendTelegramMessage(
          fromChatId,
          `❌ Tagihan <b>${formatRupiah(intent.total_amount)}</b> ditandai <b>DITOLAK / EXPIRED</b>.`
        );
      }
      return NextResponse.json({ ok: true });
    }

    const wdId = targetId;
    if (
      (action === "wd_approve" || action === "wd_reject") &&
      wdId
    ) {
      const admin = createAdminSupabase();
      if (!admin) {
        await answerTelegramCallback(cb.id, "Supabase belum dikonfigurasi.");
        return NextResponse.json({ ok: true });
      }

      const { data: wd } = await admin
        .from("withdrawals")
        .select("*")
        .eq("id", wdId)
        .maybeSingle();

      if (!wd) {
        await answerTelegramCallback(cb.id, "Data penarikan tidak ditemukan.");
        return NextResponse.json({ ok: true });
      }

      if (wd.status !== "pending") {
        await answerTelegramCallback(
          cb.id,
          `Sudah diproses sebelumnya (${wd.status}).`
        );
        return NextResponse.json({ ok: true });
      }

      const nextStatus = action === "wd_approve" ? "completed" : "rejected";
      await admin
        .from("withdrawals")
        .update({ status: nextStatus })
        .eq("id", wdId);

      if (nextStatus === "rejected") {
        const { error: rpcErr } = await admin.rpc("increment_store_balances", {
          p_store_id: wd.store_id,
          p_escrow_delta: wd.gross_amount,
          p_token_delta: 0,
        });
        if (rpcErr) {
          const { data: st } = await admin
            .from("stores")
            .select("escrow_balance")
            .eq("id", wd.store_id)
            .single();
          if (st) {
            await admin
              .from("stores")
              .update({
                escrow_balance: (st.escrow_balance || 0) + wd.gross_amount,
              })
              .eq("id", wd.store_id);
          }
        }
      }

      await clearTelegramInlineKeyboard(fromChatId, cb.message?.message_id);
      await answerTelegramCallback(
        cb.id,
        nextStatus === "completed"
          ? "Withdraw ditandai SUDAH TRANSFER!"
          : `Withdraw DITOLAK & ${formatRupiah(wd.gross_amount)} dikembalikan.`
      );

      const { data: wdStore } = await admin
        .from("stores")
        .select("id, name, slug")
        .eq("id", wd.store_id)
        .maybeSingle();

      if (wdStore?.slug) {
        await sendNtfyNotification({
          topic: getStoreNtfyTopic(wdStore.id, wdStore.slug),
          title:
            nextStatus === "completed"
              ? `Dana Cair ${formatRupiah(wd.net_amount)} — ${wdStore.name}`
              : `Penarikan Ditolak — ${wdStore.name}`,
          message:
            nextStatus === "completed"
              ? `Penarikan ke ${wd.bank_name} (${wd.account_number}) sudah ditransfer.`
              : `Penarikan ${formatRupiah(
                  wd.gross_amount
                )} ditolak dan saldo sudah dikembalikan ke akun toko.`,
          priority: "high",
        });
      }
      await sendTelegramMessage(
        fromChatId,
        nextStatus === "completed"
          ? `✅ Withdraw <b>${formatRupiah(wd.net_amount)}</b> (${wd.bank_name}) ditandai <b>SELESAI</b>.`
          : `❌ Withdraw <b>${formatRupiah(wd.gross_amount)}</b> <b>DITOLAK</b> & saldo dikembalikan.`
      );
    }
  }

  return NextResponse.json({ ok: true });
}
