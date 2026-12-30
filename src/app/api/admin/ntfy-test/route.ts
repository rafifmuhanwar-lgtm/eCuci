import { NextResponse } from "next/server";
import { getAuthenticatedOwnerStore } from "@/lib/supabase/owner-auth";
import { getStoreNtfyTopic, sendNtfyNotification } from "@/lib/ntfy";

export async function POST() {
  const ctx = await getAuthenticatedOwnerStore();
  if (!ctx || !ctx.store) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const topic = getStoreNtfyTopic(ctx.store.id, ctx.store.slug);
  const ok = await sendNtfyNotification({
    topic,
    title: `Tes Notif eCuci — ${ctx.store.name}`,
    message:
      "Berhasil terhubung! Notifikasi pesanan baru & QRIS lunas akan muncul otomatis di HP kamu.",
    priority: "high",
  });

  if (!ok) {
    return NextResponse.json(
      { error: "Gagal mengirim tes notifikasi ke ntfy.sh." },
      { status: 502 }
    );
  }

  return NextResponse.json({ ok: true, topic });
}
