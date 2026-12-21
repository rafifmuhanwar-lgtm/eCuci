import { NextResponse } from "next/server";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { DEFAULT_PLATFORM_SETTINGS } from "@/lib/types";

export async function GET() {
  const admin = createAdminSupabase();
  if (!admin) {
    return NextResponse.json({ settings: DEFAULT_PLATFORM_SETTINGS });
  }

  const { data } = await admin
    .from("platform_settings")
    .select("*")
    .eq("id", "global")
    .maybeSingle();

  return NextResponse.json({
    settings: data ?? DEFAULT_PLATFORM_SETTINGS,
  });
}
