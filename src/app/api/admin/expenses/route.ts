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

export async function PATCH(request: Request) {
  const ctx = await getAuthenticatedOwnerStore();
  if (!ctx || !ctx.store) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const id = String(body.id ?? "").trim();
  const title = String(body.title ?? "").trim();
  const amount = Math.max(0, Math.round(Number(body.amount ?? 0)));

  if (!id || !title || amount <= 0) {
    return NextResponse.json(
      { error: "ID, keperluan, dan nominal pengeluaran wajib diisi." },
      { status: 400 }
    );
  }

  const { data, error } = await ctx.admin
    .from("expenses")
    .update({ title, amount })
    .eq("id", id)
    .eq("store_id", ctx.store.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ expense: data });
}

export async function DELETE(request: Request) {
  const ctx = await getAuthenticatedOwnerStore();
  if (!ctx || !ctx.store) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const id = url.searchParams.get("id")?.trim() ?? "";
  if (!id) {
    return NextResponse.json(
      { error: "Expense ID wajib ada." },
      { status: 400 }
    );
  }

  const { error } = await ctx.admin
    .from("expenses")
    .delete()
    .eq("id", id)
    .eq("store_id", ctx.store.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
