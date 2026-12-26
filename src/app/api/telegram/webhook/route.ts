import { NextResponse } from "next/server";
import { createAdminSupabase } from "@/lib/supabase/admin";
import {
  answerTelegramCallback,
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

  // 2. Handle tombol Inline Keyboard Withdraw (khusus Master Admin)
  const cb = update.callback_query;
  if (cb?.data) {
    const adminChatId = process.env.TELEGRAM_ADMIN_CHAT_ID;
    const fromChatId = String(cb.message?.chat?.id ?? "");
    if (adminChatId && fromChatId !== String(adminChatId).trim()) {
      await answerTelegramCallback(cb.id, "Akses khusus Master Admin!");
      return NextResponse.json({ ok: true });
    }

    const [action, wdId] = String(cb.data).split(":");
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

      await answerTelegramCallback(
        cb.id,
        nextStatus === "completed"
          ? "Withdraw ditandai SUDAH TRANSFER!"
          : `Withdraw DITOLAK & ${formatRupiah(wd.gross_amount)} dikembalikan.`
      );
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
