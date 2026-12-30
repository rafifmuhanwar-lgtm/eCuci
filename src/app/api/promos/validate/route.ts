import { NextResponse } from "next/server";
import { createAdminSupabase } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const storeId = searchParams.get("storeId") ?? "";
  const code = (searchParams.get("code") ?? "").trim().toUpperCase();
  const subtotal = Math.max(0, Math.round(Number(searchParams.get("subtotal") ?? 0)));

  if (!storeId || !code) {
    return NextResponse.json(
      { error: "Kode promo wajib diisi." },
      { status: 400 }
    );
  }

  const admin = createAdminSupabase();
  if (!admin) {
    return NextResponse.json(
      { error: "Supabase belum dikonfigurasi." },
      { status: 500 }
    );
  }

  const { data: promo } = await admin
    .from("promos")
    .select("*")
    .eq("store_id", storeId)
    .eq("code", code)
    .eq("is_active", true)
    .maybeSingle();

  if (!promo) {
    return NextResponse.json(
      { error: "Kode promo tidak ditemukan atau tidak aktif." },
      { status: 404 }
    );
  }

  if (promo.expires_at && new Date(promo.expires_at).getTime() < Date.now()) {
    return NextResponse.json(
      { error: "Kode promo sudah kedaluwarsa." },
      { status: 400 }
    );
  }

  if (promo.usage_limit > 0 && promo.used_count >= promo.usage_limit) {
    return NextResponse.json(
      { error: "Kuota penggunaan kode promo ini sudah habis." },
      { status: 400 }
    );
  }

  if (subtotal > 0 && promo.min_order > 0 && subtotal < promo.min_order) {
    return NextResponse.json(
      {
        error: `Minimal transaksi Rp${promo.min_order.toLocaleString("id-ID")} untuk memakai kode ini.`,
      },
      { status: 400 }
    );
  }

  let discountAmount = 0;
  if (subtotal > 0) {
    if (promo.discount_type === "percent") {
      discountAmount = Math.round((subtotal * promo.discount_value) / 100);
      if (promo.max_discount > 0) {
        discountAmount = Math.min(discountAmount, promo.max_discount);
      }
    } else {
      discountAmount = Math.min(subtotal, promo.discount_value);
    }
  }

  return NextResponse.json({
    valid: true,
    promo,
    discount_amount: discountAmount,
  });
}
