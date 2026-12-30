import { NextResponse } from "next/server";
import { getAuthenticatedOwnerStore } from "@/lib/supabase/owner-auth";

export async function GET() {
  const ctx = await getAuthenticatedOwnerStore();
  if (!ctx || !ctx.store) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: staff, error } = await ctx.admin
    .from("store_staff")
    .select("id, store_id, name, role, pin, is_active, created_at")
    .eq("store_id", ctx.store.id)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ staff: staff ?? [] });
}

export async function POST(request: Request) {
  const ctx = await getAuthenticatedOwnerStore();
  if (!ctx || !ctx.store) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const name = String(body.name ?? "").trim();
  const role = body.role === "kurir" ? "kurir" : "kasir";
  const pin = String(body.pin ?? "").replace(/\D/g, "");

  if (!name) {
    return NextResponse.json({ error: "Nama pegawai wajib diisi." }, { status: 400 });
  }
  if (pin.length < 4 || pin.length > 6) {
    return NextResponse.json(
      { error: "PIN harus terdiri dari 4–6 angka." },
      { status: 400 }
    );
  }

  const { data: member, error } = await ctx.admin
    .from("store_staff")
    .insert({
      store_id: ctx.store.id,
      name,
      role,
      pin,
      is_active: true,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ staff: member });
}

export async function DELETE(request: Request) {
  const ctx = await getAuthenticatedOwnerStore();
  if (!ctx || !ctx.store) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id") ?? "";
  if (!id) {
    return NextResponse.json({ error: "ID pegawai wajib ada." }, { status: 400 });
  }

  const { error } = await ctx.admin
    .from("store_staff")
    .delete()
    .eq("id", id)
    .eq("store_id", ctx.store.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
