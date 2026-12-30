import { NextResponse } from "next/server";
import { ACTIVE_STORE_COOKIE, getAuthenticatedOwnerStore } from "@/lib/supabase/owner-auth";
import { getStoreBalanceBreakdown } from "@/lib/settlement-balance";
import { notifyMasterTelegram } from "@/lib/telegram";

export async function GET() {
  const ctx = await getAuthenticatedOwnerStore();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!ctx.store) {
    return NextResponse.json({
      store: null,
      stores: [],
      orders: [],
      customers: [],
      services: [],
      expenses: [],
      withdrawals: [],
    });
  }

  const sid = ctx.store.id;
  const [
    { data: orders },
    { data: customers },
    { data: services },
    { data: expenses },
    { data: withdrawals },
    balanceBreakdown,
  ] = await Promise.all([
    ctx.admin
      .from("orders")
      .select("*")
      .eq("store_id", sid)
      .order("created_at", { ascending: false }),
    ctx.admin
      .from("customers")
      .select("*")
      .eq("store_id", sid)
      .order("updated_at", { ascending: false }),
    ctx.admin
      .from("services")
      .select("*")
      .eq("store_id", sid)
      .order("sort_order", { ascending: true }),
    ctx.admin
      .from("expenses")
      .select("*")
      .eq("store_id", sid)
      .order("created_at", { ascending: false }),
    ctx.admin
      .from("withdrawals")
      .select("*")
      .eq("store_id", sid)
      .order("created_at", { ascending: false }),
    getStoreBalanceBreakdown(ctx.admin, sid, ctx.store.escrow_balance || 0),
  ]);

  const visibleOrders = (orders ?? []).filter(
    (o) =>
      !(
        o.payment_method === "qris_escrow" &&
        o.payment_status === "unpaid" &&
        (o.paid_amount ?? 0) === 0
      )
  );

  return NextResponse.json({
    store: ctx.store,
    stores: ctx.stores,
    orders: visibleOrders,
    customers: customers ?? [],
    services: services ?? [],
    expenses: expenses ?? [],
    withdrawals: withdrawals ?? [],
    settlement_balance: balanceBreakdown.settlementBalance,
    ready_balance: balanceBreakdown.readyBalance,
    settlement_intents: balanceBreakdown.settlementIntents,
  });
}

export async function POST(request: Request) {
  const ctx = await getAuthenticatedOwnerStore();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.json();
  if (ctx.store && !body.create_branch) {
    return NextResponse.json(
      { error: "Toko sudah dibuat." },
      { status: 400 }
    );
  }
  const name = String(body.name ?? "").trim();
  const rawSlug = String(body.slug ?? "").trim();
  const slug = rawSlug
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-|-$/g, "");
  const whatsapp = String(body.whatsapp ?? "").trim();
  const address = String(body.address ?? "").trim();

  if (!name || !slug || !whatsapp || !address) {
    return NextResponse.json(
      { error: "Nama laundry, slug URL, WhatsApp, dan alamat wajib diisi." },
      { status: 400 }
    );
  }

  const { data: existingSlug } = await ctx.admin
    .from("stores")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();

  if (existingSlug) {
    return NextResponse.json(
      { error: "Slug URL sudah dipakai toko lain, pilih yang lain." },
      { status: 409 }
    );
  }

  const { data: globalCfg } = await ctx.admin
    .from("platform_settings")
    .select("registration_policy")
    .eq("id", "global")
    .maybeSingle();

  const initialStatus =
    globalCfg?.registration_policy === "APPROVAL_NEEDED"
      ? "PENDING_APPROVAL"
      : "ACTIVE";

  const { data: store, error } = await ctx.admin
    .from("stores")
    .insert({
      owner_id: ctx.user.id,
      owner_email: ctx.user.email ?? null,
      name,
      slug,
      whatsapp,
      address,
      plan: "free",
      account_status: initialStatus,
      token_points: 0,
      escrow_balance: 0,
    })
    .select("*")
    .single();

  if (error || !store) {
    return NextResponse.json(
      { error: error?.message ?? "Gagal membuat toko." },
      { status: 500 }
    );
  }

  // Seed 4 layanan awal untuk toko baru
  await ctx.admin.from("services").insert([
    {
      store_id: store.id,
      name: "Cuci Kiloan",
      subtitle: "Mulai Rp7.000/kg",
      price: 7000,
      unit: "kg",
      icon_key: "shirt",
      sort_order: 1,
    },
    {
      store_id: store.id,
      name: "Cuci Satuan",
      subtitle: "Per item",
      price: 15000,
      unit: "item",
      icon_key: "washer",
      sort_order: 2,
    },
    {
      store_id: store.id,
      name: "Express",
      subtitle: "Mulai Rp12.000/kg",
      price: 12000,
      unit: "kg",
      icon_key: "bolt",
      sort_order: 3,
    },
    {
      store_id: store.id,
      name: "Pickup & Delivery",
      subtitle: "Per paket",
      price: 5000,
      unit: "paket",
      icon_key: "scooter",
      sort_order: 4,
    },
  ]);

  await notifyMasterTelegram(
    `🏪 <b>${body.create_branch ? "Cabang Laundry Baru" : "Toko Laundry Baru Terdaftar"}!</b>\n• Nama: <b>${store.name}</b>\n• Slug: /${store.slug}\n• Owner: ${store.owner_email ?? "-"}\n• WA: ${store.whatsapp}\n• Status: <b>${initialStatus}</b>`
  );

  const res = NextResponse.json({ store });
  res.cookies.set(ACTIVE_STORE_COOKIE, store.id, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
  });
  return res;
}

export async function PATCH(request: Request) {
  const ctx = await getAuthenticatedOwnerStore();
  if (!ctx || !ctx.store) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();

  if (body.switch_store_id) {
    const target = ctx.stores.find((s) => s.id === String(body.switch_store_id));
    if (!target) {
      return NextResponse.json({ error: "Cabang tidak ditemukan." }, { status: 404 });
    }
    const res = NextResponse.json({ ok: true, store: target });
    res.cookies.set(ACTIVE_STORE_COOKIE, target.id, {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 365,
    });
    return res;
  }

  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (body.name) updates.name = String(body.name).trim();
  if (body.whatsapp) updates.whatsapp = String(body.whatsapp).trim();
  if (body.address) updates.address = String(body.address).trim();
  if (body.maps_url !== undefined)
    updates.maps_url = String(body.maps_url).trim() || null;
  if (body.delivery_fee !== undefined)
    updates.delivery_fee = Math.max(0, Math.round(Number(body.delivery_fee) || 0));
  if (body.free_delivery_min !== undefined)
    updates.free_delivery_min = Math.max(
      0,
      Math.round(Number(body.free_delivery_min) || 0)
    );
  if (body.telegram_chat_id !== undefined)
    updates.telegram_chat_id = String(body.telegram_chat_id).trim() || null;
  if (body.payout_bank !== undefined)
    updates.payout_bank = String(body.payout_bank).trim() || null;
  if (body.payout_account_number !== undefined)
    updates.payout_account_number =
      String(body.payout_account_number).trim() || null;
  if (body.payout_account_name !== undefined)
    updates.payout_account_name =
      String(body.payout_account_name).trim() || null;
  if (body.open_hour !== undefined)
    updates.open_hour = String(body.open_hour).trim() || "08:00";
  if (body.close_hour !== undefined)
    updates.close_hour = String(body.close_hour).trim() || "21:00";
  if (body.is_open_override !== undefined)
    updates.is_open_override =
      body.is_open_override === null ? null : Boolean(body.is_open_override);
  if (Array.isArray(body.pickup_schedules)) {
    const cleaned = body.pickup_schedules
      .map((s: unknown) => String(s ?? "").trim())
      .filter(Boolean);
    updates.pickup_schedules =
      cleaned.length > 0 ? cleaned : ["Secepatnya (Hari Ini)"];
  }

  if (body.slug) {
    const cleanSlug = String(body.slug)
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-|-$/g, "");
    if (cleanSlug && cleanSlug !== ctx.store.slug) {
      const { data: conflict } = await ctx.admin
        .from("stores")
        .select("id")
        .eq("slug", cleanSlug)
        .neq("id", ctx.store.id)
        .maybeSingle();
      if (conflict) {
        return NextResponse.json(
          { error: "Slug sudah dipakai toko lain." },
          { status: 409 }
        );
      }
      updates.slug = cleanSlug;
    }
  }

  const { data: store, error } = await ctx.admin
    .from("stores")
    .update(updates)
    .eq("id", ctx.store.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ store });
}
