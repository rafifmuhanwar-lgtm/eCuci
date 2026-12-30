import { NextResponse } from "next/server";
import { getAuthenticatedOwnerStore } from "@/lib/supabase/owner-auth";

export async function GET(request: Request) {
  const ctx = await getAuthenticatedOwnerStore();
  if (!ctx || !ctx.store) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const customerId = searchParams.get("customer_id") ?? "";
  if (!customerId) {
    return NextResponse.json({ mutations: [] });
  }

  const { data: mutations, error } = await ctx.admin
    .from("deposit_mutations")
    .select("*")
    .eq("store_id", ctx.store.id)
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ mutations: mutations ?? [] });
}

export async function POST(request: Request) {
  const ctx = await getAuthenticatedOwnerStore();
  if (!ctx || !ctx.store) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const customerId = body.customer_id ? String(body.customer_id) : null;
  const phone = String(body.phone ?? "").trim();
  const delta = Math.round(Number(body.delta ?? 0));

  if (!customerId && !phone) {
    return NextResponse.json(
      { error: "Data member tidak valid." },
      { status: 400 }
    );
  }
  if (delta === 0) {
    return NextResponse.json(
      { error: "Nominal deposit harus lebih dari 0." },
      { status: 400 }
    );
  }

  const query = ctx.admin
    .from("customers")
    .select("*")
    .eq("store_id", ctx.store.id);

  const { data: existing, error: fetchErr } = customerId
    ? await query.eq("id", customerId).maybeSingle()
    : await query.eq("phone", phone).maybeSingle();

  if (fetchErr || !existing) {
    return NextResponse.json(
      { error: "Data member tidak ditemukan." },
      { status: 404 }
    );
  }

  const nextBalance = Math.max(0, (existing.deposit_balance ?? 0) + delta);
  const notes = String(body.notes ?? "").trim() || (delta > 0 ? "Top Up Deposit Member" : "Penyesuaian Saldo Deposit");

  const { data: updated, error: updateErr } = await ctx.admin
    .from("customers")
    .update({
      deposit_balance: nextBalance,
      updated_at: new Date().toISOString(),
    })
    .eq("id", existing.id)
    .select("*")
    .single();

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 500 });
  }

  await ctx.admin.from("deposit_mutations").insert({
    store_id: ctx.store.id,
    customer_id: existing.id,
    type: delta > 0 ? "topup" : "deduct",
    amount: Math.abs(delta),
    balance_after: nextBalance,
    notes,
  });

  return NextResponse.json({ customer: updated });
}
