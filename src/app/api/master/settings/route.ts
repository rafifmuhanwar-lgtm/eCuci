import { NextResponse } from "next/server";
import { getAuthenticatedMasterAdmin } from "@/lib/supabase/master-auth";
import { DEFAULT_PLATFORM_SETTINGS } from "@/lib/types";

export async function PATCH(request: Request) {
  const ctx = await getAuthenticatedMasterAdmin();
  if (!ctx) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();

  if (body.reset === true) {
    const { data, error } = await ctx.admin
      .from("platform_settings")
      .upsert({
        ...DEFAULT_PLATFORM_SETTINGS,
        updated_at: new Date().toISOString(),
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ settings: data });
  }

  const payload = {
    id: "global",
    platform_name: String(
      body.platform_name ?? DEFAULT_PLATFORM_SETTINGS.platform_name
    ).trim(),
    production_domain: String(
      body.production_domain ?? DEFAULT_PLATFORM_SETTINGS.production_domain
    ).trim(),
    maintenance_mode: Boolean(body.maintenance_mode),
    maintenance_message: String(
      body.maintenance_message ?? DEFAULT_PLATFORM_SETTINGS.maintenance_message
    ).trim(),
    broadcast_enabled: Boolean(body.broadcast_enabled),
    broadcast_title: String(
      body.broadcast_title ?? DEFAULT_PLATFORM_SETTINGS.broadcast_title
    ).trim(),
    broadcast_message: String(body.broadcast_message ?? "").trim(),
    min_withdraw_amount: Math.max(
      1000,
      Math.round(Number(body.min_withdraw_amount ?? 10000))
    ),
    free_withdraw_fee_percent: Math.max(
      0,
      Number(body.free_withdraw_fee_percent ?? 2)
    ),
    pro_plan_price: Math.max(
      1000,
      Math.round(Number(body.pro_plan_price ?? 99000))
    ),
    registration_policy:
      body.registration_policy === "APPROVAL_NEEDED"
        ? "APPROVAL_NEEDED"
        : "INSTANT",
    helpdesk_whatsapp: String(
      body.helpdesk_whatsapp ?? DEFAULT_PLATFORM_SETTINGS.helpdesk_whatsapp
    ).trim(),
    helpdesk_email: String(
      body.helpdesk_email ?? DEFAULT_PLATFORM_SETTINGS.helpdesk_email
    ).trim(),
    instagram_url: String(
      body.instagram_url ?? DEFAULT_PLATFORM_SETTINGS.instagram_url
    ).trim(),
    tiktok_url: String(
      body.tiktok_url ?? DEFAULT_PLATFORM_SETTINGS.tiktok_url
    ).trim(),
    qris_mode:
      body.qris_mode === "qris2" || body.qris_mode === "mix"
        ? body.qris_mode
        : "qris1",
    qris_payload_1: String(body.qris_payload_1 ?? "").trim(),
    qris_payload_2: String(body.qris_payload_2 ?? "").trim(),
    announcements: Array.isArray(body.announcements) ? body.announcements : [],
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await ctx.admin
    .from("platform_settings")
    .upsert(payload)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ settings: data });
}
