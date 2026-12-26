"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import {
  ArrowRight,
  Bell,
  Clock,
  Coins,
  Copy,
  Crown,
  Download,
  ExternalLink,
  Home,
  LogOut,
  MessageCircle,
  Package,
  Pencil,
  Plus,
  QrCode,
  Search,
  Settings,
  Shirt,
  Trash2,
  TrendingUp,
  Users,
  Wallet,
  X,
} from "lucide-react";
import {
  EcuciLogo,
  StorefrontIllustration,
} from "./EcuciIllustrations";
import {
  CustomerProfile,
  ExpenseRecord,
  LaundryOrder,
  ORDER_STATUS_META,
  OrderStatus,
  PaymentIntent,
  PickupType,
  SAAS_CONFIG,
  ServiceItem,
  StoreData,
  WithdrawalRecord,
  formatRupiah,
} from "@/lib/types";
import { createClient } from "@/lib/supabase/client";

type AdminTab = "beranda" | "pesanan" | "pelanggan" | "keuangan" | "pengaturan";
type OrderFilter = "all" | "active" | "ready" | "unpaid";

export default function OwnerDashboard({
  ownerEmail,
}: {
  ownerEmail?: string | null;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<AdminTab>("beranda");
  const [store, setStore] = useState<StoreData | null>(null);
  const [orders, setOrders] = useState<LaundryOrder[]>([]);
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRecord[]>([]);
  const [origin, setOrigin] = useState("https://ecuci.id");
  const [nowMs, setNowMs] = useState<number>(0);
  const [hasNewOrder, setHasNewOrder] = useState(false);
  const prevOrderCountRef = useRef<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Onboarding Form (jika pemilik baru belum punya toko)
  const [obName, setObName] = useState("");
  const [obSlug, setObSlug] = useState("");
  const [obWhatsapp, setObWhatsapp] = useState("");
  const [obAddress, setObAddress] = useState("");
  const [obSubmitting, setObSubmitting] = useState(false);

  // Share & QR Modal
  const [qrOpen, setQrOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState("");

  // Modal Pembayaran QRIS Platform (Token Deposit 50-200 & Pro Subscription 500-999)
  const [saasQrisIntent, setSaasQrisIntent] = useState<PaymentIntent | null>(
    null
  );
  const [saasQrisImg, setSaasQrisImg] = useState("");
  const [depositAmount, setDepositAmount] = useState("5000");

  // Withdraw Form
  const [wdAmount, setWdAmount] = useState("");
  const [wdBank, setWdBank] = useState("");
  const [wdAccNum, setWdAccNum] = useState("");
  const [wdAccName, setWdAccName] = useState("");
  const [wdSubmitting, setWdSubmitting] = useState(false);

  // Order Search & Filter
  const [searchQuery, setSearchQuery] = useState("");
  const [orderFilter, setOrderFilter] = useState<OrderFilter>("all");

  // Modal Tambah Pesanan Manual (Walk-in, potong 2 token poin)
  const [newOrderOpen, setNewOrderOpen] = useState(false);
  const [walkName, setWalkName] = useState("");
  const [walkPhone, setWalkPhone] = useState("");
  const [walkAddress, setWalkAddress] = useState("");
  const [walkServiceId, setWalkServiceId] = useState("");
  const [walkQty, setWalkQty] = useState("3");
  const [walkPickup, setWalkPickup] = useState<PickupType>("drop_off");
  const [walkPaid, setWalkPaid] = useState(false);

  // Edit Berat / Harga Order
  const [editingOrder, setEditingOrder] = useState<LaundryOrder | null>(null);
  const [editQty, setEditQty] = useState("");
  const [editPrice, setEditPrice] = useState("");

  // Pengeluaran
  const [expTitle, setExpTitle] = useState("");
  const [expAmount, setExpAmount] = useState("");

  // Tambah Layanan Baru
  const [newSvcName, setNewSvcName] = useState("");
  const [newSvcPrice, setNewSvcPrice] = useState("");
  const [newSvcUnit, setNewSvcUnit] = useState<"kg" | "item" | "paket">("kg");
  const [newSvcIcon, setNewSvcIcon] = useState<
    "shirt" | "washer" | "bolt" | "scooter"
  >("shirt");

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const loadDashboardData = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/store");
      if (res.status === 401) {
        router.push("/admin/login");
        return;
      }
      const data = await res.json();
      setStore(data.store ?? null);
      const nextOrders: LaundryOrder[] = data.orders ?? [];
      if (
        prevOrderCountRef.current !== null &&
        nextOrders.length > prevOrderCountRef.current
      ) {
        setHasNewOrder(true);
        showToast("Pesanan baru masuk!");
      }
      prevOrderCountRef.current = nextOrders.length;
      setOrders(nextOrders);
      setCustomers(data.customers ?? []);
      const svcs: ServiceItem[] = data.services ?? [];
      setServices(svcs);
      if (svcs[0]) setWalkServiceId((prev) => prev || svcs[0].id);
      setExpenses(data.expenses ?? []);
      setWithdrawals(data.withdrawals ?? []);

      if (data.store) {
        setWdBank(data.store.payout_bank ?? "");
        setWdAccNum(data.store.payout_account_number ?? "");
        setWdAccName(data.store.payout_account_name ?? "");
      }
    } catch {
      showToast("Gagal memuat data dari Supabase.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
    setNowMs(Date.now());
    loadDashboardData();
  }, [loadDashboardData]);

  // Auto-refresh order masuk setiap 15 detik
  useEffect(() => {
    if (!store) return;
    const interval = setInterval(() => {
      loadDashboardData();
    }, 15000);
    return () => clearInterval(interval);
  }, [store, loadDashboardData]);

  // Poll QRIS Payment Intent status (Deposit Token / Subscription Pro)
  useEffect(() => {
    if (!saasQrisIntent || saasQrisIntent.status === "PAID") return;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(
          `/api/payment/qris/create?intentId=${encodeURIComponent(saasQrisIntent.id)}`
        ).then((r) => r.json());
        if (res.intent?.status === "PAID") {
          setSaasQrisIntent(res.intent);
          showToast("Pembayaran dikonfirmasi Payhook!");
          loadDashboardData();
        }
      } catch {
        // Ignore poll error
      }
    }, 4000);
    return () => clearInterval(timer);
  }, [saasQrisIntent, loadDashboardData]);

  const isProActive = useMemo(() => {
    if (!store || store.plan !== "pro") return false;
    if (!store.plan_expires_at) return true;
    return nowMs > 0 && new Date(store.plan_expires_at).getTime() > nowMs;
  }, [store, nowMs]);

  const storeShareUrl = store ? `${origin}/${store.slug}` : "";

  const metrics = useMemo(() => {
    const omzet = orders.reduce((acc, o) => acc + (o.total_price || 0), 0);
    const paid = orders
      .filter((o) => o.payment_status === "paid")
      .reduce((acc, o) => acc + (o.total_price || 0), 0);
    const unpaidOrders = orders.filter((o) => o.payment_status === "unpaid");
    const piutang = unpaidOrders.reduce(
      (acc, o) => acc + (o.total_price || 0),
      0
    );
    const pengeluaran = expenses.reduce((acc, e) => acc + (e.amount || 0), 0);
    return {
      omzet,
      paid,
      piutang,
      unpaidCount: unpaidOrders.length,
      pengeluaran,
    };
  }, [orders, expenses]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderFilter === "active" && o.status === "completed") return false;
      if (
        orderFilter === "ready" &&
        o.status !== "ready" &&
        o.status !== "delivering"
      )
        return false;
      if (orderFilter === "unpaid" && o.payment_status !== "unpaid")
        return false;
      if (!q) return true;
      return (
        o.order_code.toLowerCase().includes(q) ||
        o.customer_name.toLowerCase().includes(q) ||
        o.customer_phone.toLowerCase().includes(q)
      );
    });
  }, [orders, searchQuery, orderFilter]);

  const handleCreateStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setObSubmitting(true);
    try {
      const res = await fetch("/api/admin/store", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: obName,
          slug: obSlug,
          whatsapp: obWhatsapp,
          address: obAddress,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? "Gagal membuat toko.");
      } else {
        showToast("Toko berhasil dibuat!");
        await loadDashboardData();
      }
    } catch {
      showToast("Gagal terhubung ke server.");
    } finally {
      setObSubmitting(false);
    }
  };

  const handleOpenQr = async () => {
    if (!storeShareUrl) return;
    try {
      const url = await QRCode.toDataURL(storeShareUrl, {
        width: 320,
        margin: 2,
        color: { dark: "#1D243B", light: "#FFFFFF" },
      });
      setQrDataUrl(url);
      setQrOpen(true);
    } catch {
      showToast("Gagal membuat QR Code.");
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(storeShareUrl);
      showToast("Link toko berhasil disalin!");
    } catch {
      showToast("Salin manual dari kotak link ya.");
    }
  };

  const startSaasQris = async (
    intentType: "token_deposit" | "subscription",
    amount?: number
  ) => {
    try {
      const res = await fetch("/api/payment/qris/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          intent_type: intentType,
          amount,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? "Gagal membuat tagihan QRIS.");
        return;
      }
      setSaasQrisIntent(data.intent);
      if (data.qris_payload) {
        const img = await QRCode.toDataURL(data.qris_payload, {
          width: 280,
          margin: 2,
          color: { dark: "#1D243B", light: "#FFFFFF" },
        });
        setSaasQrisImg(img);
      } else {
        setSaasQrisImg("");
      }
    } catch {
      showToast("Gagal membuat tagihan QRIS.");
    }
  };

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    setWdSubmitting(true);
    try {
      const res = await fetch("/api/admin/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: Number(wdAmount),
          bank_name: wdBank,
          account_number: wdAccNum,
          account_name: wdAccName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? "Gagal mengajukan penarikan.");
      } else {
        setStore((prev) =>
          prev ? { ...prev, escrow_balance: data.escrow_balance } : prev
        );
        setWithdrawals((prev) => [data.withdrawal, ...prev]);
        setWdAmount("");
        showToast("Permintaan penarikan saldo berhasil dikirim!");
      }
    } catch {
      showToast("Gagal mengajukan penarikan.");
    } finally {
      setWdSubmitting(false);
    }
  };

  const handleStatusChange = async (id: string, status: OrderStatus) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === id ? { ...o, status } : o))
    );
    await fetch("/api/admin/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    }).catch(() => {});
    showToast(`Status diubah ke ${ORDER_STATUS_META[status].label}`);
  };

  const handleTogglePayment = async (
    id: string,
    current: "paid" | "unpaid"
  ) => {
    const next = current === "paid" ? "unpaid" : "paid";
    setOrders((prev) =>
      prev.map((o) => (o.id === id ? { ...o, payment_status: next } : o))
    );
    await fetch("/api/admin/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, payment_status: next }),
    }).catch(() => {});
    showToast(next === "paid" ? "Ditandai Lunas (Cash)" : "Ditandai Belum Lunas");
  };

  const handleCreateWalkInOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const svc = services.find((s) => s.id === walkServiceId) ?? services[0];
    if (!svc) return;
    const qty = Math.max(0.5, Number(walkQty) || 1);
    const total = Math.round(svc.price * qty);

    const res = await fetch("/api/admin/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customer_name: walkName.trim(),
        customer_phone: walkPhone.trim(),
        customer_address: walkAddress.trim(),
        service_id: svc.id,
        service_name: svc.name,
        quantity: qty,
        unit: svc.unit,
        total_price: total,
        pickup_type: walkPickup,
        payment_status: walkPaid ? "paid" : "unpaid",
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error ?? "Gagal menambah pesanan.");
      if (res.status === 402) {
        setNewOrderOpen(false);
        setActiveTab("keuangan");
      }
      return;
    }

    setOrders((prev) => [data.order, ...prev]);
    setStore((prev) =>
      prev ? { ...prev, token_points: data.token_points } : prev
    );
    setWalkName("");
    setWalkPhone("");
    setWalkAddress("");
    setWalkQty("3");
    setWalkPaid(false);
    setNewOrderOpen(false);
    showToast(`Pesanan #${data.order.order_code} tersimpan (-2 Token Poin)`);
  };

  const openEditOrder = (ord: LaundryOrder) => {
    setEditingOrder(ord);
    setEditQty(String(ord.quantity));
    setEditPrice(String(ord.total_price));
  };

  const handleEditQtyChange = (val: string) => {
    setEditQty(val);
    if (!editingOrder || !store) return;
    const svc = services.find((s) => s.name === editingOrder.service_name);
    const num = Number(val);
    if (svc && !Number.isNaN(num) && num > 0) {
      const subtotal = Math.round(svc.price * num);
      const fee = store.delivery_fee ?? 0;
      const freeMin = store.free_delivery_min ?? 0;
      const applyDelivery =
        editingOrder.pickup_type === "pickup_delivery" &&
        fee > 0 &&
        !(freeMin > 0 && subtotal >= freeMin);
      setEditPrice(String(subtotal + (applyDelivery ? fee : 0)));
    }
  };

  const handleSaveEditOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder) return;
    const qty = Math.max(0.5, Number(editQty) || editingOrder.quantity);
    const total = Math.max(0, Math.round(Number(editPrice) || 0));
    const res = await fetch("/api/admin/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: editingOrder.id,
        quantity: qty,
        total_price: total,
      }),
    });
    if (res.ok) {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === editingOrder.id
            ? {
                ...o,
                quantity: qty,
                total_price: total,
                is_weight_confirmed: true,
              }
            : o
        )
      );
      setEditingOrder(null);
      showToast("Berat & harga diperbarui!");
    }
  };

  const buildWaLink = (ord: LaundryOrder) => {
    if (!store) return null;
    const raw = (ord.customer_phone ?? "").replace(/\D/g, "");
    if (!raw || raw.length < 8) return null;
    const waPhone = raw.startsWith("0") ? "62" + raw.slice(1) : raw;
    const statusLabel = ORDER_STATUS_META[ord.status].label;
    const payLabel =
      ord.payment_status === "paid" ? "Lunas" : "Belum Lunas";
    const text = `Halo Kak ${ord.customer_name}, update cucian *#${ord.order_code}* di *${store.name}*:\n• Layanan: ${ord.service_name} (${ord.is_weight_confirmed ? `${ord.quantity} ${ord.unit}` : "Menunggu Ditimbang"})\n• Status: *${statusLabel}*\n• Total: ${ord.is_weight_confirmed ? formatRupiah(ord.total_price) : "Belum Ditimbang"} (${payLabel})\n\nLihat Nota Digital:\n${origin}/tiket/${ord.order_code}`;
    return `https://wa.me/${waPhone}?text=${encodeURIComponent(text)}`;
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: expTitle, amount: Number(expAmount) }),
    });
    const data = await res.json();
    if (res.ok && data.expense) {
      setExpenses((prev) => [data.expense, ...prev]);
      setExpTitle("");
      setExpAmount("");
      showToast("Pengeluaran dicatat!");
    }
  };

  const handleAddService = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/services", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newSvcName,
        price: Number(newSvcPrice),
        unit: newSvcUnit,
        icon_key: newSvcIcon,
      }),
    });
    const data = await res.json();
    if (res.ok && data.service) {
      setServices((prev) => [...prev, data.service]);
      setNewSvcName("");
      setNewSvcPrice("");
      showToast(`Layanan "${data.service.name}" ditambahkan!`);
    } else {
      showToast(data.error ?? "Gagal menambah layanan.");
    }
  };

  const handlePriceChange = async (svc: ServiceItem, price: number) => {
    setServices((prev) =>
      prev.map((s) => (s.id === svc.id ? { ...s, price } : s))
    );
    await fetch("/api/admin/services", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: svc.id, price, unit: svc.unit }),
    });
  };

  const handleToggleService = async (svc: ServiceItem) => {
    const nextActive = !svc.is_active;
    setServices((prev) =>
      prev.map((s) => (s.id === svc.id ? { ...s, is_active: nextActive } : s))
    );
    await fetch("/api/admin/services", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: svc.id, is_active: nextActive }),
    });
    showToast(nextActive ? "Layanan diaktifkan" : "Layanan dinonaktifkan");
  };

  const handleDeleteService = async (id: string) => {
    if (services.length <= 1) {
      showToast("Minimal harus ada 1 layanan.");
      return;
    }
    const res = await fetch(`/api/admin/services?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setServices((prev) => prev.filter((s) => s.id !== id));
      showToast("Layanan dihapus");
    }
  };

  const handleSaveStoreConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store) return;
    const res = await fetch("/api/admin/store", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: store.name,
        slug: store.slug,
        whatsapp: store.whatsapp,
        address: store.address,
        maps_url: store.maps_url ?? "",
        delivery_fee: store.delivery_fee ?? 0,
        free_delivery_min: store.free_delivery_min ?? 0,
        telegram_chat_id: store.telegram_chat_id ?? "",
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error ?? "Gagal menyimpan perubahan.");
    } else {
      setStore(data.store);
      showToast("Pengaturan toko tersimpan!");
    }
  };

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/admin/login");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#EAF4F0] flex items-center justify-center p-4">
        <div className="px-5 py-3 rounded-2xl bg-[#FFF3B0] doobi-card-sm text-sm font-bold text-[#1D243B]">
          Memuat Dashboard eCuci...
        </div>
      </div>
    );
  }

  // Onboarding: Pemilik baru login Google dan belum punya toko
  if (!store) {
    return (
      <div className="min-h-screen bg-[#EAF4F0] flex items-center justify-center p-4">
        {toast && (
          <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[90%] max-w-[400px] bg-[#FFF3B0] text-[#1D243B] px-4 py-2.5 rounded-2xl doobi-card-sm text-xs font-bold text-center">
            {toast}
          </div>
        )}
        <form
          onSubmit={handleCreateStore}
          className="w-full max-w-[420px] bg-[#F8FCFA] rounded-[32px] p-6 doobi-card space-y-4"
        >
          <div className="flex items-center justify-between">
            <EcuciLogo size="md" />
            <button
              type="button"
              onClick={handleLogout}
              className="text-xs font-bold text-[#5C6970] hover:text-[#1D243B]"
            >
              Keluar
            </button>
          </div>
          <div className="bg-[#FFF3B0] rounded-2xl p-4 border border-[#1D243B]">
            <h1 className="font-display text-xl font-bold text-[#1D243B]">
              Buat Link-in-Bio Laundry Kamu
            </h1>
            <p className="text-xs text-[#3A3B47] mt-1">
              Login berhasil ({ownerEmail}). Lengkapi profil toko sekali untuk
              mulai menerima pesanan.
            </p>
          </div>

          <input
            type="text"
            placeholder="Nama Laundry (cth: Laundry Bersih Jaya)"
            value={obName}
            onChange={(e) => {
              setObName(e.target.value);
              if (!obSlug) {
                setObSlug(
                  e.target.value
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, "-")
                    .replace(/^-|-$/g, "")
                );
              }
            }}
            required
            className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#CFE0D9] text-sm focus:outline-none focus:border-[#1D243B]"
          />
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[#1D243B]">
              Slug Link Unik ({origin}/l/...)
            </label>
            <input
              type="text"
              placeholder="cth: bersih-jaya"
              value={obSlug}
              onChange={(e) => setObSlug(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#CFE0D9] text-sm focus:outline-none focus:border-[#1D243B]"
            />
          </div>
          <input
            type="tel"
            placeholder="No. WhatsApp Toko (cth: 081234567890)"
            value={obWhatsapp}
            onChange={(e) => setObWhatsapp(e.target.value)}
            required
            className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#CFE0D9] text-sm focus:outline-none focus:border-[#1D243B]"
          />
          <textarea
            rows={2}
            placeholder="Alamat lengkap toko"
            value={obAddress}
            onChange={(e) => setObAddress(e.target.value)}
            required
            className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#CFE0D9] text-sm resize-none focus:outline-none focus:border-[#1D243B]"
          />
          <button
            type="submit"
            disabled={obSubmitting}
            className="w-full py-3 rounded-full bg-[#187A69] text-white text-sm font-bold doobi-btn disabled:opacity-60"
          >
            {obSubmitting ? "Membuat Toko..." : "Aktifkan Link-in-Bio Toko →"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#EAF4F0] flex flex-col items-center justify-start sm:py-6 px-0 sm:px-4">
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[90%] max-w-[400px] bg-[#FFF3B0] text-[#1D243B] px-4 py-2.5 rounded-2xl doobi-card-sm text-xs font-bold text-center">
          {toast}
        </div>
      )}

      {/* Modal QR Code Toko */}
      {qrOpen && (
        <div className="fixed inset-0 z-50 bg-[#1D243B]/40 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-[360px] bg-[#F8FCFA] rounded-3xl p-5 doobi-card space-y-4 text-center">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#1D243B]">
                QR Code Toko
              </h3>
              <button
                type="button"
                onClick={() => setQrOpen(false)}
                className="w-8 h-8 rounded-full bg-white border border-[#1D243B] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {qrDataUrl && (
              <div className="bg-white p-3 rounded-2xl border-[1.5px] border-[#1D243B] inline-block mx-auto">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrDataUrl}
                  alt={`QR Code ${store.name}`}
                  className="w-52 h-52"
                />
              </div>
            )}
            <p className="text-[11px] font-bold text-[#187A69] break-all">
              {storeShareUrl}
            </p>
            <a
              href={qrDataUrl}
              download={`qr-${store.slug}.png`}
              className="w-full py-2.5 rounded-full bg-[#7CE0CE] text-[#1D243B] text-xs font-bold doobi-btn inline-flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              <span>Unduh QR Code (PNG)</span>
            </a>
          </div>
        </div>
      )}

      {/* Modal QRIS Platform (Deposit Token Poin 50-200 & Pro 99k 500-999) */}
      {saasQrisIntent && (
        <div className="fixed inset-0 z-50 bg-[#1D243B]/40 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-[360px] bg-[#F8FCFA] rounded-3xl p-5 doobi-card space-y-3 text-center">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#1D243B]">
                {saasQrisIntent.intent_type === "subscription"
                  ? "Bayar Langganan Pro"
                  : "Deposit Token Poin"}
              </h3>
              <button
                type="button"
                onClick={() => setSaasQrisIntent(null)}
                className="w-8 h-8 rounded-full bg-white border border-[#1D243B] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {saasQrisIntent.status === "PAID" ? (
              <div className="bg-[#C8F3D8] rounded-2xl p-4 border border-[#1D243B] space-y-1">
                <p className="font-display text-lg font-bold text-[#166534]">
                  Pembayaran Berhasil!
                </p>
                <p className="text-xs text-[#166534]">
                  Saldo token / paket Pro kamu sudah otomatis aktif.
                </p>
              </div>
            ) : (
              <>
                <div className="bg-[#FFF3B0] rounded-2xl p-3 border border-[#1D243B] space-y-0.5">
                  <p className="text-[11px] font-semibold text-[#5A5330]">
                    Transfer Nominal Pas (Kode Unik Rp
                    {saasQrisIntent.unique_code})
                  </p>
                  <p className="font-display text-2xl font-bold text-[#1D243B]">
                    {formatRupiah(saasQrisIntent.total_amount)}
                  </p>
                </div>
                {saasQrisImg && (
                  <div className="bg-white p-3 rounded-2xl border-[1.5px] border-[#1D243B] inline-block mx-auto">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={saasQrisImg}
                      alt="QRIS Platform"
                      className="w-48 h-48 object-contain"
                    />
                  </div>
                )}
                <p className="text-[11px] text-[#5C6970]">
                  Menunggu konfirmasi otomatis dari Payhook Android...
                </p>
              </>
            )}
          </div>
        </div>
      )}

      {/* Modal Tambah Pesanan Manual (Walk-in, Potong 2 Token Poin) */}
      {newOrderOpen && (
        <div className="fixed inset-0 z-50 bg-[#1D243B]/40 backdrop-blur-[2px] flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateWalkInOrder}
            className="w-full max-w-[400px] bg-[#F8FCFA] rounded-3xl p-5 doobi-card space-y-3 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-[#1D243B]">
                  + Tambah Pesanan (Kasir)
                </h3>
                <p className="text-[11px] text-[#5C6970]">
                  Biaya: <strong>2 Token Poin</strong> (Sisa:{" "}
                  {store.token_points} poin)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNewOrderOpen(false)}
                className="w-8 h-8 rounded-full bg-white border border-[#1D243B] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <input
              type="text"
              placeholder="Nama Pelanggan *"
              value={walkName}
              onChange={(e) => setWalkName(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#CFE0D9] text-xs focus:outline-none focus:border-[#1D243B]"
            />
            <input
              type="tel"
              placeholder="No. WhatsApp (cth: 08123456789)"
              value={walkPhone}
              onChange={(e) => setWalkPhone(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#CFE0D9] text-xs focus:outline-none focus:border-[#1D243B]"
            />
            <input
              type="text"
              placeholder="Alamat (opsional jika walk-in)"
              value={walkAddress}
              onChange={(e) => setWalkAddress(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#CFE0D9] text-xs focus:outline-none focus:border-[#1D243B]"
            />

            <div className="grid grid-cols-2 gap-2">
              <select
                value={walkServiceId}
                onChange={(e) => setWalkServiceId(e.target.value)}
                className="px-3 py-2.5 rounded-xl bg-white border border-[#CFE0D9] text-xs font-semibold focus:outline-none focus:border-[#1D243B]"
              >
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({formatRupiah(s.price)})
                  </option>
                ))}
              </select>
              <input
                type="number"
                step="0.5"
                min="0.5"
                placeholder="Berat / Qty"
                value={walkQty}
                onChange={(e) => setWalkQty(e.target.value)}
                required
                className="px-3 py-2.5 rounded-xl bg-white border border-[#CFE0D9] text-xs font-bold focus:outline-none focus:border-[#1D243B]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setWalkPickup("drop_off")}
                className={`py-2 rounded-xl text-xs font-bold border ${
                  walkPickup === "drop_off"
                    ? "bg-[#D9F4EE] border-[#1D243B]"
                    : "bg-white border-[#DFECE7] text-[#5C6970]"
                }`}
              >
                Datang ke Toko
              </button>
              <button
                type="button"
                onClick={() => setWalkPickup("pickup_delivery")}
                className={`py-2 rounded-xl text-xs font-bold border ${
                  walkPickup === "pickup_delivery"
                    ? "bg-[#D9F4EE] border-[#1D243B]"
                    : "bg-white border-[#DFECE7] text-[#5C6970]"
                }`}
              >
                Antar Jemput
              </button>
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-[#1D243B] pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={walkPaid}
                onChange={(e) => setWalkPaid(e.target.checked)}
                className="w-4 h-4 accent-[#187A69]"
              />
              <span>Sudah Lunas (Cash)</span>
            </label>

            <button
              type="submit"
              className="w-full py-2.5 rounded-full bg-[#187A69] text-white text-xs font-bold doobi-btn"
            >
              Simpan Pesanan (-2 Poin)
            </button>
          </form>
        </div>
      )}

      {/* Modal Edit Berat & Harga Aktual */}
      {editingOrder && (
        <div className="fixed inset-0 z-50 bg-[#1D243B]/40 backdrop-blur-[2px] flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEditOrder}
            className="w-full max-w-[360px] bg-[#F8FCFA] rounded-3xl p-5 doobi-card space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#1D243B]">
                Edit Berat & Harga #{editingOrder.order_code}
              </h3>
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                className="w-8 h-8 rounded-full bg-white border border-[#1D243B] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-[#1D243B]">
                Berat / Jumlah Aktual ({editingOrder.unit})
              </label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                value={editQty}
                onChange={(e) => handleEditQtyChange(e.target.value)}
                required
                className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#CFE0D9] text-sm font-bold focus:outline-none focus:border-[#1D243B]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-[#1D243B]">
                Total Harga Final (Rp)
              </label>
              <input
                type="number"
                min="0"
                value={editPrice}
                onChange={(e) => setEditPrice(e.target.value)}
                required
                className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#CFE0D9] text-sm font-bold focus:outline-none focus:border-[#1D243B]"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-full bg-[#FFF3B0] text-[#1D243B] text-xs font-bold doobi-btn"
            >
              Simpan Perubahan
            </button>
          </form>
        </div>
      )}

      <div className="w-full max-w-[460px] h-dvh sm:h-[840px] sm:max-h-[calc(100dvh-3rem)] bg-[#F8FCFA] sm:rounded-[32px] sm:border-[1.5px] sm:border-[#1D243B] sm:shadow-[6px_6px_0px_#1D243B] flex flex-col relative overflow-hidden">
        <header className="px-5 pt-5 pb-3 flex items-center justify-between">
          <Link href="/" title="Beranda eCuci">
            <EcuciLogo size="md" />
          </Link>
          <div className="flex items-center gap-2">
            <span
              className={`px-2.5 py-1 rounded-full border border-[#1D243B] text-[10px] font-bold inline-flex items-center gap-1 ${
                isProActive ? "bg-[#FFF3B0]" : "bg-[#D9F4EE]"
              }`}
            >
              {isProActive && <Crown className="w-3 h-3 text-[#B45309]" />}
              <span>{isProActive ? "Pro 99k" : "Mode Free"}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                setHasNewOrder(false);
                setActiveTab("pesanan");
              }}
              aria-label="Notifikasi"
              className="relative w-9 h-9 rounded-full bg-white border border-[#D4E6DF] flex items-center justify-center"
            >
              <Bell className="w-4 h-4 text-[#1D243B]" />
              {hasNewOrder && (
                <span className="absolute top-1.5 right-2 w-2 h-2 rounded-full bg-[#EF4444]" />
              )}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              title="Keluar"
              className="w-9 h-9 rounded-full bg-white border border-[#D4E6DF] hover:border-[#1D243B] flex items-center justify-center"
            >
              <LogOut className="w-4 h-4 text-[#1D243B]" />
            </button>
          </div>
        </header>

        <main className="flex-1 px-5 pb-6 overflow-y-auto space-y-4">
          {activeTab === "beranda" && (
            <>
              <section className="flex items-center justify-between gap-2 pt-1">
                <div>
                  <p className="text-xs text-[#5C6970] font-medium">
                    Selamat datang,
                  </p>
                  <h1 className="font-display text-xl font-bold text-[#1D243B]">
                    Pemilik Laundry! 👋
                  </h1>
                  <p className="text-xs font-bold text-[#188B77] mt-0.5">
                    {store.name}
                  </p>
                </div>
                <StorefrontIllustration />
              </section>

              {/* Ringkasan Saldo Escrow & Token Poin */}
              <section className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setActiveTab("keuangan")}
                  className="text-left bg-[#D9F4EE] rounded-2xl p-3.5 doobi-card-sm space-y-1"
                >
                  <span className="text-[11px] font-bold text-[#136A5B] flex items-center gap-1">
                    <Wallet className="w-3.5 h-3.5" />
                    <span>Saldo Escrow</span>
                  </span>
                  <p className="font-display text-base font-bold text-[#1D243B]">
                    {formatRupiah(store.escrow_balance)}
                  </p>
                  <p className="text-[10px] font-semibold text-[#136A5B]">
                    {isProActive ? "Withdraw 0% fee →" : "Withdraw 2% fee →"}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("keuangan")}
                  className="text-left bg-[#FFF3B0] rounded-2xl p-3.5 doobi-card-sm space-y-1"
                >
                  <span className="text-[11px] font-bold text-[#5A5330] flex items-center gap-1">
                    <Coins className="w-3.5 h-3.5" />
                    <span>Token Poin</span>
                  </span>
                  <p className="font-display text-base font-bold text-[#1D243B]">
                    {store.token_points} Poin
                  </p>
                  <p className="text-[10px] font-semibold text-[#5A5330]">
                    2 poin / trx manual →
                  </p>
                </button>
              </section>

              {/* Kartu Bagikan Link Toko */}
              <section className="bg-white rounded-2xl p-4 doobi-card space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#1D243B]">
                    Link-in-Bio Toko Kamu
                  </span>
                  <Link
                    href={`/${store.slug}`}
                    target="_blank"
                    className="text-[11px] font-bold text-[#187A69] inline-flex items-center gap-1 hover:underline"
                  >
                    <span>Buka</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                </div>
                <div className="bg-[#F8FCFA] rounded-xl px-3 py-2 border border-[#1D243B] text-xs font-semibold text-[#1D243B] truncate">
                  {storeShareUrl}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="py-2 px-3 rounded-full bg-white text-[#1D243B] text-xs font-bold doobi-btn inline-flex items-center justify-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Salin Link</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenQr}
                    className="py-2 px-3 rounded-full bg-[#7CE0CE] text-[#1D243B] text-xs font-bold doobi-btn inline-flex items-center justify-center gap-1.5"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>QR Code</span>
                  </button>
                </div>
              </section>

              {/* 4 Metric Cards */}
              <section className="grid grid-cols-2 gap-3">
                <div className="bg-white rounded-2xl p-3.5 clean-card space-y-1.5">
                  <div className="w-8 h-8 rounded-lg bg-[#D9F4EE] border border-[#1D243B] flex items-center justify-center">
                    <TrendingUp className="w-4 h-4 text-[#187A69]" />
                  </div>
                  <p className="text-[11px] text-[#5C6970]">Total Omzet</p>
                  <p className="font-display text-base font-bold text-[#1D243B]">
                    {formatRupiah(metrics.omzet)}
                  </p>
                  <p className="text-[11px] font-bold text-[#188B77]">
                    {orders.length} pesanan
                  </p>
                </div>

                <div className="bg-white rounded-2xl p-3.5 clean-card space-y-1.5">
                  <div className="w-8 h-8 rounded-lg bg-[#D9F4EE] border border-[#1D243B] flex items-center justify-center">
                    <Wallet className="w-4 h-4 text-[#187A69]" />
                  </div>
                  <p className="text-[11px] text-[#5C6970]">Pembayaran Lunas</p>
                  <p className="font-display text-base font-bold text-[#1D243B]">
                    {formatRupiah(metrics.paid)}
                  </p>
                </div>

                <div className="bg-white rounded-2xl p-3.5 clean-card space-y-1.5">
                  <div className="w-8 h-8 rounded-lg bg-[#FFF3B0] border border-[#1D243B] flex items-center justify-center">
                    <Clock className="w-4 h-4 text-[#B45309]" />
                  </div>
                  <p className="text-[11px] text-[#5C6970]">Piutang</p>
                  <p className="font-display text-base font-bold text-[#1D243B]">
                    {formatRupiah(metrics.piutang)}
                  </p>
                  <p className="text-[11px] font-bold text-[#B45309]">
                    {metrics.unpaidCount} transaksi
                  </p>
                </div>

                <div className="bg-white rounded-2xl p-3.5 clean-card space-y-1.5">
                  <div className="w-8 h-8 rounded-lg bg-[#E9E4FF] border border-[#1D243B] flex items-center justify-center">
                    <Package className="w-4 h-4 text-[#3D2C8D]" />
                  </div>
                  <p className="text-[11px] text-[#5C6970]">Pengeluaran</p>
                  <p className="font-display text-base font-bold text-[#1D243B]">
                    {formatRupiah(metrics.pengeluaran)}
                  </p>
                </div>
              </section>

              {/* Pesanan Terbaru */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-bold text-[#1D243B]">
                    Pesanan Terbaru
                  </h2>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setNewOrderOpen(true)}
                      className="px-2.5 py-1 rounded-full bg-[#187A69] text-white text-[11px] font-bold doobi-btn inline-flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Kasir</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab("pesanan")}
                      className="text-xs font-bold text-[#188B77] inline-flex items-center gap-1"
                    >
                      <span>Semua</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {orders.length === 0 ? (
                  <div className="bg-white rounded-2xl p-4 clean-card text-center text-xs text-[#5C6970]">
                    Belum ada pesanan masuk. Bagikan Link-in-Bio toko kamu!
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {orders.slice(0, 4).map((ord) => {
                      const meta = ORDER_STATUS_META[ord.status];
                      return (
                        <div
                          key={ord.id}
                          className="bg-white rounded-2xl p-3.5 clean-card flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-[#D9F4EE] border border-[#1D243B] flex items-center justify-center shrink-0">
                              <Shirt className="w-4 h-4 text-[#187A69]" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#1D243B] truncate">
                                #{ord.order_code} • {ord.customer_name}
                              </p>
                              <p className="text-[11px] text-[#5C6970] truncate">
                                {ord.service_name} •{" "}
                                {ord.pickup_type === "pickup_delivery"
                                  ? "Antar Jemput"
                                  : "Antar Sendiri"}{" "}
                                •{" "}
                                {ord.is_weight_confirmed
                                  ? `${ord.quantity} ${ord.unit}`
                                  : "Perlu Ditimbang"}
                              </p>
                            </div>
                          </div>

                          <select
                            aria-label={`Ubah status ${ord.order_code}`}
                            value={ord.status}
                            onChange={(e) =>
                              handleStatusChange(
                                ord.id,
                                e.target.value as OrderStatus
                              )
                            }
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold border border-[#1D243B] focus:outline-none cursor-pointer ${meta.bg} ${meta.text}`}
                          >
                            {Object.entries(ORDER_STATUS_META).map(([k, v]) => (
                              <option key={k} value={k}>
                                {v.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          )}

          {activeTab === "pesanan" && (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h1 className="font-display text-xl font-bold text-[#1D243B]">
                  Kelola Pesanan ({filteredOrders.length})
                </h1>
                <button
                  type="button"
                  onClick={() => setNewOrderOpen(true)}
                  className="px-3 py-1.5 rounded-full bg-[#187A69] text-white text-xs font-bold doobi-btn inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Kasir</span>
                </button>
              </div>

              <div className="space-y-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#6B7A75] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Cari kode #EC..., nama, atau no HP..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-[#CFE0D9] text-xs focus:outline-none focus:border-[#1D243B]"
                  />
                </div>
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {(
                    [
                      { id: "all", label: "Semua" },
                      { id: "active", label: "Diproses" },
                      { id: "ready", label: "Siap/Diantar" },
                      { id: "unpaid", label: "Belum Lunas" },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setOrderFilter(f.id)}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold border shrink-0 ${
                        orderFilter === f.id
                          ? "bg-[#FFF3B0] border-[#1D243B] text-[#1D243B]"
                          : "bg-white border-[#DFECE7] text-[#5C6970]"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredOrders.length === 0 ? (
                <div className="bg-white rounded-2xl p-6 clean-card text-center text-xs text-[#5C6970]">
                  Tidak ada pesanan yang cocok.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredOrders.map((ord) => {
                    const meta = ORDER_STATUS_META[ord.status];
                    const waHref = buildWaLink(ord);
                    return (
                      <div
                        key={ord.id}
                        className="bg-white rounded-2xl p-4 doobi-card-sm space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="text-sm font-bold text-[#1D243B]">
                                #{ord.order_code} — {ord.customer_name}
                              </p>
                              <span className="px-2 py-0.5 rounded-full bg-[#EAF4F0] border border-[#1D243B] text-[10px] font-bold">
                                {ord.pickup_type === "pickup_delivery"
                                  ? "Antar Jemput"
                                  : "Antar Sendiri"}
                              </span>
                              {!ord.is_weight_confirmed && (
                                <span className="px-2 py-0.5 rounded-full bg-[#FFF3B0] border border-[#1D243B] text-[10px] font-bold text-[#B45309]">
                                  Perlu Ditimbang
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#5C6970]">
                              {ord.service_name} •{" "}
                              {ord.is_weight_confirmed ? (
                                <>
                                  {ord.quantity} {ord.unit} •{" "}
                                  <strong>{formatRupiah(ord.total_price)}</strong>
                                </>
                              ) : (
                                <span className="font-semibold text-[#B45309]">
                                  Belum ditimbang
                                </span>
                              )}
                            </p>
                            {ord.customer_phone !== "-" && (
                              <p className="text-[11px] text-[#5C6970] truncate">
                                HP: {ord.customer_phone} •{" "}
                                {ord.customer_address}
                              </p>
                            )}
                            {ord.notes && (
                              <p className="text-[11px] text-[#187A69] font-medium">
                                {ord.notes}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => openEditOrder(ord)}
                            title="Input / edit berat & harga"
                            className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold shrink-0 inline-flex items-center gap-1 ${
                              !ord.is_weight_confirmed
                                ? "bg-[#FFF3B0] border-[#1D243B] text-[#1D243B]"
                                : "bg-[#F8FCFA] border-[#DFECE7] hover:border-[#1D243B] text-[#1D243B]"
                            }`}
                          >
                            <Pencil className="w-3 h-3" />
                            <span>
                              {!ord.is_weight_confirmed ? "Timbang" : "Edit"}
                            </span>
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                handleTogglePayment(ord.id, ord.payment_status)
                              }
                              className={`px-2.5 py-1 rounded-full text-[11px] font-bold border border-[#1D243B] ${
                                ord.payment_status === "paid"
                                  ? "bg-[#C8F3D8] text-[#166534]"
                                  : "bg-[#FFF3B0] text-[#B45309]"
                              }`}
                            >
                              {ord.payment_status === "paid"
                                ? "Lunas"
                                : "Belum Lunas"}
                            </button>

                            {waHref && (
                              <a
                                href={waHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2.5 py-1 rounded-full text-[11px] font-bold border border-[#1D243B] bg-[#D9F4EE] text-[#136A5B] inline-flex items-center gap-1"
                              >
                                <MessageCircle className="w-3 h-3" />
                                <span>Kirim WA</span>
                              </a>
                            )}
                          </div>

                          <select
                            value={ord.status}
                            onChange={(e) =>
                              handleStatusChange(
                                ord.id,
                                e.target.value as OrderStatus
                              )
                            }
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold border border-[#1D243B] ${meta.bg} ${meta.text}`}
                          >
                            {Object.entries(ORDER_STATUS_META).map(([k, v]) => (
                              <option key={k} value={k}>
                                {v.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {activeTab === "pelanggan" && (
            <section className="space-y-3">
              <h1 className="font-display text-xl font-bold text-[#1D243B]">
                Data Pelanggan ({customers.length})
              </h1>
              {customers.length === 0 ? (
                <div className="bg-white rounded-2xl p-5 clean-card text-xs text-[#5C6970]">
                  Belum ada data pelanggan. Data otomatis tersimpan saat
                  pelanggan memesan via Link-in-Bio atau kasir.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {customers.map((c) => (
                    <div
                      key={c.phone}
                      className="bg-white rounded-2xl p-4 clean-card"
                    >
                      <p className="text-sm font-bold text-[#1D243B]">
                        {c.name}
                      </p>
                      <p className="text-xs text-[#188B77] font-semibold">
                        {c.phone}
                      </p>
                      <p className="text-xs text-[#5C6970] mt-1">{c.address}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {activeTab === "keuangan" && (
            <section className="space-y-4">
              <h1 className="font-display text-xl font-bold text-[#1D243B]">
                Escrow, Token Poin & Langganan
              </h1>

              {/* Paket SaaS Card */}
              <div className="bg-[#FFF3B0] rounded-2xl p-4 doobi-card space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-bold text-[#5A5330]">
                      Paket Aktif Saat Ini
                    </p>
                    <p className="font-display text-lg font-bold text-[#1D243B]">
                      {isProActive ? "Mode Langganan Pro" : "Mode Free"}
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-white border border-[#1D243B] text-[11px] font-bold">
                    {isProActive ? "Fee Withdraw 0%" : "Fee Withdraw 2%"}
                  </span>
                </div>
                {!isProActive && (
                  <button
                    type="button"
                    onClick={() => startSaasQris("subscription")}
                    className="w-full py-2.5 rounded-full bg-[#187A69] text-white text-xs font-bold doobi-btn"
                  >
                    Upgrade Pro Rp99.000/bln (0% Fee + 1.000 Poin) →
                  </button>
                )}
              </div>

              {/* Token Poin & Deposit (Min 1k = 10 Poin, Kode Unik 50-200) */}
              <div className="bg-white rounded-2xl p-4 doobi-card-sm space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#1D243B]">
                    Saldo Token Poin (Kasir Manual)
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#D9F4EE] border border-[#1D243B] text-xs font-bold">
                    {store.token_points} Poin
                  </span>
                </div>
                <p className="text-[11px] text-[#5C6970]">
                  Min. deposit Rp1.000 = 10 Poin. 1 transaksi kasir manual = 2
                  Poin.
                </p>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min="1000"
                    step="1000"
                    value={depositAmount}
                    onChange={(e) => setDepositAmount(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] text-xs font-bold focus:outline-none focus:border-[#1D243B]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      startSaasQris("token_deposit", Number(depositAmount))
                    }
                    className="px-4 py-2 rounded-xl bg-[#7CE0CE] text-[#1D243B] text-xs font-bold doobi-btn"
                  >
                    Deposit QRIS
                  </button>
                </div>
              </div>

              {/* Saldo Escrow & Penarikan (Withdraw) */}
              <form
                onSubmit={handleWithdraw}
                className="bg-white rounded-2xl p-4 doobi-card-sm space-y-2.5 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#1D243B]">
                    Tarik Saldo Escrow
                  </span>
                  <span className="font-display text-sm font-bold text-[#187A69]">
                    {formatRupiah(store.escrow_balance)}
                  </span>
                </div>
                <input
                  type="number"
                  min="10000"
                  placeholder="Nominal tarik (min. Rp10.000)"
                  value={wdAmount}
                  onChange={(e) => setWdAmount(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] focus:outline-none focus:border-[#1D243B]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Bank / e-Wallet"
                    value={wdBank}
                    onChange={(e) => setWdBank(e.target.value)}
                    required
                    className="px-3 py-2 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] focus:outline-none focus:border-[#1D243B]"
                  />
                  <input
                    type="text"
                    placeholder="No. Rekening / HP"
                    value={wdAccNum}
                    onChange={(e) => setWdAccNum(e.target.value)}
                    required
                    className="px-3 py-2 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] focus:outline-none focus:border-[#1D243B]"
                  />
                </div>
                <input
                  type="text"
                  placeholder="Atas Nama Rekening"
                  value={wdAccName}
                  onChange={(e) => setWdAccName(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] focus:outline-none focus:border-[#1D243B]"
                />
                <button
                  type="submit"
                  disabled={wdSubmitting || store.escrow_balance < 10000}
                  className="w-full py-2.5 rounded-full bg-[#187A69] text-white font-bold doobi-btn disabled:opacity-50"
                >
                  {wdSubmitting
                    ? "Memproses..."
                    : isProActive
                    ? "Ajukan Tarik Saldo (Fee 0%)"
                    : "Ajukan Tarik Saldo (Potongan 2%)"}
                </button>
              </form>

              {/* Riwayat Penarikan */}
              {withdrawals.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-[#1D243B]">
                    Riwayat Penarikan
                  </p>
                  {withdrawals.map((w) => (
                    <div
                      key={w.id}
                      className="bg-white rounded-xl px-3.5 py-2.5 clean-card flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-bold text-[#1D243B]">
                          {w.bank_name} • {w.account_number}
                        </p>
                        <p className="text-[10px] text-[#5C6970]">
                          Fee {w.fee_percent}% ({formatRupiah(w.fee_amount)})
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-[#187A69]">
                          {formatRupiah(w.net_amount)}
                        </p>
                        <span className="text-[10px] uppercase font-bold text-[#B45309]">
                          {w.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Catat Pengeluaran */}
              <form
                onSubmit={handleAddExpense}
                className="bg-white rounded-2xl p-4 clean-card space-y-2.5"
              >
                <p className="text-xs font-bold text-[#1D243B]">
                  Catat Pengeluaran Operasional
                </p>
                <input
                  type="text"
                  placeholder="Keperluan (cth: Beli Pewangi)"
                  value={expTitle}
                  onChange={(e) => setExpTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] text-xs focus:outline-none focus:border-[#1D243B]"
                />
                <div className="flex gap-2">
                  <input
                    type="number"
                    placeholder="Nominal (Rp)"
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] text-xs focus:outline-none focus:border-[#1D243B]"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-[#1D243B] text-white text-xs font-bold"
                  >
                    Tambah
                  </button>
                </div>
              </form>
            </section>
          )}

          {activeTab === "pengaturan" && (
            <section className="space-y-3">
              <h1 className="font-display text-xl font-bold text-[#1D243B]">
                Pengaturan Toko & Layanan
              </h1>

              <form
                onSubmit={handleSaveStoreConfig}
                className="bg-white rounded-2xl p-4 doobi-card-sm space-y-2.5 text-xs"
              >
                <p className="font-bold text-[#1D243B]">
                  Identitas & Link-in-Bio Toko
                </p>
                <div className="space-y-1">
                  <label className="text-[11px] text-[#5C6970]">
                    Nama Laundry
                  </label>
                  <input
                    type="text"
                    value={store.name}
                    onChange={(e) =>
                      setStore({ ...store, name: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] font-semibold focus:outline-none focus:border-[#1D243B]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-[#5C6970]">
                    Slug Link Unik ({origin}/...)
                  </label>
                  <input
                    type="text"
                    value={store.slug}
                    onChange={(e) =>
                      setStore({ ...store, slug: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] font-semibold focus:outline-none focus:border-[#1D243B]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-[#5C6970]">
                    Link Google Maps Toko (untuk Antar Sendiri)
                  </label>
                  <input
                    type="url"
                    placeholder="https://maps.google.com/..."
                    value={store.maps_url ?? ""}
                    onChange={(e) =>
                      setStore({ ...store, maps_url: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] font-semibold focus:outline-none focus:border-[#1D243B]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[11px] text-[#5C6970]">
                      Ongkos Antar-Jemput (Rp)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={store.delivery_fee ?? 0}
                      onChange={(e) =>
                        setStore({
                          ...store,
                          delivery_fee: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] font-bold focus:outline-none focus:border-[#1D243B]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-[#5C6970]">
                      Gratis Ongkir Min. (Rp)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={store.free_delivery_min ?? 0}
                      onChange={(e) =>
                        setStore({
                          ...store,
                          free_delivery_min: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] font-bold focus:outline-none focus:border-[#1D243B]"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-[#5C6970]">
                    Telegram Chat ID (Notif Order Masuk)
                  </label>
                  <input
                    type="text"
                    placeholder="Kirim /start ke bot eCuci untuk dapat ID"
                    value={store.telegram_chat_id ?? ""}
                    onChange={(e) =>
                      setStore({
                        ...store,
                        telegram_chat_id: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] font-semibold focus:outline-none focus:border-[#1D243B]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-[#5C6970]">
                    Akun Google Owner
                  </label>
                  <p className="font-semibold text-[#187A69]">
                    {ownerEmail ?? store.owner_email}
                  </p>
                </div>
                <button
                  type="submit"
                  className="w-full py-2 rounded-full bg-[#FFF3B0] text-[#1D243B] font-bold doobi-btn"
                >
                  Simpan Identitas Toko
                </button>
              </form>

              <div className="bg-white rounded-2xl p-4 doobi-card-sm space-y-3">
                <p className="text-xs font-bold text-[#1D243B]">
                  Kelola Layanan ({services.length})
                </p>

                <form
                  onSubmit={handleAddService}
                  className="bg-[#F8FCFA] p-3 rounded-xl border border-[#DFECE7] space-y-2"
                >
                  <p className="text-[11px] font-bold text-[#187A69]">
                    + Tambah Layanan Baru
                  </p>
                  <input
                    type="text"
                    placeholder="Nama layanan (cth: Cuci Bedcover)"
                    value={newSvcName}
                    onChange={(e) => setNewSvcName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-white border border-[#CFE0D9] text-xs focus:outline-none focus:border-[#1D243B]"
                  />
                  <div className="grid grid-cols-3 gap-1.5">
                    <input
                      type="number"
                      placeholder="Harga (Rp)"
                      value={newSvcPrice}
                      onChange={(e) => setNewSvcPrice(e.target.value)}
                      className="px-2.5 py-2 rounded-lg bg-white border border-[#CFE0D9] text-xs focus:outline-none focus:border-[#1D243B]"
                    />
                    <select
                      value={newSvcUnit}
                      onChange={(e) =>
                        setNewSvcUnit(
                          e.target.value as "kg" | "item" | "paket"
                        )
                      }
                      className="px-2 py-2 rounded-lg bg-white border border-[#CFE0D9] text-xs font-semibold"
                    >
                      <option value="kg">per kg</option>
                      <option value="item">per item</option>
                      <option value="paket">per paket</option>
                    </select>
                    <select
                      value={newSvcIcon}
                      onChange={(e) =>
                        setNewSvcIcon(
                          e.target.value as
                            | "shirt"
                            | "washer"
                            | "bolt"
                            | "scooter"
                        )
                      }
                      className="px-2 py-2 rounded-lg bg-white border border-[#CFE0D9] text-xs font-semibold"
                    >
                      <option value="shirt">Ikon Baju</option>
                      <option value="washer">Ikon Mesin</option>
                      <option value="bolt">Ikon Kilat</option>
                      <option value="scooter">Ikon Kurir</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2 rounded-full bg-[#187A69] text-white text-xs font-bold doobi-btn"
                  >
                    + Tambah Layanan
                  </button>
                </form>

                <div className="space-y-2">
                  {services.map((svc) => {
                    const active = svc.is_active !== false;
                    return (
                      <div
                        key={svc.id}
                        className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                          active
                            ? "bg-white border-[#DFECE7]"
                            : "bg-[#F3F4F6] border-[#E5E7EB] opacity-70"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-[#1D243B] truncate">
                            {svc.name} ({svc.unit})
                          </p>
                          <button
                            type="button"
                            onClick={() => handleToggleService(svc)}
                            className={`text-[10px] font-bold ${
                              active ? "text-[#188B77]" : "text-[#6B7280]"
                            }`}
                          >
                            {active
                              ? "● Aktif (klik nonaktifkan)"
                              : "○ Nonaktif (klik aktifkan)"}
                          </button>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <input
                            type="number"
                            value={svc.price}
                            onChange={(e) =>
                              handlePriceChange(
                                svc,
                                Number(e.target.value) || 0
                              )
                            }
                            className="w-24 px-2 py-1.5 rounded-lg bg-[#F8FCFA] border border-[#CFE0D9] text-right font-bold focus:outline-none focus:border-[#1D243B]"
                          />
                          <button
                            type="button"
                            onClick={() => handleDeleteService(svc.id)}
                            title="Hapus layanan"
                            className="p-1.5 rounded-lg bg-[#FEE2E2] text-[#991B1B] border border-[#FECACA]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <Link
                href={`/${store.slug}`}
                className="inline-flex items-center justify-center w-full py-2.5 rounded-full bg-[#D9F4EE] text-[#1D243B] text-xs font-bold doobi-btn"
              >
                Lihat Halaman Pelanggan (Link-in-Bio) →
              </Link>
            </section>
          )}
        </main>

        <nav className="shrink-0 w-full bg-white/95 backdrop-blur border-t border-[#DFECE7] px-2 py-2 grid grid-cols-5 gap-1 z-20">
          {(
            [
              { id: "beranda", label: "Beranda", icon: Home },
              { id: "pesanan", label: "Pesanan", icon: Package },
              { id: "pelanggan", label: "Pelanggan", icon: Users },
              { id: "keuangan", label: "Keuangan", icon: Wallet },
              { id: "pengaturan", label: "Pengaturan", icon: Settings },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center justify-center py-1.5 rounded-xl transition-colors ${
                  active
                    ? "text-[#187A69] font-bold bg-[#E9F8F4]"
                    : "text-[#6B7A75] hover:text-[#1D243B]"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[10px] mt-0.5">{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
