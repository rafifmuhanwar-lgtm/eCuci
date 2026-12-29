import { NextResponse } from "next/server";
import { getAuthenticatedOwnerStore } from "@/lib/supabase/owner-auth";
import { getStoreBalanceBreakdown } from "@/lib/settlement-balance";
import { SAAS_CONFIG, formatRupiah } from "@/lib/types";
import { notifyMasterTelegram } from "@/lib/telegram";

export async function POST(request: Request) {
  const ctx = await getAuthenticatedOwnerStore();
  if (!ctx || !ctx.store) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const grossAmount = Math.round(Number(body.amount ?? 0));
  const bankName = String(
    body.bank_name ?? ctx.store.payout_bank ?? ""
  ).trim();
  const accountNumber = String(
    body.account_number ?? ctx.store.payout_account_number ?? ""
  ).trim();
  const accountName = String(
    body.account_name ?? ctx.store.payout_account_name ?? ""
  ).trim();

  const { data: globalCfg } = await ctx.admin
    .from("platform_settings")
    .select("min_withdraw_amount, free_withdraw_fee_percent")
    .eq("id", "global")
    .maybeSingle();

  const minWithdraw = globalCfg?.min_withdraw_amount ?? 10000;
  const freeFeePercent = Number(
    globalCfg?.free_withdraw_fee_percent ?? SAAS_CONFIG.FREE_WITHDRAW_FEE_PERCENT
  );

  if (grossAmount < minWithdraw) {
    return NextResponse.json(
      {
        error: `Minimal penarikan saldo adalah Rp${minWithdraw.toLocaleString("id-ID")}.`,
      },
      { status: 400 }
    );
  }
  const { readyBalance } = await getStoreBalanceBreakdown(
    ctx.admin,
    ctx.store.id,
    ctx.store.escrow_balance || 0
  );

  if (grossAmount > readyBalance) {
    return NextResponse.json(
      {
        error: `Saldo Siap Ditarik tidak mencukupi (tersedia ${formatRupiah(
          readyBalance
        )}).`,
      },
      { status: 400 }
    );
  }
  if (!bankName || !accountNumber || !accountName) {
    return NextResponse.json(
      { error: "Lengkapi data rekening bank / e-wallet tujuan." },
      { status: 400 }
    );
  }

  const isProActive =
    ctx.store.plan === "pro" &&
    (!ctx.store.plan_expires_at ||
      new Date(ctx.store.plan_expires_at).getTime() > Date.now());

  const feePercent = isProActive
    ? SAAS_CONFIG.PRO_WITHDRAW_FEE_PERCENT
    : freeFeePercent;
  const feeAmount = Math.round((grossAmount * feePercent) / 100);
  const netAmount = grossAmount - feeAmount;

  const { data: withdrawal, error } = await ctx.admin
    .from("withdrawals")
    .insert({
      store_id: ctx.store.id,
      gross_amount: grossAmount,
      fee_percent: feePercent,
      fee_amount: feeAmount,
      net_amount: netAmount,
      bank_name: bankName,
      account_number: accountNumber,
      account_name: accountName,
      status: "pending",
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const nextBalance = ctx.store.escrow_balance - grossAmount;
  const { error: rpcErr } = await ctx.admin.rpc("increment_store_balances", {
    p_store_id: ctx.store.id,
    p_escrow_delta: -grossAmount,
    p_token_delta: 0,
  });

  await ctx.admin
    .from("stores")
    .update({
      ...(rpcErr ? { escrow_balance: nextBalance } : {}),
      payout_bank: bankName,
      payout_account_number: accountNumber,
      payout_account_name: accountName,
      updated_at: new Date().toISOString(),
    })
    .eq("id", ctx.store.id);

  await notifyMasterTelegram(
    `🏦 <b>Permintaan Tarik Saldo (Withdraw)</b>\n• Toko: <b>${ctx.store.name}</b>\n• Transfer Bersih: <b>${formatRupiah(netAmount)}</b> (Gross ${formatRupiah(grossAmount)}, Fee ${feePercent}%)\n• Tujuan: <b>${bankName}</b> • <code>${accountNumber}</code> a.n. ${accountName}`,
    {
      inline_keyboard: [
        [
          {
            text: "✅ Sudah Transfer",
            callback_data: `wd_approve:${withdrawal.id}`,
          },
          {
            text: "❌ Tolak & Refund",
            callback_data: `wd_reject:${withdrawal.id}`,
          },
        ],
      ],
    }
  );

  return NextResponse.json({
    withdrawal,
    escrow_balance: nextBalance,
  });
}
