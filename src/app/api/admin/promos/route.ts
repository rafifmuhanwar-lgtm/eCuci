import { NextResponse } from "next/server";
import { getAuthenticatedOwnerStore } from "@/lib/supabase/owner-auth";

export async function GET() {
  const ctx = await getAuthenticatedOwnerStore();
  if (!ctx || !ctx.store) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: promos, error } = await ctx.admin
    .from("promos")
    .select("*")
    .eq("store_id", ctx.store.id)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ promos: promos ?? [] });
}

export async function POST(request: Request) {
  const ctx = await getAuthenticatedOwnerStore();
  if (!ctx || !ctx.store) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const code = String(body.code ?? "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "");
  const discountType = body.discount_type === "fixed" ? "fixed" : "percent";
  const discountValue = Math.max(1, Math.round(Number(body.discount_value ?? 0)));
  const minOrder = Math.max(0, Math.round(Number(body.min_order ?? 0)));
  const maxDiscount = Math.max(0, Math.round(Number(body.max_discount ?? 0)));
  const usageLimit = Math.max(0, Math.round(Number(body.usage_limit ?? 0)));
  const expiresAt = body.expires_at ? String(body.expires_at) : null;

  if (!code || code.length < 3) {
    return NextResponse.json(
      { error: "Kode promo minimal 3 karakter (huruf/angka)." },
      { status: 400 }
    );
  }
  if (discountType === "percent" && discountValue > 100) {
    return NextResponse.json(
      { error: "Diskon persen maksimal 100%." },
      { status: 400 }
    );
  }

  const { data: promo, error } = await ctx.admin
    .from("promos")
    .insert({
      store_id: ctx.store.id,
      code,
      discount_type: discountType,
      discount_value: discountValue,
      min_order: minOrder,
      max_discount: maxDiscount,
      usage_limit: usageLimit,
      expires_at: expiresAt,
      is_active: true,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ promo });
}

export async function PATCH(request: Request) {
  const ctx = await getAuthenticatedOwnerStore();
  if (!ctx || !ctx.store) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const id = String(body.id ?? "");
  if (!id) {
    return NextResponse.json({ error: "ID promo wajib ada." }, { status: 400 });
  }

  const { data: promo, error } = await ctx.admin
    .from("promos")
    .update({ is_active: Boolean(body.is_active) })
    .eq("id", id)
    .eq("store_id", ctx.store.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ promo });
}

export async function DELETE(request: Request) {
  const ctx = await getAuthenticatedOwnerStore();
  if (!ctx || !ctx.store) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id") ?? "";
  if (!id) {
    return NextResponse.json({ error: "ID promo wajib ada." }, { status: 400 });
  }

  const { error } = await ctx.admin
    .from("promos")
    .delete()
    .eq("id", id)
    .eq("store_id", ctx.store.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
