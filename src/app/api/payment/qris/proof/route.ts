import { NextResponse } from "next/server";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { getStoreNtfyTopic, sendNtfyNotification } from "@/lib/ntfy";
import { notifyMasterTelegram, sendTelegramPhoto } from "@/lib/telegram";
import { formatRupiah } from "@/lib/types";

export async function POST(request: Request) {
  const admin = createAdminSupabase();
  if (!admin) {
    return NextResponse.json(
      { error: "Supabase belum dikonfigurasi." },
      { status: 500 }
    );
  }

  const formData = await request.formData();
  const intentId = String(formData.get("intent_id") ?? "").trim();
  const action = String(formData.get("action") ?? "confirm");
  const note = String(formData.get("note") ?? "").trim();
  const file = formData.get("file");

  if (!intentId) {
    return NextResponse.json(
      { error: "intent_id wajib ada." },
      { status: 400 }
    );
  }

  const { data: intent } = await admin
    .from("payment_intents")
    .select("*")
    .eq("id", intentId)
    .maybeSingle();

  if (!intent) {
    return NextResponse.json(
      { error: "Tagihan tidak ditemukan." },
      { status: 404 }
    );
  }

  if (intent.status === "PAID") {
    return NextResponse.json({ ok: true, already_paid: true });
  }

  const [{ data: store }, { data: ord }] = await Promise.all([
    admin
      .from("stores")
      .select("name, slug")
      .eq("id", intent.store_id)
      .maybeSingle(),
    intent.order_id
      ? admin
          .from("orders")
          .select("order_code, customer_name")
          .eq("id", intent.order_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const berita =
    intent.intent_type === "order"
      ? `Order #${ord?.order_code ?? "-"} (${ord?.customer_name ?? "Pelanggan"})`
      : intent.intent_type === "subscription"
      ? `Upgrade eCuci Pro (30 Hari)`
      : `Top Up ${intent.token_amount} Token Poin`;

  const caption = [
    action === "proof"
      ? `📸 <b>BUKTI TRANSFER / KENDALA QRIS</b>`
      : `🔔 <b>KONFIRMASI "SAYA SUDAH BAYAR"</b>`,
    `• Toko: <b>${store?.name ?? "-"}</b>`,
    `• Berita: <b>${berita}</b>`,
    `• Total Transfer: <b>${formatRupiah(intent.total_amount)}</b> (Kode Unik Rp${intent.unique_code})`,
    note ? `• Catatan: ${note}` : "",
    `\nKlik tombol di bawah untuk memverifikasi langsung:`,
  ]
    .filter(Boolean)
    .join("\n");

  const replyMarkup = {
    inline_keyboard: [
      [
        {
          text: "✅ Verifikasi Lunas",
          callback_data: `intent_verify:${intent.id}`,
        },
        {
          text: "❌ Tolak / Belum Masuk",
          callback_data: `intent_reject:${intent.id}`,
        },
      ],
    ],
  };

  const adminChatId = process.env.TELEGRAM_ADMIN_CHAT_ID;
  if (file instanceof File && file.size > 0 && adminChatId) {
    const buffer = Buffer.from(await file.arrayBuffer());
    await sendTelegramPhoto(
      adminChatId,
      buffer,
      file.name || "bukti-qris.jpg",
      file.type || "image/jpeg",
      caption,
      replyMarkup
    );
  } else {
    await notifyMasterTelegram(caption, replyMarkup);
  }

  if (intent.intent_type === "order" && store?.slug) {
    await sendNtfyNotification({
      topic: getStoreNtfyTopic(intent.store_id, store.slug),
      title:
        action === "proof"
          ? `Bukti Transfer QRIS — ${store.name}`
          : `Konfirmasi Bayar QRIS — ${store.name}`,
      message: `${berita} sebesar ${formatRupiah(
        intent.total_amount
      )} sedang menunggu pengecekan.${note ? ` Catatan: ${note}` : ""}`,
      priority: "high",
    });
  }

  return NextResponse.json({ ok: true });
}
