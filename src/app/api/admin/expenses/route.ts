import { NextResponse } from "next/server";
import { getAuthenticatedOwnerStore } from "@/lib/supabase/owner-auth";

export async function POST(request: Request) {
  const ctx = await getAuthenticatedOwnerStore();
  if (!ctx || !ctx.store) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const title = String(body.title ?? "").trim();
  const amount = Math.max(0, Math.round(Number(body.amount ?? 0)));

  if (!title || amount <= 0) {
    return NextResponse.json(
      { error: "Keperluan dan nominal pengeluaran wajib diisi." },
      { status: 400 }
    );
  }

  const { data, error } = await ctx.admin
    .from("expenses")
    .insert({
      store_id: ctx.store.id,
      title,
      amount,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ expense: data });
}
