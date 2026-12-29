import { NextResponse } from "next/server";
import { getAuthenticatedOwnerStore } from "@/lib/supabase/owner-auth";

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

  return NextResponse.json({ customer: updated });
}
