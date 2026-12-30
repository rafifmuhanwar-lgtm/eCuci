"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Ban,
  CheckCircle2,
  Coins,
  Copy,
  Crown,
  Download,
  ExternalLink,
  Eye,
  ImagePlus,
  Landmark,
  LogOut,
  Megaphone,
  Package,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Store,
  Trash2,
  TrendingUp,
  Wallet,
  Wrench,
  X,
  XCircle,
} from "lucide-react";
import { EcuciLogo } from "./EcuciIllustrations";
import { IdrInput } from "./IdrInput";
import {
  DEFAULT_PLATFORM_SETTINGS,
  LaundryOrder,
  ORDER_STATUS_META,
  PaymentIntent,
  PlatformSettings,
  StoreData,
  WithdrawalRecord,
  formatRupiah,
} from "@/lib/types";
import { createClient } from "@/lib/supabase/client";

type MasterTab =
  | "overview"
  | "stores"
  | "orders"
  | "withdrawals"
  | "intents"
  | "settings";

interface MasterWithdrawal extends WithdrawalRecord {
  store_name: string;
  store_slug: string;
}

interface MasterIntent extends PaymentIntent {
  store_name: string;
  store_slug: string;
}

interface MasterOrder extends LaundryOrder {
  store_name: string;
  store_slug: string;
}

function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (v: string | number) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [
    headers.map(escape).join(","),
    ...rows.map((r) => r.map(escape).join(",")),
  ].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function MasterPortal({
  adminEmail,
}: {
  adminEmail?: string | null;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<MasterTab>("overview");
  const [loading, setLoading] = useState(true);
  const [stores, setStores] = useState<StoreData[]>([]);
  const [withdrawals, setWithdrawals] = useState<MasterWithdrawal[]>([]);
  const [intents, setIntents] = useState<MasterIntent[]>([]);
  const [orders, setOrders] = useState<MasterOrder[]>([]);
  const [totalOrders, setTotalOrders] = useState(0);
  const [origin, setOrigin] = useState("https://ecuci.id");
  const [toast, setToast] = useState<string | null>(null);

  // Filters
  const [storeSearch, setStoreSearch] = useState("");
  const [orderSearch, setOrderSearch] = useState("");
  const [orderFilter, setOrderFilter] = useState<
    "all" | "online" | "manual" | "unpaid"
  >("all");
  const [wdFilter, setWdFilter] = useState<
    "all" | "pending" | "completed" | "rejected"
  >("all");
  const [intentFilter, setIntentFilter] = useState<"all" | "PENDING" | "PAID">(
    "all"
  );

  // Simulasi Payhook
  const [simAmount, setSimAmount] = useState("");
  const [simLoading, setSimLoading] = useState(false);

  // Pengaturan Global Platform
  const [settings, setSettings] = useState<PlatformSettings>(
    DEFAULT_PLATFORM_SETTINGS
  );
  const [savingSettings, setSavingSettings] = useState(false);
  const [previewBroadcast, setPreviewBroadcast] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const loadMasterData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/master/overview");
      if (res.status === 403) {
        router.push("/admin");
        return;
      }
      const data = await res.json();
      setStores(data.stores ?? []);
      setWithdrawals(data.withdrawals ?? []);
      setIntents(data.intents ?? []);
      setOrders(data.orders ?? []);
      setTotalOrders(data.totalOrders ?? 0);
      if (data.settings) setSettings(data.settings);
    } catch {
      showToast("Gagal memuat data Master Portal.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
    loadMasterData();
  }, [loadMasterData]);

  const metrics = useMemo(() => {
    const totalEscrow = stores.reduce(
      (acc, s) => acc + (s.escrow_balance || 0),
      0
    );
    const totalTokens = stores.reduce(
      (acc, s) => acc + (s.token_points || 0),
      0
    );
    const proCount = stores.filter((s) => s.plan === "pro").length;
    const freeCount = stores.length - proCount;
    const pendingWd = withdrawals.filter((w) => w.status === "pending");

    const subRevenue = intents
      .filter((i) => i.status === "PAID" && i.intent_type === "subscription")
      .reduce((acc, i) => acc + (i.base_amount || 0), 0);

    const tokenRevenue = intents
      .filter((i) => i.status === "PAID" && i.intent_type === "token_deposit")
      .reduce((acc, i) => acc + (i.base_amount || 0), 0);

    const withdrawFeeRevenue = withdrawals
      .filter((w) => w.status === "completed")
      .reduce((acc, w) => acc + (w.fee_amount || 0), 0);

    const uniqueCodeRevenue = intents
      .filter((i) => i.status === "PAID")
      .reduce((acc, i) => acc + (i.unique_code || 0), 0);

    return {
      totalStores: stores.length,
      proCount,
      freeCount,
      totalEscrow,
      totalTokens,
      pendingWdCount: pendingWd.length,
      pendingWdAmount: pendingWd.reduce((acc, w) => acc + w.net_amount, 0),
      subRevenue,
      tokenRevenue,
      withdrawFeeRevenue,
      uniqueCodeRevenue,
      platformRevenue:
        subRevenue + tokenRevenue + withdrawFeeRevenue + uniqueCodeRevenue,
    };
  }, [stores, withdrawals, intents]);

  const filteredStores = useMemo(() => {
    const q = storeSearch.trim().toLowerCase();
    if (!q) return stores;
    return stores.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.slug.toLowerCase().includes(q) ||
        (s.owner_email ?? "").toLowerCase().includes(q)
    );
  }, [stores, storeSearch]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderFilter === "online" && o.order_source !== "online") return false;
      if (orderFilter === "manual" && o.order_source !== "manual") return false;
      if (orderFilter === "unpaid" && o.payment_status !== "unpaid")
        return false;
      if (!q) return true;
      return (
        o.order_code.toLowerCase().includes(q) ||
        o.customer_name.toLowerCase().includes(q) ||
        o.store_name.toLowerCase().includes(q)
      );
    });
  }, [orders, orderSearch, orderFilter]);

  const filteredWithdrawals = useMemo(() => {
    if (wdFilter === "all") return withdrawals;
    return withdrawals.filter((w) => w.status === wdFilter);
  }, [withdrawals, wdFilter]);

  const filteredIntents = useMemo(() => {
    if (intentFilter === "all") return intents;
    return intents.filter((i) => i.status === intentFilter);
  }, [intents, intentFilter]);

  const handleToggleStorePlan = async (store: StoreData) => {
    const nextPlan = store.plan === "pro" ? "free" : "pro";
    const res = await fetch("/api/master/stores", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ store_id: store.id, plan: nextPlan }),
    });
    const data = await res.json();
    if (res.ok && data.store) {
      setStores((prev) =>
        prev.map((s) => (s.id === store.id ? data.store : s))
      );
      showToast(`${store.name} diubah ke paket ${nextPlan.toUpperCase()}`);
    }
  };

  const handleToggleStoreStatus = async (store: StoreData) => {
    const nextStatus =
      store.account_status === "SUSPENDED" ? "ACTIVE" : "SUSPENDED";
    const res = await fetch("/api/master/stores", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ store_id: store.id, account_status: nextStatus }),
    });
    const data = await res.json();
    if (res.ok && data.store) {
      setStores((prev) =>
        prev.map((s) => (s.id === store.id ? data.store : s))
      );
      showToast(
        nextStatus === "SUSPENDED"
          ? `${store.name} dinonaktifkan (Suspended)`
          : `${store.name} diaktifkan kembali`
      );
    }
  };

  const handleAddTokens = async (store: StoreData, addTokens: number) => {
    const res = await fetch("/api/master/stores", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ store_id: store.id, add_tokens: addTokens }),
    });
    const data = await res.json();
    if (res.ok && data.store) {
      setStores((prev) =>
        prev.map((s) => (s.id === store.id ? data.store : s))
      );
      showToast(`+${addTokens} Token Poin ditambahkan ke ${store.name}`);
    }
  };

  const handleProcessWithdrawal = async (
    id: string,
    status: "completed" | "rejected"
  ) => {
    const res = await fetch("/api/master/withdrawals", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error ?? "Gagal memproses penarikan.");
      return;
    }
    showToast(
      status === "completed"
        ? "Penarikan ditandai sudah ditransfer!"
        : "Penarikan ditolak & saldo dikembalikan ke toko."
    );
    await loadMasterData();
  };

  const handleVerifyIntentManual = async (id: string) => {
    const res = await fetch("/api/master/intents", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error ?? "Gagal memverifikasi tagihan.");
      return;
    }
    showToast("Tagihan diverifikasi PAID & saldo/paket otomatis diproses!");
    await loadMasterData();
  };

  const handleSimulatePayhook = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Math.round(Number(simAmount) || 0);
    if (!amount) return;
    setSimLoading(true);
    try {
      const matching = intents.find(
        (i) => i.status === "PENDING" && i.total_amount === amount
      );
      if (!matching) {
        showToast(
          `Tidak ditemukan tagihan PENDING dengan nominal ${formatRupiah(amount)}.`
        );
        return;
      }
      await handleVerifyIntentManual(matching.id);
      setSimAmount("");
    } finally {
      setSimLoading(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch("/api/master/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? "Gagal menyimpan pengaturan.");
      } else {
        setSettings(data.settings);
        showToast("Semua Pengaturan Global tersimpan!");
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const handleResetSettings = async () => {
    setSavingSettings(true);
    try {
      const res = await fetch("/api/master/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reset: true }),
      });
      const data = await res.json();
      if (res.ok && data.settings) {
        setSettings(data.settings);
        showToast("Pengaturan dikembalikan ke default!");
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCopyWebhook = async () => {
    const url = `${origin}/api/payment/qris/webhook`;
    try {
      await navigator.clipboard.writeText(url);
      showToast("URL Webhook Payhook disalin!");
    } catch {
      showToast(url);
    }
  };

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/admin/login");
  };

  return (
    <div className="min-h-screen bg-[#EAF4F0] text-[#1D243B]">
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[90%] max-w-[440px] bg-[#FFF3B0] text-[#1D243B] px-4 py-3 rounded-2xl doobi-card-sm text-xs font-bold text-center">
          {toast}
        </div>
      )}

      {/* Modal Pratinjau Pengumuman Global */}
      {previewBroadcast && (
        <div className="fixed inset-0 z-50 bg-[#1D243B]/45 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-[420px] bg-[#F8FCFA] rounded-3xl p-6 doobi-card space-y-4">
            <div className="flex items-center justify-between gap-3">
              <EcuciLogo size="sm" />
              <button
                type="button"
                onClick={() => setPreviewBroadcast(false)}
                aria-label="Tutup"
                className="w-8 h-8 shrink-0 rounded-full bg-white border-[1.5px] border-[#1D243B] shadow-[2px_2px_0px_#1D243B] hover:bg-[#FEE2E2] hover:text-[#991B1B] active:translate-y-0.5 transition-all flex items-center justify-center text-[#1D243B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-[#FFF3B0] rounded-2xl p-4 border-[1.5px] border-[#1D243B] space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1D243B]">
                <Megaphone className="w-4 h-4 text-[#B45309]" />
                <span>{settings.broadcast_title || "Pengumuman Resmi"}</span>
              </div>
              <p className="text-xs text-[#2D2A1E] whitespace-pre-line leading-relaxed">
                {settings.broadcast_message ||
                  "(Isi pesan pengumuman masih kosong)"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPreviewBroadcast(false)}
              className="w-full py-2.5 rounded-full bg-[#187A69] text-white text-xs font-bold doobi-btn"
            >
              Tutup Pratinjau
            </button>
          </div>
        </div>
      )}

      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-[#EAF4F0]/90 backdrop-blur border-b border-[#D4E6DF]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href="/">
              <EcuciLogo size="md" />
            </Link>
            <span className="px-2.5 py-1 rounded-full bg-[#1D243B] text-white text-[11px] font-bold inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#7CE0CE]" />
              <span>Master Portal</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadMasterData}
              title="Refresh Data"
              className="w-9 h-9 rounded-full bg-white border border-[#D4E6DF] hover:border-[#1D243B] flex items-center justify-center"
            >
              <RefreshCw
                className={`w-4 h-4 ${loading ? "animate-spin" : ""}`}
              />
            </button>
            <Link
              href="/admin"
              className="hidden sm:inline-flex px-3.5 py-2 rounded-full bg-white text-xs font-bold text-[#1D243B] doobi-btn"
            >
              Owner Studio
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              title="Keluar"
              className="w-9 h-9 rounded-full bg-white border border-[#D4E6DF] hover:border-[#1D243B] flex items-center justify-center"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Subheader & Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#1D243B]">
              Kontrol Platform eCuci
            </h1>
            <p className="text-xs text-[#5C6970]">
              Masuk sebagai Master Admin: <strong>{adminEmail}</strong>
            </p>
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {(
              [
                { id: "overview", label: "Ringkasan" },
                { id: "stores", label: `Toko (${stores.length})` },
                { id: "orders", label: `Pesanan (${totalOrders})` },
                {
                  id: "withdrawals",
                  label: `Withdraw (${metrics.pendingWdCount})`,
                },
                { id: "intents", label: "QRIS & Payhook" },
                { id: "settings", label: "Pengaturan Global" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-4 py-2 rounded-full text-xs font-bold shrink-0 transition-all ${
                  activeTab === t.id
                    ? "bg-[#FFF3B0] text-[#1D243B] doobi-card-sm"
                    : "bg-white text-[#5C6970] border border-[#D4E6DF] hover:border-[#1D243B]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* TAB 1: OVERVIEW */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl p-4 doobi-card-sm space-y-1.5">
                <div className="w-8 h-8 rounded-lg bg-[#D9F4EE] border border-[#1D243B] flex items-center justify-center">
                  <Store className="w-4 h-4 text-[#187A69]" />
                </div>
                <p className="text-xs text-[#5C6970]">Total Toko Laundry</p>
                <p className="font-display text-2xl font-bold">
                  {metrics.totalStores}
                </p>
                <p className="text-[11px] font-semibold text-[#188B77]">
                  {metrics.proCount} Pro • {metrics.freeCount} Free
                </p>
              </div>

              <div className="bg-white rounded-2xl p-4 doobi-card-sm space-y-1.5">
                <div className="w-8 h-8 rounded-lg bg-[#FFF3B0] border border-[#1D243B] flex items-center justify-center">
                  <Wallet className="w-4 h-4 text-[#B45309]" />
                </div>
                <p className="text-xs text-[#5C6970]">Total Saldo Toko</p>
                <p className="font-display text-2xl font-bold">
                  {formatRupiah(metrics.totalEscrow)}
                </p>
                <p className="text-[11px] font-semibold text-[#5C6970]">
                  {totalOrders} total order • {metrics.totalTokens} poin
                </p>
              </div>

              <div className="bg-white rounded-2xl p-4 doobi-card-sm space-y-1.5">
                <div className="w-8 h-8 rounded-lg bg-[#D9F4EE] border border-[#1D243B] flex items-center justify-center">
                  <TrendingUp className="w-4 h-4 text-[#187A69]" />
                </div>
                <p className="text-xs text-[#5C6970]">Pendapatan Platform</p>
                <p className="font-display text-2xl font-bold text-[#187A69]">
                  {formatRupiah(metrics.platformRevenue)}
                </p>
                <p className="text-[11px] font-semibold text-[#5C6970]">
                  Pro + Token + Fee 2% + Unik
                </p>
              </div>

              <div className="bg-white rounded-2xl p-4 doobi-card-sm space-y-1.5">
                <div className="w-8 h-8 rounded-lg bg-[#E9E4FF] border border-[#1D243B] flex items-center justify-center">
                  <Landmark className="w-4 h-4 text-[#3D2C8D]" />
                </div>
                <p className="text-xs text-[#5C6970]">Withdraw Pending</p>
                <p className="font-display text-2xl font-bold text-[#B45309]">
                  {metrics.pendingWdCount}
                </p>
                <p className="text-[11px] font-semibold text-[#B45309]">
                  {formatRupiah(metrics.pendingWdAmount)}
                </p>
              </div>
            </section>

            {/* Rincian Pendapatan Platform */}
            <section className="bg-white rounded-3xl p-5 doobi-card-sm grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <p className="text-[#5C6970]">Langganan Pro 99k</p>
                <p className="font-display text-base font-bold text-[#1D243B] mt-0.5">
                  {formatRupiah(metrics.subRevenue)}
                </p>
              </div>
              <div>
                <p className="text-[#5C6970]">Deposit Token Poin</p>
                <p className="font-display text-base font-bold text-[#1D243B] mt-0.5">
                  {formatRupiah(metrics.tokenRevenue)}
                </p>
              </div>
              <div>
                <p className="text-[#5C6970]">Fee Withdraw (2%)</p>
                <p className="font-display text-base font-bold text-[#187A69] mt-0.5">
                  {formatRupiah(metrics.withdrawFeeRevenue)}
                </p>
              </div>
              <div>
                <p className="text-[#5C6970]">Selisih Kode Unik</p>
                <p className="font-display text-base font-bold text-[#187A69] mt-0.5">
                  {formatRupiah(metrics.uniqueCodeRevenue)}
                </p>
              </div>
            </section>

            {/* Info Payhook Android Endpoint */}
            <section className="bg-[#D9F4EE] rounded-2xl p-5 doobi-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-bold text-[#136A5B] uppercase tracking-wider">
                  Integrasi Payhook Android Listener
                </p>
                <p className="text-sm font-bold text-[#1D243B]">
                  {origin}/api/payment/qris/webhook
                </p>
                <p className="text-xs text-[#2D4742]">
                  Arahkan POST webhook dari aplikasi Payhook HP Android ke URL
                  ini dengan header <code>x-payhook-secret</code> dan JSON{" "}
                  <code>{`{"amount": 35127}`}</code>.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyWebhook}
                className="shrink-0 px-4 py-2.5 rounded-full bg-white text-xs font-bold text-[#1D243B] doobi-btn inline-flex items-center gap-2"
              >
                <Copy className="w-4 h-4" />
                <span>Salin URL Webhook</span>
              </button>
            </section>

            {/* Antrean Penarikan Terbaru */}
            <section className="bg-white rounded-3xl p-5 doobi-card space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold">
                  Permintaan Penarikan Terbaru
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab("withdrawals")}
                  className="text-xs font-bold text-[#188B77] hover:underline"
                >
                  Lihat Semua →
                </button>
              </div>
              {withdrawals.filter((w) => w.status === "pending").length ===
              0 ? (
                <p className="text-xs text-[#5C6970]">
                  Tidak ada penarikan saldo yang menunggu proses.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {withdrawals
                    .filter((w) => w.status === "pending")
                    .slice(0, 5)
                    .map((w) => (
                      <div
                        key={w.id}
                        className="p-3.5 rounded-2xl bg-[#F8FCFA] border border-[#DFECE7] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="text-xs space-y-0.5">
                          <p className="font-bold text-[#1D243B]">
                            {w.store_name} — {formatRupiah(w.net_amount)}{" "}
                            <span className="text-[#5C6970] font-normal">
                              (Gross {formatRupiah(w.gross_amount)}, Fee{" "}
                              {w.fee_percent}%)
                            </span>
                          </p>
                          <p className="text-[#5C6970]">
                            {w.bank_name} • {w.account_number} a.n.{" "}
                            <strong>{w.account_name}</strong>
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              handleProcessWithdrawal(w.id, "completed")
                            }
                            className="px-3 py-1.5 rounded-full bg-[#7CE0CE] text-[#1D243B] text-xs font-bold doobi-btn inline-flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Sudah Transfer</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleProcessWithdrawal(w.id, "rejected")
                            }
                            className="px-3 py-1.5 rounded-full bg-[#FEE2E2] text-[#991B1B] border border-[#1D243B] text-xs font-bold inline-flex items-center gap-1"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Tolak</span>
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 2: STORES */}
        {activeTab === "stores" && (
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-[#6B7A75] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Cari nama toko, slug, atau email owner..."
                  value={storeSearch}
                  onChange={(e) => setStoreSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-full bg-white border-[1.5px] border-[#1D243B] text-xs focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    "ecuci-stores.csv",
                    [
                      "Nama Toko",
                      "Slug",
                      "Email Owner",
                      "Paket",
                      "Status",
                      "Saldo Toko",
                      "Token Poin",
                    ],
                    filteredStores.map((s) => [
                      s.name,
                      s.slug,
                      s.owner_email ?? "",
                      s.plan,
                      s.account_status ?? "ACTIVE",
                      s.escrow_balance,
                      s.token_points,
                    ])
                  )
                }
                className="px-4 py-2 rounded-full bg-white text-xs font-bold doobi-btn inline-flex items-center gap-1.5 self-start"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>

            {filteredStores.length === 0 ? (
              <div className="bg-white rounded-2xl p-6 clean-card text-center text-xs text-[#5C6970]">
                Belum ada toko terdaftar.
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {filteredStores.map((s) => {
                  const isSuspended = s.account_status === "SUSPENDED";
                  return (
                    <div
                      key={s.id}
                      className={`bg-white rounded-2xl p-5 doobi-card-sm space-y-3 ${
                        isSuspended ? "opacity-75" : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-display text-lg font-bold text-[#1D243B]">
                              {s.name}
                            </h3>
                            <span
                              className={`px-2 py-0.5 rounded-full border border-[#1D243B] text-[10px] font-bold inline-flex items-center gap-1 ${
                                s.plan === "pro"
                                  ? "bg-[#FFF3B0]"
                                  : "bg-[#D9F4EE]"
                              }`}
                            >
                              {s.plan === "pro" && (
                                <Crown className="w-3 h-3 text-[#B45309]" />
                              )}
                              <span>{s.plan.toUpperCase()}</span>
                            </span>
                            {isSuspended && (
                              <span className="px-2 py-0.5 rounded-full bg-[#FEE2E2] text-[#991B1B] border border-[#1D243B] text-[10px] font-bold">
                                SUSPENDED
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#5C6970]">
                            {s.owner_email} • WA: {s.whatsapp}
                          </p>
                          <Link
                            href={`/l/${s.slug}`}
                            target="_blank"
                            className="text-xs font-bold text-[#188B77] inline-flex items-center gap-1 mt-1 hover:underline"
                          >
                            <span>/l/{s.slug}</span>
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 bg-[#F8FCFA] p-3 rounded-xl border border-[#DFECE7] text-xs">
                        <div>
                          <p className="text-[10px] text-[#5C6970]">
                            Saldo Toko
                          </p>
                          <p className="font-bold text-[#1D243B]">
                            {formatRupiah(s.escrow_balance)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-[#5C6970]">
                            Token Poin
                          </p>
                          <p className="font-bold text-[#187A69]">
                            {s.token_points} Poin
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleToggleStorePlan(s)}
                          className="px-3 py-1.5 rounded-full bg-[#FFF3B0] text-[#1D243B] text-[11px] font-bold doobi-btn"
                        >
                          {s.plan === "pro"
                            ? "Turunkan ke Free"
                            : "Aktifkan Pro (30hr)"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAddTokens(s, 100)}
                          className="px-3 py-1.5 rounded-full bg-[#D9F4EE] text-[#1D243B] text-[11px] font-bold doobi-btn inline-flex items-center gap-1"
                        >
                          <Coins className="w-3 h-3" />
                          <span>+100 Poin</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStoreStatus(s)}
                          className={`px-3 py-1.5 rounded-full border border-[#1D243B] text-[11px] font-bold inline-flex items-center gap-1 ${
                            isSuspended
                              ? "bg-[#C8F3D8] text-[#166534]"
                              : "bg-[#FEE2E2] text-[#991B1B]"
                          }`}
                        >
                          <Ban className="w-3 h-3" />
                          <span>{isSuspended ? "Aktifkan" : "Suspend"}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: ALL PLATFORM ORDERS */}
        {activeTab === "orders" && (
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-[#6B7A75] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Cari kode #EC..., nama pelanggan, atau nama toko..."
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-full bg-white border-[1.5px] border-[#1D243B] text-xs focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    "ecuci-orders.csv",
                    [
                      "Kode",
                      "Toko",
                      "Pelanggan",
                      "Sumber",
                      "Layanan",
                      "Total",
                      "Status",
                      "Pembayaran",
                    ],
                    filteredOrders.map((o) => [
                      o.order_code,
                      o.store_name,
                      o.customer_name,
                      o.order_source,
                      o.service_name,
                      o.total_price,
                      o.status,
                      o.payment_status,
                    ])
                  )
                }
                className="px-4 py-2 rounded-full bg-white text-xs font-bold doobi-btn inline-flex items-center gap-1.5 self-start"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>

            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {(
                [
                  { id: "all", label: "Semua" },
                  { id: "online", label: "Link-in-Bio (Online)" },
                  { id: "manual", label: "Kasir Manual (-2 Poin)" },
                  { id: "unpaid", label: "Belum Lunas" },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setOrderFilter(f.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold border shrink-0 ${
                    orderFilter === f.id
                      ? "bg-[#FFF3B0] border-[#1D243B]"
                      : "bg-white border-[#DFECE7] text-[#5C6970]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {filteredOrders.length === 0 ? (
              <div className="bg-white rounded-2xl p-6 clean-card text-center text-xs text-[#5C6970]">
                Belum ada pesanan yang cocok.
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredOrders.map((ord) => {
                  const meta = ORDER_STATUS_META[ord.status];
                  return (
                    <div
                      key={ord.id}
                      className="bg-white rounded-2xl p-4 doobi-card-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Package className="w-3.5 h-3.5 text-[#187A69]" />
                          <span className="font-bold text-sm text-[#1D243B]">
                            #{ord.order_code}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#EAF4F0] border border-[#1D243B] text-[10px] font-bold">
                            {ord.store_name}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-white border border-[#DFECE7] text-[10px] font-semibold uppercase">
                            {ord.order_source}
                          </span>
                        </div>
                        <p className="text-[#3D4E49]">
                          {ord.customer_name} • {ord.service_name} (
                          {ord.quantity} {ord.unit})
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-bold text-sm text-[#1D243B]">
                          {formatRupiah(ord.total_price)}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border border-[#1D243B] ${meta.bg} ${meta.text}`}
                        >
                          {meta.label}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border border-[#1D243B] ${
                            ord.payment_status === "paid"
                              ? "bg-[#C8F3D8] text-[#166534]"
                              : "bg-[#FFF3B0] text-[#B45309]"
                          }`}
                        >
                          {ord.payment_status === "paid"
                            ? "Lunas"
                            : "Belum Lunas"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 4: WITHDRAWALS */}
        {activeTab === "withdrawals" && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-1.5">
                {(["all", "pending", "completed", "rejected"] as const).map(
                  (f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setWdFilter(f)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold border uppercase ${
                        wdFilter === f
                          ? "bg-[#FFF3B0] border-[#1D243B]"
                          : "bg-white border-[#DFECE7] text-[#5C6970]"
                      }`}
                    >
                      {f}
                    </button>
                  )
                )}
              </div>
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    "ecuci-withdrawals.csv",
                    [
                      "Toko",
                      "Bank",
                      "No Rekening",
                      "Atas Nama",
                      "Gross",
                      "Fee",
                      "Net",
                      "Status",
                    ],
                    filteredWithdrawals.map((w) => [
                      w.store_name,
                      w.bank_name,
                      w.account_number,
                      w.account_name,
                      w.gross_amount,
                      w.fee_amount,
                      w.net_amount,
                      w.status,
                    ])
                  )
                }
                className="px-4 py-2 rounded-full bg-white text-xs font-bold doobi-btn inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>

            {filteredWithdrawals.length === 0 ? (
              <div className="bg-white rounded-2xl p-6 clean-card text-center text-xs text-[#5C6970]">
                Belum ada riwayat penarikan saldo.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredWithdrawals.map((w) => (
                  <div
                    key={w.id}
                    className="bg-white rounded-2xl p-4 doobi-card-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-[#1D243B]">
                          {w.store_name}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border border-[#1D243B] uppercase ${
                            w.status === "completed"
                              ? "bg-[#C8F3D8] text-[#166534]"
                              : w.status === "rejected"
                              ? "bg-[#FEE2E2] text-[#991B1B]"
                              : "bg-[#FFF3B0] text-[#B45309]"
                          }`}
                        >
                          {w.status}
                        </span>
                      </div>
                      <p className="text-[#3D4E49]">
                        Transfer Bersih:{" "}
                        <strong className="text-[#187A69]">
                          {formatRupiah(w.net_amount)}
                        </strong>{" "}
                        (Gross {formatRupiah(w.gross_amount)} • Fee{" "}
                        {w.fee_percent}% = {formatRupiah(w.fee_amount)})
                      </p>
                      <p className="text-[#5C6970]">
                        Tujuan: <strong>{w.bank_name}</strong> •{" "}
                        {w.account_number} a.n. {w.account_name}
                      </p>
                    </div>

                    {w.status === "pending" && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            handleProcessWithdrawal(w.id, "completed")
                          }
                          className="px-3.5 py-2 rounded-full bg-[#7CE0CE] text-[#1D243B] text-xs font-bold doobi-btn"
                        >
                          Tandai Sudah Transfer
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleProcessWithdrawal(w.id, "rejected")
                          }
                          className="px-3.5 py-2 rounded-full bg-[#FEE2E2] text-[#991B1B] border border-[#1D243B] text-xs font-bold"
                        >
                          Tolak & Refund
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 5: PAYMENT INTENTS (QRIS & PAYHOOK + SIMULATOR) */}
        {activeTab === "intents" && (
          <section className="space-y-4">
            <form
              onSubmit={handleSimulatePayhook}
              className="bg-[#FFF3B0] rounded-2xl p-4 doobi-card-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="text-xs">
                <p className="font-bold text-[#1D243B]">
                  Simulasi Payhook Android (Uji Cocokkan Nominal)
                </p>
                <p className="text-[#5A5330]">
                  Masukkan nominal pas tagihan PENDING (termasuk kode unik)
                  untuk menguji settlement otomatis.
                </p>
              </div>
              <div className="flex gap-2 shrink-0">
                <input
                  type="number"
                  placeholder="cth: 35127"
                  value={simAmount}
                  onChange={(e) => setSimAmount(e.target.value)}
                  className="w-32 px-3 py-2 rounded-xl bg-white border border-[#1D243B] text-xs font-bold focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={simLoading}
                  className="px-4 py-2 rounded-xl bg-[#187A69] text-white text-xs font-bold doobi-btn inline-flex items-center gap-1"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Simulasi</span>
                </button>
              </div>
            </form>

            <div className="flex gap-1.5">
              {(["all", "PENDING", "PAID"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setIntentFilter(f)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold border ${
                    intentFilter === f
                      ? "bg-[#FFF3B0] border-[#1D243B]"
                      : "bg-white border-[#DFECE7] text-[#5C6970]"
                  }`}
                >
                  {f === "all" ? "Semua" : f}
                </button>
              ))}
            </div>

            {filteredIntents.length === 0 ? (
              <div className="bg-white rounded-2xl p-6 clean-card text-center text-xs text-[#5C6970]">
                Belum ada tagihan QRIS tercatat.
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredIntents.map((intent) => (
                  <div
                    key={intent.id}
                    className="bg-white rounded-2xl p-4 doobi-card-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <QrCode className="w-4 h-4 text-[#187A69]" />
                        <span className="font-bold text-[#1D243B]">
                          {intent.store_name}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#EAF4F0] border border-[#1D243B] text-[10px] font-bold uppercase">
                          {intent.intent_type}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border border-[#1D243B] ${
                            intent.status === "PAID"
                              ? "bg-[#C8F3D8] text-[#166534]"
                              : "bg-[#FFF3B0] text-[#B45309]"
                          }`}
                        >
                          {intent.status}
                        </span>
                      </div>
                      <p className="text-[#3D4E49]">
                        Nominal Pas:{" "}
                        <strong>{formatRupiah(intent.total_amount)}</strong>{" "}
                        (Dasar {formatRupiah(intent.base_amount)} + Kode Unik Rp
                        {intent.unique_code})
                      </p>
                      <p className="text-[11px] text-[#8B9B95]">
                        {new Date(intent.created_at).toLocaleString("id-ID")}
                      </p>
                    </div>

                    {intent.status === "PENDING" && (
                      <button
                        type="button"
                        onClick={() => handleVerifyIntentManual(intent.id)}
                        className="px-3.5 py-2 rounded-full bg-[#7CE0CE] text-[#1D243B] text-xs font-bold doobi-btn shrink-0"
                      >
                        Verifikasi Manual (Mark PAID)
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 6: PENGATURAN GLOBAL PLATFORM */}
        {activeTab === "settings" && (
          <form onSubmit={handleSaveSettings} className="space-y-5">
            {/* 1. Identitas & Maintenance */}
            <div className="bg-white rounded-3xl p-5 doobi-card-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-[#1D243B] flex items-center gap-2">
                  <Settings className="w-4 h-4 text-[#187A69]" />
                  <span>Identitas & Mode Pemeliharaan</span>
                </h2>
                <span
                  className={`px-2.5 py-1 rounded-full border border-[#1D243B] text-[10px] font-bold ${
                    settings.maintenance_mode
                      ? "bg-[#FEE2E2] text-[#991B1B]"
                      : "bg-[#C8F3D8] text-[#166534]"
                  }`}
                >
                  {settings.maintenance_mode
                    ? "Mode Pemeliharaan Aktif"
                    : "Sistem Beroperasi Normal"}
                </span>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 text-sm">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#1D243B]">
                    Nama Platform
                  </label>
                  <input
                    type="text"
                    value={settings.platform_name}
                    onChange={(e) =>
                      setSettings({ ...settings, platform_name: e.target.value })
                    }
                    className="w-full px-4 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] text-sm font-medium focus:border-[#1D243B] focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#1D243B]">
                    Domain Utama Produksi
                  </label>
                  <input
                    type="url"
                    value={settings.production_domain}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        production_domain: e.target.value,
                      })
                    }
                    className="w-full px-4 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] text-sm font-medium focus:border-[#1D243B] focus:outline-none"
                  />
                </div>
              </div>

              <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#FFF3B0] border border-[#1D243B] cursor-pointer text-sm">
                <input
                  type="checkbox"
                  checked={settings.maintenance_mode}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      maintenance_mode: e.target.checked,
                    })
                  }
                  className="w-4 h-4 mt-0.5 accent-[#187A69]"
                />
                <div>
                  <p className="font-bold text-[#1D243B] flex items-center gap-1.5">
                    <Wrench className="w-4 h-4" />
                    <span>
                      Kunci Akses Pemesanan Sementara (Aktifkan Mode
                      Pemeliharaan)
                    </span>
                  </p>
                  <p className="text-xs text-[#5A5330] mt-0.5">
                    Pengunjung Link-in-Bio tidak bisa mengirim pesanan baru dan
                    melihat pesan pemeliharaan resmi di bawah ini.
                  </p>
                </div>
              </label>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#1D243B]">
                  Pesan Kustom Pemeliharaan ke Pengunjung
                </label>
                <textarea
                  rows={4}
                  value={settings.maintenance_message}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      maintenance_message: e.target.value,
                    })
                  }
                  className="w-full px-4 py-3 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] text-sm leading-relaxed focus:border-[#1D243B] focus:outline-none resize-y min-h-[100px]"
                />
              </div>
            </div>

            {/* 2. Pengumuman Siaran Global */}
            <div className="bg-white rounded-3xl p-5 doobi-card-sm space-y-3.5 text-sm">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-[#1D243B] flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-[#B45309]" />
                  <span>Pengumuman Siaran Global (Pop-up Modal)</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setPreviewBroadcast(true)}
                  className="px-3 py-1.5 rounded-full bg-[#FFF3B0] text-[#1D243B] text-xs font-bold doobi-btn inline-flex items-center gap-1.5"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Pratinjau Pop-up</span>
                </button>
              </div>

              <label className="flex items-center gap-2.5 font-bold text-[#1D243B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.broadcast_enabled}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      broadcast_enabled: e.target.checked,
                    })
                  }
                  className="w-4 h-4 accent-[#187A69]"
                />
                <span>
                  Aktifkan Pengumuman (muncul di semua perangkat pengunjung)
                </span>
              </label>

              <input
                type="text"
                placeholder="Judul Pengumuman"
                value={settings.broadcast_title}
                onChange={(e) =>
                  setSettings({ ...settings, broadcast_title: e.target.value })
                }
                className="w-full px-4 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] text-sm font-semibold focus:border-[#1D243B] focus:outline-none"
              />
              <textarea
                rows={4}
                placeholder="Isi pengumuman resmi platform..."
                value={settings.broadcast_message}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    broadcast_message: e.target.value,
                  })
                }
                className="w-full px-4 py-3 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] text-sm leading-relaxed focus:border-[#1D243B] focus:outline-none resize-y min-h-[100px]"
              />

              {/* Multi-Popup Iklan & Pengumuman Bergambar */}
              <div className="pt-3 border-t border-[#EFF5F2] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-[#1D243B]">
                      Daftar Popup Iklan &amp; Pengumuman ({(settings.announcements ?? []).length})
                    </p>
                    <p className="text-[11px] text-[#5C6970]">
                      Tambahkan beberapa popup iklan (gambar dan/atau teks) yang muncul di dashboard pemilik laundry.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const list = settings.announcements ?? [];
                      setSettings({
                        ...settings,
                        announcements: [
                          ...list,
                          {
                            id: `ad-${Date.now()}`,
                            title: "",
                            message: "",
                            image_url: "",
                            cta_label: "",
                            cta_url: "",
                            is_active: true,
                          },
                        ],
                      });
                    }}
                    className="px-3 py-1.5 rounded-full bg-[#187A69] text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah Popup
                  </button>
                </div>

                {(settings.announcements ?? []).map((ad, idx) => (
                  <div
                    key={ad.id}
                    className="p-3.5 rounded-2xl bg-[#F8FCFA] border border-[#CFE0D9] space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[#187A69]">
                        Popup #{idx + 1}
                      </span>
                      <div className="flex items-center gap-2">
                        <label className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1D243B] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={ad.is_active}
                            onChange={(e) => {
                              const next = [...(settings.announcements ?? [])];
                              next[idx] = { ...ad, is_active: e.target.checked };
                              setSettings({ ...settings, announcements: next });
                            }}
                            className="accent-[#187A69]"
                          />
                          Aktif
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            const next = (settings.announcements ?? []).filter(
                              (_, i) => i !== idx
                            );
                            setSettings({ ...settings, announcements: next });
                          }}
                          className="p-1.5 rounded-lg bg-red-50 text-red-600"
                          title="Hapus popup"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <input
                      type="text"
                      placeholder="Judul Iklan / Pengumuman (opsional jika pakai gambar)"
                      value={ad.title}
                      onChange={(e) => {
                        const next = [...(settings.announcements ?? [])];
                        next[idx] = { ...ad, title: e.target.value };
                        setSettings({ ...settings, announcements: next });
                      }}
                      className="w-full px-4 py-2.5 rounded-xl bg-white border border-[#CFE0D9] text-sm font-bold"
                    />

                    <textarea
                      rows={4}
                      placeholder="Teks / deskripsi iklan atau pengumuman..."
                      value={ad.message}
                      onChange={(e) => {
                        const next = [...(settings.announcements ?? [])];
                        next[idx] = { ...ad, message: e.target.value };
                        setSettings({ ...settings, announcements: next });
                      }}
                      className="w-full px-4 py-3 rounded-xl bg-white border border-[#CFE0D9] text-sm leading-relaxed resize-y min-h-[96px]"
                    />

                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold text-[#1D243B] flex items-center gap-1">
                        <ImagePlus className="w-3.5 h-3.5 text-[#187A69]" />
                        Upload Gambar Iklan (Opsional)
                      </label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = () => {
                            const img = new Image();
                            img.onload = () => {
                              const maxDim = 960;
                              const scale = Math.min(
                                1,
                                maxDim / Math.max(img.width, img.height)
                              );
                              const canvas = document.createElement("canvas");
                              canvas.width = Math.round(img.width * scale);
                              canvas.height = Math.round(img.height * scale);
                              canvas
                                .getContext("2d")
                                ?.drawImage(img, 0, 0, canvas.width, canvas.height);
                              canvas.toBlob(
                                async (blob) => {
                                  if (!blob) return;
                                  const fd = new FormData();
                                  fd.append("file", blob, "ad.jpg");
                                  const upRes = await fetch(
                                    "/api/master/upload-ad-image",
                                    { method: "POST", body: fd }
                                  );
                                  const upData = await upRes.json();
                                  if (!upRes.ok || !upData.url) {
                                    showToast(
                                      upData.error ?? "Gagal upload gambar ke Storage."
                                    );
                                    return;
                                  }
                                  const next = [...(settings.announcements ?? [])];
                                  next[idx] = { ...ad, image_url: upData.url };
                                  setSettings({ ...settings, announcements: next });
                                  showToast("Gambar terkompres & tersimpan di Supabase Storage!");
                                },
                                "image/jpeg",
                                0.78
                              );
                            };
                            img.src = String(reader.result);
                          };
                          reader.readAsDataURL(file);
                        }}
                        className="w-full text-[11px] file:mr-2 file:py-1 file:px-3 file:rounded-full file:border file:border-[#1D243B] file:bg-[#D9F4EE] file:text-[11px] file:font-bold"
                      />
                      {ad.image_url && (
                        <div className="flex items-center gap-2">
                          <img
                            src={ad.image_url}
                            alt={ad.title || "Iklan"}
                            className="h-20 rounded-xl border border-[#CFE0D9] object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const next = [...(settings.announcements ?? [])];
                              next[idx] = { ...ad, image_url: "" };
                              setSettings({ ...settings, announcements: next });
                            }}
                            className="text-[10px] font-bold text-red-600 underline"
                          >
                            Hapus Gambar
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="Teks Tombol CTA (opsional)"
                        value={ad.cta_label ?? ""}
                        onChange={(e) => {
                          const next = [...(settings.announcements ?? [])];
                          next[idx] = { ...ad, cta_label: e.target.value };
                          setSettings({ ...settings, announcements: next });
                        }}
                        className="px-3 py-1.5 rounded-xl bg-white border border-[#CFE0D9] text-xs"
                      />
                      <input
                        type="text"
                        placeholder="Link Tujuan https://... (opsional)"
                        value={ad.cta_url ?? ""}
                        onChange={(e) => {
                          const next = [...(settings.announcements ?? [])];
                          next[idx] = { ...ad, cta_url: e.target.value };
                          setSettings({ ...settings, announcements: next });
                        }}
                        className="px-3 py-1.5 rounded-xl bg-white border border-[#CFE0D9] text-xs"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 3. Kebijakan Finansial & Pendaftaran */}
            <div className="bg-white rounded-3xl p-5 doobi-card-sm space-y-4 text-xs">
              <h2 className="font-display text-lg font-bold text-[#1D243B]">
                Kebijakan Finansial & Pendaftaran Toko Baru
              </h2>

              <div className="grid sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-[#1D243B]">
                    Min. Penarikan Saldo
                  </label>
                  <IdrInput
                    value={settings.min_withdraw_amount}
                    onValueChange={(raw) =>
                      setSettings({
                        ...settings,
                        min_withdraw_amount: Number(raw) || 0,
                      })
                    }
                    className="rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] focus-within:border-[#1D243B]"
                    inputClassName="text-xs font-bold py-2.5 pr-3"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-[#1D243B]">
                    Fee Withdraw Free (%)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={settings.free_withdraw_fee_percent}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        free_withdraw_fee_percent: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] font-bold focus:border-[#1D243B] focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-[#1D243B]">
                    Harga Langganan Pro
                  </label>
                  <IdrInput
                    value={settings.pro_plan_price}
                    onValueChange={(raw) =>
                      setSettings({
                        ...settings,
                        pro_plan_price: Number(raw) || 0,
                      })
                    }
                    className="rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] focus-within:border-[#1D243B]"
                    inputClassName="text-xs font-bold py-2.5 pr-3"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    setSettings({ ...settings, registration_policy: "INSTANT" })
                  }
                  className={`text-left p-3.5 rounded-2xl border-[1.5px] transition-all ${
                    settings.registration_policy === "INSTANT"
                      ? "bg-[#D9F4EE] border-[#1D243B]"
                      : "bg-[#F8FCFA] border-[#DFECE7]"
                  }`}
                >
                  <p className="font-bold text-[#1D243B]">
                    ⚡ Langsung Aktif (Instant Active)
                  </p>
                  <p className="text-[11px] text-[#3D4E49] mt-1">
                    Toko laundry baru langsung aktif dan bisa membagikan
                    Link-in-Bio ke publik tanpa menunggu persetujuan.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setSettings({
                      ...settings,
                      registration_policy: "APPROVAL_NEEDED",
                    })
                  }
                  className={`text-left p-3.5 rounded-2xl border-[1.5px] transition-all ${
                    settings.registration_policy === "APPROVAL_NEEDED"
                      ? "bg-[#FFF3B0] border-[#1D243B]"
                      : "bg-[#F8FCFA] border-[#DFECE7]"
                  }`}
                >
                  <p className="font-bold text-[#1D243B]">
                    🛡️ Perlu Persetujuan (Approval Needed)
                  </p>
                  <p className="text-[11px] text-[#3D4E49] mt-1">
                    Toko baru berstatus ditinjau terlebih dahulu di tab Toko
                    sebelum link publiknya aktif.
                  </p>
                </button>
              </div>
            </div>

            {/* 4. Pusat Kontak Helpdesk & Media Sosial */}
            <div className="bg-white rounded-3xl p-5 doobi-card-sm space-y-3 text-xs">
              <h2 className="font-display text-lg font-bold text-[#1D243B]">
                Pusat Kontak Helpdesk & Media Sosial Resmi
              </h2>
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-[#1D243B]">
                    Nomor WhatsApp CS / Helpdesk
                  </label>
                  <input
                    type="text"
                    value={settings.helpdesk_whatsapp}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        helpdesk_whatsapp: e.target.value,
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] focus:border-[#1D243B] focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-[#1D243B]">
                    Email Helpdesk Resmi
                  </label>
                  <input
                    type="email"
                    value={settings.helpdesk_email}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        helpdesk_email: e.target.value,
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] focus:border-[#1D243B] focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-[#1D243B]">
                    Akun Instagram Resmi
                  </label>
                  <input
                    type="url"
                    value={settings.instagram_url}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        instagram_url: e.target.value,
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] focus:border-[#1D243B] focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-[#1D243B]">
                    Akun TikTok Resmi
                  </label>
                  <input
                    type="url"
                    value={settings.tiktok_url}
                    onChange={(e) =>
                      setSettings({ ...settings, tiktok_url: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] focus:border-[#1D243B] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Pengaturan 2 Master QRIS */}
            <div className="bg-white rounded-3xl p-5 doobi-card space-y-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#D9F4EE] border border-[#1D243B] flex items-center justify-center">
                  <QrCode className="w-4 h-4 text-[#187A69]" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-[#1D243B]">
                    Pengaturan 2 Master QRIS (Utama &amp; KreaWords)
                  </h2>
                  <p className="text-[11px] text-[#5C6970]">
                    Atur QRIS mana yang ditampilkan di halaman pembayaran (bisa
                    juga lewat Telegram: /qris1, /qris2, /qrismix).
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                {(
                  [
                    {
                      id: "qris1",
                      title: "1. QRIS 1 (Utama)",
                      desc: "Gunakan QRIS pertama untuk semua transaksi.",
                    },
                    {
                      id: "qris2",
                      title: "2. QRIS 2 (KreaWords)",
                      desc: "Gunakan QRIS KreaWords - Software.",
                    },
                    {
                      id: "mix",
                      title: "3. Campur (Mix)",
                      desc: "Bergantian otomatis antara QRIS 1 & QRIS 2.",
                    },
                  ] as const
                ).map((opt) => {
                  const active = (settings.qris_mode ?? "qris1") === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setSettings({ ...settings, qris_mode: opt.id })
                      }
                      className={`text-left rounded-2xl p-3.5 border-[1.5px] transition-all ${
                        active
                          ? "bg-[#D9F4EE] border-[#1D243B]"
                          : "bg-[#F8FCFA] border-[#DFECE7]"
                      }`}
                    >
                      <p className="font-bold text-[#1D243B]">{opt.title}</p>
                      <p className="text-[11px] text-[#5C6970] mt-0.5">
                        {opt.desc}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="space-y-1">
                  <label className="font-bold text-[#1D243B]">
                    Payload String QRIS 1 (Opsional)
                  </label>
                  <input
                    type="text"
                    placeholder="Kosongkan untuk pakai default .env.local"
                    value={settings.qris_payload_1 ?? ""}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        qris_payload_1: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] focus:border-[#1D243B] focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-[#1D243B]">
                    Payload String QRIS 2 (KreaWords - Opsional)
                  </label>
                  <input
                    type="text"
                    placeholder="Kosongkan untuk pakai gambar QRIS KreaWords"
                    value={settings.qris_payload_2 ?? ""}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        qris_payload_2: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] focus:border-[#1D243B] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleResetSettings}
                disabled={savingSettings}
                className="px-4 py-2.5 rounded-full bg-white text-xs font-bold text-[#1D243B] doobi-btn inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset ke Default</span>
              </button>
              <button
                type="submit"
                disabled={savingSettings}
                className="px-6 py-2.5 rounded-full bg-[#187A69] text-white text-xs font-bold doobi-btn inline-flex items-center gap-2 disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                <span>
                  {savingSettings
                    ? "Menyimpan..."
                    : "Simpan Semua Pengaturan"}
                </span>
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
