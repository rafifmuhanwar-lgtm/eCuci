import { NextResponse } from "next/server";
import { getAuthenticatedOwnerStore } from "@/lib/supabase/owner-auth";

async function computeExpectedCash(
  admin: NonNullable<Awaited<ReturnType<typeof getAuthenticatedOwnerStore>>>["admin"],
  storeId: string,
  openedAt: string,
  openingCash: number
) {
  const [{ data: orders }, { data: expenses }] = await Promise.all([
    admin
      .from("orders")
      .select("paid_amount, total_price, payment_status, payment_method")
      .eq("store_id", storeId)
      .eq("payment_method", "cash")
      .gte("created_at", openedAt),
    admin
      .from("expenses")
      .select("amount")
      .eq("store_id", storeId)
      .gte("created_at", openedAt),
  ]);

  const cashIn = (orders ?? []).reduce((sum, o) => {
    if ((o.paid_amount ?? 0) > 0) return sum + Number(o.paid_amount);
    if (o.payment_status === "paid") return sum + Number(o.total_price ?? 0);
    return sum;
  }, 0);

  const cashOut = (expenses ?? []).reduce(
    (sum, e) => sum + Number(e.amount ?? 0),
    0
  );

  return Math.max(0, openingCash + cashIn - cashOut);
}

export async function GET() {
  const ctx = await getAuthenticatedOwnerStore();
  if (!ctx || !ctx.store) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: shifts, error } = await ctx.admin
    .from("cash_shifts")
    .select("*")
    .eq("store_id", ctx.store.id)
    .order("opened_at", { ascending: false })
    .limit(30);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const activeShift = (shifts ?? []).find((s) => s.status === "open") ?? null;
  let liveExpectedCash: number | null = null;
  if (activeShift) {
    liveExpectedCash = await computeExpectedCash(
      ctx.admin,
      ctx.store.id,
      activeShift.opened_at,
      activeShift.opening_cash
    );
  }

  return NextResponse.json({
    shifts: shifts ?? [],
    active_shift: activeShift,
    live_expected_cash: liveExpectedCash,
  });
}

export async function POST(request: Request) {
  const ctx = await getAuthenticatedOwnerStore();
  if (!ctx || !ctx.store) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: existingOpen } = await ctx.admin
    .from("cash_shifts")
    .select("id")
    .eq("store_id", ctx.store.id)
    .eq("status", "open")
    .maybeSingle();

  if (existingOpen) {
    return NextResponse.json(
      { error: "Masih ada shift kasir yang sedang berjalan. Tutup shift sebelumnya dulu." },
      { status: 400 }
    );
  }

  const body = await request.json();
  const openingCash = Math.max(0, Math.round(Number(body.opening_cash ?? 0)));
  const openedBy = String(body.opened_by ?? "Owner").trim() || "Owner";

  const { data: shift, error } = await ctx.admin
    .from("cash_shifts")
    .insert({
      store_id: ctx.store.id,
      opened_by: openedBy,
      opening_cash: openingCash,
      expected_cash: openingCash,
      status: "open",
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ shift });
}

export async function PATCH(request: Request) {
  const ctx = await getAuthenticatedOwnerStore();
  if (!ctx || !ctx.store) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const id = String(body.id ?? "");
  const actualCash = Math.max(0, Math.round(Number(body.actual_cash ?? 0)));
  const notes = String(body.notes ?? "").trim() || null;

  const { data: existing } = await ctx.admin
    .from("cash_shifts")
    .select("*")
    .eq("id", id)
    .eq("store_id", ctx.store.id)
    .eq("status", "open")
    .maybeSingle();

  if (!existing) {
    return NextResponse.json(
      { error: "Shift aktif tidak ditemukan." },
      { status: 404 }
    );
  }

  const expectedCash = await computeExpectedCash(
    ctx.admin,
    ctx.store.id,
    existing.opened_at,
    existing.opening_cash
  );
  const difference = actualCash - expectedCash;

  const { data: shift, error } = await ctx.admin
    .from("cash_shifts")
    .update({
      expected_cash: expectedCash,
      actual_cash: actualCash,
      difference,
      notes,
      status: "closed",
      closed_at: new Date().toISOString(),
    })
    .eq("id", existing.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ shift });
}
