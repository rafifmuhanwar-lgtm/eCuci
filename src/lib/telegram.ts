/**
 * Helper pengiriman pesan Bot Telegram untuk eCuci.
 * Tidak melempar error agar proses utama (order/webhook) tetap berjalan aman.
 */
export async function sendTelegramMessage(
  chatId: string | number | null | undefined,
  text: string,
  replyMarkup?: Record<string, unknown>
) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token || !chatId) return false;

  try {
    const res = await fetch(
      `https://api.telegram.org/bot${token}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: String(chatId).trim(),
          text,
          parse_mode: "HTML",
          ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
        }),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function notifyMasterTelegram(
  text: string,
  replyMarkup?: Record<string, unknown>
) {
  const adminChatId = process.env.TELEGRAM_ADMIN_CHAT_ID;
  if (!adminChatId) return false;
  return sendTelegramMessage(adminChatId, text, replyMarkup);
}

export async function answerTelegramCallback(
  callbackQueryId: string,
  text: string
) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return;
  try {
    await fetch(`https://api.telegram.org/bot${token}/answerCallbackQuery`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        callback_query_id: callbackQueryId,
        text,
        show_alert: true,
      }),
    });
  } catch {
    // Ignore
  }
}
