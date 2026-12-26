import { NextResponse } from "next/server";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { maskAddress } from "@/lib/types";

export async function GET(
  _request: Request,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const admin = createAdminSupabase();
  if (!admin) {
    return NextResponse.json(
      { error: "Supabase belum dikonfigurasi." },
      { status: 500 }
    );
  }

  const { data: order, error } = await admin
    .from("orders")
    .select(
      "id, store_id, order_code, customer_name, customer_address, service_name, quantity, unit, total_price, pickup_type, status, payment_status, is_weight_confirmed, notes, created_at, stores(name, slug, address, whatsapp, maps_url)"
    )
    .eq("order_code", code.toUpperCase())
    .maybeSingle();

  if (error || !order) {
    return NextResponse.json(
      { error: "Nota / Tiket pesanan tidak ditemukan." },
      { status: 404 }
    );
  }

  const storeObj = order.stores as unknown as {
    name: string;
    slug: string;
    address: string;
    whatsapp: string;
    maps_url?: string | null;
  } | null;

  return NextResponse.json({
    order: {
      ...order,
      customer_address: maskAddress(order.customer_address ?? ""),
      stores: undefined,
    },
    store: storeObj,
  });
}
