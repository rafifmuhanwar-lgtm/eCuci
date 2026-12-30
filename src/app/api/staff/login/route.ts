import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createAdminSupabase } from "@/lib/supabase/admin";

const STAFF_COOKIE = "ecuci_staff_session";

interface StaffSession {
  staffId: string;
  storeId: string;
  name: string;
  role: "kasir" | "kurir";
}

async function getStaffSession(): Promise<StaffSession | null> {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(STAFF_COOKIE)?.value;
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StaffSession;
    if (!parsed.staffId || !parsed.storeId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function GET() {
  const session = await getStaffSession();
  const admin = createAdminSupabase();
  if (!session || !admin) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }

  const [{ data: staff }, { data: store }] = await Promise.all([
    admin
      .from("store_staff")
      .select("id, store_id, name, role, is_active")
      .eq("id", session.staffId)
      .eq("store_id", session.storeId)
      .eq("is_active", true)
      .maybeSingle(),
    admin
      .from("stores")
      .select("id, name, slug, whatsapp, address, delivery_fee, free_delivery_min")
      .eq("id", session.storeId)
      .maybeSingle(),
  ]);

  if (!staff || !store) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }

  const { data: orders } = await admin
    .from("orders")
    .select("*")
    .eq("store_id", store.id)
    .order("created_at", { ascending: false })
    .limit(100);

  const visibleOrders = (orders ?? []).filter(
    (o) =>
      !(
        o.payment_method === "qris_escrow" &&
        o.payment_status === "unpaid" &&
        (o.paid_amount ?? 0) === 0
      )
  );

  return NextResponse.json({
    authenticated: true,
    staff,
    store,
    orders: visibleOrders,
  });
}

export async function POST(request: Request) {
  const admin = createAdminSupabase();
  if (!admin) {
    return NextResponse.json(
      { error: "Supabase belum dikonfigurasi." },
      { status: 500 }
    );
  }

  const body = await request.json();
  const slug = String(body.slug ?? "")
    .trim()
    .toLowerCase()
    .replace(/^\/+/, "");
  const pin = String(body.pin ?? "").replace(/\D/g, "");

  if (!slug || !pin) {
    return NextResponse.json(
      { error: "Slug toko dan PIN wajib diisi." },
      { status: 400 }
    );
  }

  const { data: store } = await admin
    .from("stores")
    .select("id, name, slug, whatsapp, address")
    .eq("slug", slug)
    .maybeSingle();

  if (!store) {
    return NextResponse.json(
      { error: "Toko dengan slug tersebut tidak ditemukan." },
      { status: 404 }
    );
  }

  const { data: staff } = await admin
    .from("store_staff")
    .select("id, store_id, name, role, is_active")
    .eq("store_id", store.id)
    .eq("pin", pin)
    .eq("is_active", true)
    .maybeSingle();

  if (!staff) {
    return NextResponse.json(
      { error: "PIN pegawai salah atau akun tidak aktif." },
      { status: 401 }
    );
  }

  const sessionPayload: StaffSession = {
    staffId: staff.id,
    storeId: store.id,
    name: staff.name,
    role: staff.role as "kasir" | "kurir",
  };

  const res = NextResponse.json({ ok: true, staff, store });
  res.cookies.set(STAFF_COOKIE, JSON.stringify(sessionPayload), {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 12,
  });
  return res;
}

export async function PATCH(request: Request) {
  const session = await getStaffSession();
  const admin = createAdminSupabase();
  if (!session || !admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const id = String(body.id ?? "");
  if (!id) {
    return NextResponse.json({ error: "Order ID wajib ada." }, { status: 400 });
  }

  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (body.status) {
    updates.status = String(body.status);
    if (body.status !== "received") updates.is_weight_confirmed = true;
  }
  if (body.payment_status && session.role === "kasir") {
    updates.payment_status = String(body.payment_status);
  }
  if (body.quantity !== undefined && session.role === "kasir") {
    updates.quantity = Math.max(
      0.1,
      Math.round((Number(String(body.quantity).replace(",", ".")) || 1) * 100) /
        100
    );
    updates.is_weight_confirmed = true;
  }
  if (body.total_price !== undefined && session.role === "kasir") {
    updates.total_price = Math.max(0, Math.round(Number(body.total_price)));
    updates.is_weight_confirmed = true;
  }
  if (body.qc_photo_url !== undefined) {
    updates.qc_photo_url = body.qc_photo_url ? String(body.qc_photo_url) : null;
  }

  const { data: order, error } = await admin
    .from("orders")
    .update(updates)
    .eq("id", id)
    .eq("store_id", session.storeId)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ order });
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(STAFF_COOKIE);
  return res;
}
