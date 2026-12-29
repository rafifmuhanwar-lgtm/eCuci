import https from "node:https";

/**
 * Helper pengiriman pesan Bot Telegram untuk eCuci.
 * Menggunakan node:https dengan family: 4 (IPv4) agar tidak terkena timeout IPv6 di Windows/Node.
 */
function postTelegramApi(
  method: string,
  payload: Record<string, unknown>
): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return Promise.resolve(false);

  const body = JSON.stringify(payload);

  return new Promise((resolve) => {
    const req = https.request(
      `https://api.telegram.org/bot${token}/${method}`,
      {
        method: "POST",
        family: 4,
        timeout: 8000,
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body),
        },
      },
      (res) => {
        res.resume();
        resolve((res.statusCode ?? 500) >= 200 && (res.statusCode ?? 500) < 300);
      }
    );

    req.on("timeout", () => {
      req.destroy();
      resolve(false);
    });
    req.on("error", () => resolve(false));

    req.write(body);
    req.end();
  });
}

export async function sendTelegramMessage(
  chatId: string | number | null | undefined,
  text: string,
  replyMarkup?: Record<string, unknown>
) {
  if (!chatId) return false;
  return postTelegramApi("sendMessage", {
    chat_id: String(chatId).trim(),
    text,
    parse_mode: "HTML",
    ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
  });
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
  await postTelegramApi("answerCallbackQuery", {
    callback_query_id: callbackQueryId,
    text,
    show_alert: true,
  });
}
