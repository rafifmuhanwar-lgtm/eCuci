import { NextResponse } from "next/server";
import { getAuthenticatedOwnerStore } from "@/lib/supabase/owner-auth";
import { SAAS_CONFIG, formatRupiah } from "@/lib/types";
import { notifyMasterTelegram } from "@/lib/telegram";

export async function POST(request: Request) {
  const ctx = await getAuthenticatedOwnerStore();
  if (!ctx || !ctx.store) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const intentType = String(body.intent_type ?? "");

  if (intentType !== "token_deposit" && intentType !== "subscription") {
    return NextResponse.json(
      { error: "Tipe pembayaran tidak valid." },
      { status: 400 }
    );
  }

  let cost = 0;
  let tokenReward = 0;

  if (intentType === "token_deposit") {
    cost = Math.max(
      SAAS_CONFIG.MIN_TOKEN_DEPOSIT_RP,
      Math.round(Number(body.amount ?? 0))
    );
    tokenReward = Math.floor(cost / SAAS_CONFIG.RP_PER_TOKEN);
    if (tokenReward <= 0) {
      return NextResponse.json(
        { error: "Minimal deposit Rp1.000 (10 Poin)." },
        { status: 400 }
      );
    }
  } else {
    const { data: globalCfg } = await ctx.admin
      .from("platform_settings")
      .select("pro_plan_price")
      .eq("id", "global")
      .maybeSingle();
    cost = globalCfg?.pro_plan_price ?? SAAS_CONFIG.PRO_PRICE;
    tokenReward = SAAS_CONFIG.PRO_BONUS_TOKENS;
  }

  if ((ctx.store.escrow_balance || 0) < cost) {
    return NextResponse.json(
      {
        error: `Saldo tidak mencukupi (tersedia ${formatRupiah(
          ctx.store.escrow_balance || 0
        )}, butuh ${formatRupiah(cost)}).`,
      },
      { status: 400 }
    );
  }

  const nowIso = new Date().toISOString();

  // Potong saldo & tambahkan token poin secara atomic
  const { error: rpcErr } = await ctx.admin.rpc("increment_store_balances", {
    p_store_id: ctx.store.id,
    p_escrow_delta: -cost,
    p_token_delta: tokenReward,
  });

  if (rpcErr) {
    await ctx.admin
      .from("stores")
      .update({
        escrow_balance: Math.max(0, (ctx.store.escrow_balance || 0) - cost),
        token_points: (ctx.store.token_points || 0) + tokenReward,
        updated_at: nowIso,
      })
      .eq("id", ctx.store.id);
  }

  if (intentType === "subscription") {
    const currentExp = ctx.store.plan_expires_at
      ? new Date(ctx.store.plan_expires_at).getTime()
      : 0;
    const baseTime = currentExp > Date.now() ? currentExp : Date.now();
    const nextExp = new Date(
      baseTime + 30 * 24 * 60 * 60 * 1000
    ).toISOString();

    await ctx.admin
      .from("stores")
      .update({
        plan: "pro",
        plan_expires_at: nextExp,
        updated_at: nowIso,
      })
      .eq("id", ctx.store.id);
  }

  const { data: updatedStore } = await ctx.admin
    .from("stores")
    .select("*")
    .eq("id", ctx.store.id)
    .single();

  if (intentType === "token_deposit") {
    await notifyMasterTelegram(
      `🪙 <b>Top Up Token Poin (Potong Saldo)</b>\n• Toko: <b>${ctx.store.name}</b>\n• Potong Saldo: <b>${formatRupiah(cost)}</b> (+${tokenReward} Poin)`
    );
  } else {
    await notifyMasterTelegram(
      `👑 <b>Upgrade Pro (Potong Saldo)</b>\n• Toko: <b>${ctx.store.name}</b>\n• Potong Saldo: <b>${formatRupiah(cost)}</b> (+${tokenReward} Poin)`
    );
  }

  return NextResponse.json({
    store: updatedStore,
    deducted: cost,
    tokens_added: tokenReward,
  });
}
