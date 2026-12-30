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

export async function clearTelegramInlineKeyboard(
  chatId: string | number,
  messageId: number | undefined
) {
  if (!chatId || !messageId) return false;
  return postTelegramApi("editMessageReplyMarkup", {
    chat_id: String(chatId).trim(),
    message_id: messageId,
    reply_markup: { inline_keyboard: [] },
  });
}

export async function sendTelegramPhoto(
  chatId: string | number | null | undefined,
  photoBuffer: Buffer,
  filename: string,
  mimeType: string,
  caption: string,
  replyMarkup?: Record<string, unknown>
): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token || !chatId) return false;

  const boundary = `----eCuciBoundary${Date.now()}`;
  const chunks: Buffer[] = [];

  const pushField = (name: string, value: string) => {
    chunks.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`
      )
    );
  };

  pushField("chat_id", String(chatId).trim());
  pushField("caption", caption);
  pushField("parse_mode", "HTML");
  if (replyMarkup) {
    pushField("reply_markup", JSON.stringify(replyMarkup));
  }

  chunks.push(
    Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="photo"; filename="${filename}"\r\nContent-Type: ${mimeType}\r\n\r\n`
    )
  );
  chunks.push(photoBuffer);
  chunks.push(Buffer.from(`\r\n--${boundary}--\r\n`));

  const body = Buffer.concat(chunks);

  return new Promise((resolve) => {
    const req = https.request(
      `https://api.telegram.org/bot${token}/sendPhoto`,
      {
        method: "POST",
        family: 4,
        timeout: 12000,
        headers: {
          "Content-Type": `multipart/form-data; boundary=${boundary}`,
          "Content-Length": body.length,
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
