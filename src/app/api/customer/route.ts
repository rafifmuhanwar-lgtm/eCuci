import { NextResponse } from "next/server";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { isValidIndoPhone, maskAddress, normalizePhone } from "@/lib/types";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const storeId = searchParams.get("storeId") ?? "";
  const phone = normalizePhone(searchParams.get("phone") ?? "");

  if (!storeId || !isValidIndoPhone(phone)) {
    return NextResponse.json(
      { error: "Nomor HP harus valid (08..., 10-14 digit)." },
      { status: 400 }
    );
  }

  const admin = createAdminSupabase();
  if (!admin) {
    return NextResponse.json(
      { error: "Supabase belum dikonfigurasi." },
      { status: 500 }
    );
  }

  const { data, error } = await admin
    .from("customers")
    .select("id, store_id, phone, name, address, deposit_balance, notes")
    .eq("store_id", storeId)
    .eq("phone", phone)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!data) {
    return NextResponse.json({ customer: null });
  }

  return NextResponse.json({
    customer: {
      ...data,
      address: maskAddress(data.address),
      notes: null,
    },
  });
}

export async function POST(request: Request) {
  const body = await request.json();
  const storeId = String(body.storeId ?? "");
  const phone = normalizePhone(String(body.phone ?? ""));
  const name = String(body.name ?? "").trim();
  const address = String(body.address ?? "").trim();
  const notes = String(body.notes ?? "").trim();

  if (!storeId || !isValidIndoPhone(phone) || !name || !address) {
    return NextResponse.json(
      { error: "Nama, Nomor HP valid (08..., 10-14 digit), dan Alamat wajib diisi." },
      { status: 400 }
    );
  }

  const admin = createAdminSupabase();
  if (!admin) {
    return NextResponse.json(
      { error: "Supabase belum dikonfigurasi." },
      { status: 500 }
    );
  }

  const { data, error } = await admin
    .from("customers")
    .upsert(
      {
        store_id: storeId,
        phone,
        name,
        address,
        notes: notes || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "store_id,phone" }
    )
    .select("id, store_id, phone, name, address, notes")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ customer: data });
}
