import { SupabaseClient } from "@supabase/supabase-js";

export interface SettlementIntentItem {
  id: string;
  order_id: string | null;
  base_amount: number;
  paid_at: string;
  release_at: string;
}

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

/**
 * Menghitung saldo yang masih berada di masa kliring H+1 (transaksi QRIS hari ini WIB)
 * dan otomatis berpindah ke Saldo Siap Ditarik begitu berganti hari (00:00 WIB).
 */
export async function getStoreBalanceBreakdown(
  admin: SupabaseClient,
  storeId: string,
  totalBalance: number
): Promise<{
  totalBalance: number;
  settlementBalance: number;
  readyBalance: number;
  settlementIntents: SettlementIntentItem[];
}> {
  const nowWib = new Date(Date.now() + WIB_OFFSET_MS);
  const startOfTodayWibMs =
    Date.UTC(
      nowWib.getUTCFullYear(),
      nowWib.getUTCMonth(),
      nowWib.getUTCDate()
    ) - WIB_OFFSET_MS;
  const cutoffIso = new Date(startOfTodayWibMs).toISOString();
  const nextMidnightWibIso = new Date(
    startOfTodayWibMs + 24 * 60 * 60 * 1000
  ).toISOString();

  const { data } = await admin
    .from("payment_intents")
    .select("id, order_id, base_amount, paid_at")
    .eq("store_id", storeId)
    .eq("intent_type", "order")
    .eq("status", "PAID")
    .gte("paid_at", cutoffIso)
    .order("paid_at", { ascending: false });

  const items: SettlementIntentItem[] = (data ?? [])
    .filter((row) => Boolean(row.paid_at))
    .map((row) => ({
      id: row.id,
      order_id: row.order_id,
      base_amount: row.base_amount,
      paid_at: row.paid_at as string,
      release_at: nextMidnightWibIso,
    }));

  const rawSettlement = items.reduce((sum, item) => sum + item.base_amount, 0);
  const settlementBalance = Math.min(
    Math.max(0, totalBalance),
    Math.max(0, rawSettlement)
  );
  const readyBalance = Math.max(0, totalBalance - settlementBalance);

  return {
    totalBalance,
    settlementBalance,
    readyBalance,
    settlementIntents: items,
  };
}
