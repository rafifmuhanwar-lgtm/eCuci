import { NextResponse } from "next/server";
import { getAuthenticatedMasterAdmin } from "@/lib/supabase/master-auth";

export async function GET() {
  const ctx = await getAuthenticatedMasterAdmin();
  if (!ctx) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [
    { data: stores },
    { data: withdrawals },
    { data: intents },
    { data: orders, count: totalOrders },
    { data: settings },
  ] = await Promise.all([
    ctx.admin
      .from("stores")
      .select("*")
      .order("created_at", { ascending: false }),
    ctx.admin
      .from("withdrawals")
      .select("*, stores(name, slug)")
      .order("created_at", { ascending: false })
      .limit(100),
    ctx.admin
      .from("payment_intents")
      .select("*, stores(name, slug)")
      .order("created_at", { ascending: false })
      .limit(100),
    ctx.admin
      .from("orders")
      .select("*, stores(name, slug)", { count: "exact" })
      .order("created_at", { ascending: false })
      .limit(100),
    ctx.admin
      .from("platform_settings")
      .select("*")
      .eq("id", "global")
      .maybeSingle(),
  ]);

  const mappedWithdrawals = (withdrawals ?? []).map(
    (w: Record<string, unknown>) => {
      const s = w.stores as { name?: string; slug?: string } | null;
      return {
        ...w,
        store_name: s?.name ?? "-",
        store_slug: s?.slug ?? "-",
      };
    }
  );

  const mappedIntents = (intents ?? []).map((i: Record<string, unknown>) => {
    const s = i.stores as { name?: string; slug?: string } | null;
    return {
      ...i,
      store_name: s?.name ?? "-",
      store_slug: s?.slug ?? "-",
    };
  });

  const mappedOrders = (orders ?? []).map((o: Record<string, unknown>) => {
    const s = o.stores as { name?: string; slug?: string } | null;
    return {
      ...o,
      store_name: s?.name ?? "-",
      store_slug: s?.slug ?? "-",
    };
  });

  return NextResponse.json({
    stores: stores ?? [],
    withdrawals: mappedWithdrawals,
    intents: mappedIntents,
    orders: mappedOrders,
    totalOrders: totalOrders ?? 0,
    settings: settings ?? null,
  });
}
