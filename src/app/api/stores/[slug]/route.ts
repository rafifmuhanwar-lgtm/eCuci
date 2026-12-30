import { NextResponse } from "next/server";
import { createAdminSupabase } from "@/lib/supabase/admin";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const admin = createAdminSupabase();
  if (!admin) {
    return NextResponse.json(
      { error: "Supabase belum dikonfigurasi di server." },
      { status: 500 }
    );
  }

  const { data: store, error } = await admin
    .from("stores")
    .select(
      "id, name, slug, whatsapp, address, maps_url, delivery_fee, free_delivery_min, plan, account_status, open_hour, close_hour, is_open_override, pickup_schedules"
    )
    .eq("slug", slug.toLowerCase())
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!store || store.account_status === "SUSPENDED") {
    return NextResponse.json(
      { error: "Toko laundry tidak ditemukan atau sedang dinonaktifkan." },
      { status: 404 }
    );
  }

  const { data: services } = await admin
    .from("services")
    .select("*")
    .eq("store_id", store.id)
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  return NextResponse.json({
    store,
    services: services ?? [],
  });
}
