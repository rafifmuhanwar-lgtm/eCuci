import { NextResponse } from "next/server";
import { getAuthenticatedOwnerStore } from "@/lib/supabase/owner-auth";
import { formatRupiah } from "@/lib/types";

export async function POST(request: Request) {
  const ctx = await getAuthenticatedOwnerStore();
  if (!ctx || !ctx.store) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const name = String(body.name ?? "").trim();
  const estimatedDuration =
    String(body.estimated_duration ?? "2 Hari").trim() || "2 Hari";
  const price = Math.max(0, Math.round(Number(body.price ?? 0)));
  const unit = ["kg", "item", "paket"].includes(body.unit)
    ? body.unit
    : "kg";
  const iconKey = ["shirt", "washer", "bolt", "scooter"].includes(body.icon_key)
    ? body.icon_key
    : "shirt";

  if (!name || price <= 0) {
    return NextResponse.json(
      { error: "Nama dan harga layanan wajib diisi." },
      { status: 400 }
    );
  }

  const subtitle =
    unit === "kg" ? `Mulai ${formatRupiah(price)}/kg` : `Per ${unit}`;

  let { data, error } = await ctx.admin
    .from("services")
    .insert({
      store_id: ctx.store.id,
      name,
      subtitle,
      estimated_duration: estimatedDuration,
      price,
      unit,
      icon_key: iconKey,
      is_active: true,
    })
    .select("*")
    .single();

  // Fallback jika kolom estimated_duration belum ditambahkan di Supabase
  if (error && error.message.includes("estimated_duration")) {
    const retry = await ctx.admin
      .from("services")
      .insert({
        store_id: ctx.store.id,
        name,
        subtitle,
        price,
        unit,
        icon_key: iconKey,
        is_active: true,
      })
      .select("*")
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ service: data });
}

export async function PATCH(request: Request) {
  const ctx = await getAuthenticatedOwnerStore();
  if (!ctx || !ctx.store) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const id = String(body.id ?? "");
  if (!id) {
    return NextResponse.json({ error: "Service ID wajib ada." }, { status: 400 });
  }

  const updates: Record<string, unknown> = {};
  if (body.name !== undefined) updates.name = String(body.name).trim();
  if (body.estimated_duration !== undefined)
    updates.estimated_duration =
      String(body.estimated_duration).trim() || "2 Hari";
  if (body.unit && ["kg", "item", "paket"].includes(body.unit)) {
    updates.unit = body.unit;
  }
  if (
    body.icon_key &&
    ["shirt", "washer", "bolt", "scooter"].includes(body.icon_key)
  ) {
    updates.icon_key = body.icon_key;
  }
  if (body.price !== undefined) {
    const price = Math.max(0, Math.round(Number(body.price)));
    updates.price = price;
    const unit = updates.unit ?? body.unit ?? "kg";
    updates.subtitle =
      unit === "kg" ? `Mulai ${formatRupiah(price)}/kg` : `Per ${unit}`;
  }
  if (body.is_active !== undefined) {
    updates.is_active = Boolean(body.is_active);
  }

  let { data, error } = await ctx.admin
    .from("services")
    .update(updates)
    .eq("id", id)
    .eq("store_id", ctx.store.id)
    .select("*")
    .single();

  if (error && error.message.includes("estimated_duration")) {
    const { estimated_duration: _d, ...safeUpdates } = updates;
    const retry = await ctx.admin
      .from("services")
      .update(safeUpdates)
      .eq("id", id)
      .eq("store_id", ctx.store.id)
      .select("*")
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ service: data });
}

export async function DELETE(request: Request) {
  const ctx = await getAuthenticatedOwnerStore();
  if (!ctx || !ctx.store) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id") ?? "";
  if (!id) {
    return NextResponse.json({ error: "Service ID wajib ada." }, { status: 400 });
  }

  const { error } = await ctx.admin
    .from("services")
    .delete()
    .eq("id", id)
    .eq("store_id", ctx.store.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
