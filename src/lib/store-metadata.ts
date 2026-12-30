import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { createAdminSupabase } from "@/lib/supabase/admin";

export async function buildStoreOpenGraphMetadata(
  slug: string
): Promise<Metadata> {
  "use cache";
  cacheLife("minutes");
  const cleanSlug = slug.toLowerCase();
  const fallbackTitle = `Pesan Laundry Online — eCuci`;
  const fallbackDesc =
    "Pesan antar jemput laundry, cek nota digital, dan pantau status cucian secara real-time.";

  try {
    const admin = createAdminSupabase();
    if (!admin) {
      return { title: fallbackTitle, description: fallbackDesc };
    }
    const { data: store } = await admin
      .from("stores")
      .select("name, address, open_hour, close_hour")
      .eq("slug", cleanSlug)
      .maybeSingle();

    if (!store) {
      return { title: fallbackTitle, description: fallbackDesc };
    }

    const title = `${store.name} — Pesan Laundry & Cek Nota Online`;
    const description = `Pesan laundry antar-jemput di ${store.name} (${store.address}). Buka ${store.open_hour ?? "08:00"}–${store.close_hour ?? "21:00"}. Praktis, transparan & bisa bayar QRIS.`;

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        type: "website",
        locale: "id_ID",
        siteName: store.name,
      },
      twitter: {
        card: "summary",
        title,
        description,
      },
    };
  } catch {
    return { title: fallbackTitle, description: fallbackDesc };
  }
}
