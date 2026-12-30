"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  BarChart3,
  Bell,
  Building2,
  Camera,
  ChevronRight,
  Clock,
  Coins,
  Copy,
  Crown,
  Download,
  ExternalLink,
  History,
  Home,
  Landmark,
  LogOut,
  MapPin,
  MessageCircle,
  Minus,
  Package,
  Pencil,
  Plus,
  PlusCircle,
  Printer,
  QrCode,
  Receipt,
  Scale,
  Search,
  Settings,
  Shirt,
  Smartphone,
  Store,
  Tag,
  Trash2,
  TrendingUp,
  Truck,
  Users,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import OwnerOperationsPanel, { OperationsModalKind } from "./OwnerOperationsPanel";
import {
  EcuciLogo,
  ServiceFlatIcon,
  StorefrontIllustration,
} from "./EcuciIllustrations";
import { IdrInput } from "./IdrInput";
import { PoweredByKreaWords } from "./PoweredByKreaWords";
import { getStoreNtfyTopic } from "@/lib/ntfy";
import {
  CustomerProfile,
  ExpenseRecord,
  LaundryOrder,
  ORDER_STATUS_META,
  OrderStatus,
  PaymentIntent,
  PickupType,
  PlatformAnnouncement,
  SAAS_CONFIG,
  ServiceItem,
  StoreData,
  WithdrawalRecord,
  formatRupiah,
} from "@/lib/types";
import { createClient } from "@/lib/supabase/client";

type AdminTab =
  | "beranda"
  | "buat_pesanan"
  | "layanan"
  | "pesanan"
  | "pelanggan"
  | "keuangan"
  | "pengeluaran"
  | "deposit_member"
  | "shifts"
  | "courier"
  | "promos"
  | "staff"
  | "pengaturan";
type OrderFilter = "all" | "active" | "unweighed" | "ready" | "unpaid" | "cancelled";

const DAILY_MOTIVATIONS = [
  "Cucian rapi, pelanggan senang, rezeki lancar.",
  "Pelayanan ramah hari ini adalah langganan setia esok hari.",
  "Sedikit demi sedikit, omzet tumbuh jadi bukit.",
  "Setiap kilo cucian adalah amanah yang bernilai berkah.",
  "Kualitas bersih & wangi bikin pelanggan balik lagi.",
  "Semangat melayani, rezeki tak pernah salah alamat.",
  "Konsisten hari ini, panen hasil luar biasa nanti.",
  "Pelanggan puas adalah promosi terbaik untuk usaha kita.",
  "Kerja tulus, hasil mulus, usaha terus melaju.",
  "Satu senyuman kasir membuka pintu orderan berikutnya.",
  "Rapi lipatannya, rapi juga catatan keuangannya.",
  "Hari baru, peluang baru, semangat jemput rezeki.",
  "Ketelitian kecil hari ini membangun nama besar besok.",
  "Bisnis kuat lahir dari pelayanan yang tak pernah setengah hati.",
  "Terus bergerak, setiap transaksi mendekatkan pada target.",
  "Wangi yang tahan lama bikin pelanggan selalu ingat toko kita.",
  "Jangan tunggu ramai untuk rapi, rapi dulu baru ramai.",
  "Usaha tidak pernah mengkhianati ketekunan pemiliknya.",
  "Fokus pada kepuasan pelanggan, profit akan mengikuti.",
  "Satu pelanggan puas bisa membawa sepuluh pelanggan baru.",
  "Tetap semangat, setiap proses sedang membentuk kesuksesanmu.",
  "Mulai dengan niat baik, akhiri hari dengan syukur.",
  "Kecepatan & kebersihan adalah kunci menang di hati pelanggan.",
  "Catat rapi setiap rupiah, usaha kecil pun terasa profesional.",
  "Pelayanan tepat waktu bikin kepercayaan tumbuh kuat.",
  "Hari ini lebih baik dari kemarin, besok lebih maju lagi.",
  "Jaga kualitas, rezeki akan menjaga usahamu.",
  "Langkah kecil yang konsisten selalu mengalahkan rencana besar yang tertunda.",
  "Semangat terus, laundry kamu makin dikenal banyak orang!",
  "Lelahmu hari ini adalah cerita suksesmu di masa depan.",
  "Syukuri orderan hari ini, siapkan diri untuk orderan lebih besar.",
] as const;

const INDONESIAN_BANKS = [
  "BCA",
  "BRI",
  "BNI",
  "Mandiri",
  "BSI (Bank Syariah Indonesia)",
  "CIMB Niaga",
  "Bank Danamon",
  "Permata Bank",
  "BTN",
  "OCBC NISP",
  "Bank Jago",
  "SeaBank",
  "Bank Neo Commerce (BNC)",
  "Allo Bank",
  "Blu by BCA Digital",
  "Bank Mega",
  "Panin Bank",
  "Maybank Indonesia",
  "BTPN / Jenius",
  "DANA",
  "OVO",
  "GoPay",
  "ShopeePay",
  "LinkAja",
  "Lainnya",
] as const;

const sanitizeDecimalInput = (raw: string): string => {
  const cleaned = raw.replace(/[^0-9.,]/g, "");
  const match = cleaned.match(/^(\d*)([.,](\d{0,2})?)?/);
  if (!match) return "";
  return `${match[1] ?? ""}${match[2] ?? ""}`;
};

const parseDecimalQty = (val: string, fallback = 0): number => {
  const num = Number(val.replace(",", "."));
  return Number.isFinite(num) && num > 0
    ? Math.round(num * 100) / 100
    : fallback;
};

export default function OwnerDashboard({
  ownerEmail,
  ownerName,
}: {
  ownerEmail?: string | null;
  ownerName?: string | null;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<AdminTab>("beranda");
  const [store, setStore] = useState<StoreData | null>(null);
  const [stores, setStores] = useState<StoreData[]>([]);
  const [opsModal, setOpsModal] = useState<OperationsModalKind>(null);
  const [historyCustomer, setHistoryCustomer] = useState<CustomerProfile | null>(null);
  const [newScheduleSlot, setNewScheduleSlot] = useState("");
  const [announcements, setAnnouncements] = useState<PlatformAnnouncement[]>([]);
  const [announcementIdx, setAnnouncementIdx] = useState(0);
  const [announcementModalOpen, setAnnouncementModalOpen] = useState(false);
  const [minWithdrawAmount, setMinWithdrawAmount] = useState(10000);
  const [freeWithdrawFeePercent, setFreeWithdrawFeePercent] = useState<number>(
    SAAS_CONFIG.FREE_WITHDRAW_FEE_PERCENT
  );
  const [walkPromoCode, setWalkPromoCode] = useState("");
  const [walkAppliedPromo, setWalkAppliedPromo] = useState<{
    code: string;
    discount_amount: number;
  } | null>(null);
  const [walkPromoError, setWalkPromoError] = useState<string | null>(null);
  const [checkingWalkPromo, setCheckingWalkPromo] = useState(false);
  const [orders, setOrders] = useState<LaundryOrder[]>([]);
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRecord[]>([]);
  const [settlementBalance, setSettlementBalance] = useState(0);
  const [settlementIntents, setSettlementIntents] = useState<
    {
      id: string;
      order_id: string | null;
      base_amount: number;
      paid_at: string;
      release_at: string;
    }[]
  >([]);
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

  // Popup Modal Notifikasi HP Android (ntfy)
  const [ntfyModalOpen, setNtfyModalOpen] = useState(false);
  const [ntfyTesting, setNtfyTesting] = useState(false);

  // Modal Pembayaran QRIS Platform (Token Deposit 50-200 & Pro Subscription 500-999)
  const [saasQrisIntent, setSaasQrisIntent] = useState<PaymentIntent | null>(
    null
  );
  const [saasQrisImg, setSaasQrisImg] = useState("");
  const [depositAmount, setDepositAmount] = useState("5000");
  const [payingWithBalance, setPayingWithBalance] = useState(false);
  const [balanceConfirmModal, setBalanceConfirmModal] = useState<{
    intentType: "token_deposit" | "subscription";
    amount: number;
  } | null>(null);

  // Withdraw Form
  const [wdAmount, setWdAmount] = useState("");
  const [wdBank, setWdBank] = useState("");
  const [wdAccNum, setWdAccNum] = useState("");
  const [wdAccName, setWdAccName] = useState("");
  const [wdSubmitting, setWdSubmitting] = useState(false);

  // Order Search & Filter
  const [searchQuery, setSearchQuery] = useState("");
  const [orderFilter, setOrderFilter] = useState<OrderFilter>("all");
  const [orderTimeFilter, setOrderTimeFilter] = useState<
    "all" | "today" | "7d"
  >("all");
  const [orderSort, setOrderSort] = useState<
    "newest" | "oldest" | "unpaid_first"
  >("newest");

  // Deposit Member Modal
  const [depositModalCustomer, setDepositModalCustomer] =
    useState<CustomerProfile | null>(null);
  const [depositMemberAmount, setDepositMemberAmount] = useState("50000");
  const [savingMemberDeposit, setSavingMemberDeposit] = useState(false);

  // Tarif Upah Karyawan Mingguan (disimpan di localStorage)
  const [wageRateKg, setWageRateKg] = useState("1500");
  const [wageRateUnit, setWageRateUnit] = useState("2000");

  // Halaman Tambah Pesanan Manual (3 Langkah: 1. Pelanggan, 2. Feed Layanan, 3. Atur Detail)
  const [walkStep, setWalkStep] = useState<1 | 2 | 3>(1);
  const [custSearch, setCustSearch] = useState("");
  const [serviceSearch, setServiceSearch] = useState("");
  const [walkName, setWalkName] = useState("");
  const [walkPhone, setWalkPhone] = useState("");
  const [walkAddress, setWalkAddress] = useState("");
  const [walkServiceId, setWalkServiceId] = useState("");
  const [walkQty, setWalkQty] = useState("3");
  const [walkItems, setWalkItems] = useState<
    {
      service_id: string;
      name: string;
      price: number;
      unit: "kg" | "item" | "paket";
      qty: string;
    }[]
  >([]);
  const [walkPickup, setWalkPickup] = useState<PickupType>("drop_off");
  const [walkPayOption, setWalkPayOption] = useState<"paid" | "dp" | "unpaid">(
    "unpaid"
  );
  const [walkDpAmount, setWalkDpAmount] = useState("10000");
  const [walkPayMethod, setWalkPayMethod] = useState<
    "cash" | "qris_escrow" | "deposit"
  >("cash");
  const [walkSubmitting, setWalkSubmitting] = useState(false);

  // Edit Berat / Harga Order
  const [editingOrder, setEditingOrder] = useState<LaundryOrder | null>(null);
  const [editQty, setEditQty] = useState("");
  const [editPrice, setEditPrice] = useState("");

  // Pengeluaran
  const [expTitle, setExpTitle] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [editingExpId, setEditingExpId] = useState<string | null>(null);

  // Halaman Layanan (Grid & Modal Tambah/Edit)
  const [svcManageSearch, setSvcManageSearch] = useState("");
  const [svcModalOpen, setSvcModalOpen] = useState(false);

  // Halaman Pengaturan (Feed Menu -> Sub-halaman)
  const [settingsSection, setSettingsSection] = useState<
    "menu" | "toko" | "link_bio" | "ongkir" | "rekening" | "laporan" | "paket"
  >("menu");
  const [financeSection, setFinanceSection] = useState<
    "menu" | "withdraw" | "topup" | "settlement"
  >("menu");
  const [reportPeriod, setReportPeriod] = useState<
    "today" | "7d" | "month" | "all" | "custom"
  >("month");
  const [reportStartDate, setReportStartDate] = useState("");
  const [reportEndDate, setReportEndDate] = useState("");
  const [activeChartDay, setActiveChartDay] = useState<number | null>(null);
  const [editingSvcId, setEditingSvcId] = useState<string | null>(null);
  const [svcName, setSvcName] = useState("");
  const [svcDurationNum, setSvcDurationNum] = useState("2");
  const [svcDurationUnit, setSvcDurationUnit] = useState<"Hari" | "Jam">(
    "Hari"
  );
  const [svcPrice, setSvcPrice] = useState("");
  const [svcUnit, setSvcUnit] = useState<"kg" | "item" | "paket">("kg");
  const [svcIcon, setSvcIcon] = useState<
    "shirt" | "washer" | "bolt" | "scooter"
  >("shirt");
  const [svcActive, setSvcActive] = useState(true);
  const [svcSaving, setSvcSaving] = useState(false);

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
      setStores(data.stores ?? (data.store ? [data.store] : []));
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
      setSettlementBalance(Number(data.settlement_balance ?? 0));
      setSettlementIntents(data.settlement_intents ?? []);

      if (data.store) {
        setWdBank(data.store.payout_bank ?? "");
        setWdAccNum(data.store.payout_account_number ?? "");
        setWdAccName(data.store.payout_account_name ?? "");
      }
      fetch("/api/platform-settings")
        .then((r) => (r.ok ? r.json() : null))
        .then((ps) => {
          if (ps?.settings) {
            if (typeof ps.settings.min_withdraw_amount === "number") {
              setMinWithdrawAmount(Math.max(1000, ps.settings.min_withdraw_amount));
            }
            if (typeof ps.settings.free_withdraw_fee_percent === "number") {
              setFreeWithdrawFeePercent(Math.max(0, ps.settings.free_withdraw_fee_percent));
            }
          }
          const list: PlatformAnnouncement[] = (
            ps?.settings?.announcements ?? []
          ).filter((a: PlatformAnnouncement) => a.is_active);
          if (list.length > 0) {
            setAnnouncements(list);
            setAnnouncementIdx(0);
            setAnnouncementModalOpen(true);
          }
        })
        .catch(() => {});
    } catch {
      showToast("Gagal memuat data. sedang memuat ulang...");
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
          showToast("Pembayaran berhasil!");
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
    const validOrders = orders.filter((o) => o.status !== "cancelled");
    const omzet = validOrders.reduce((acc, o) => acc + (o.total_price || 0), 0);
    const paid = validOrders
      .filter((o) => o.payment_status === "paid")
      .reduce((acc, o) => acc + (o.total_price || 0), 0);
    const unpaidOrders = validOrders.filter(
      (o) => o.payment_status === "unpaid"
    );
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
    const refMs = nowMs || Date.now();
    const d = new Date(refMs);
    const startToday = new Date(
      d.getFullYear(),
      d.getMonth(),
      d.getDate()
    ).getTime();
    const start7d = startToday - 6 * 86400000;

    const list = orders.filter((o) => {
      if (
        orderFilter === "active" &&
        (o.status === "completed" || o.status === "cancelled")
      )
        return false;
      if (
        orderFilter === "unweighed" &&
        (o.is_weight_confirmed !== false || o.status === "cancelled")
      )
        return false;
      if (
        orderFilter === "ready" &&
        o.status !== "ready" &&
        o.status !== "delivering"
      )
        return false;
      if (orderFilter === "unpaid" && o.payment_status !== "unpaid")
        return false;
      if (orderFilter === "cancelled" && o.status !== "cancelled")
        return false;

      if (orderTimeFilter !== "all") {
        const createdMs = new Date(o.created_at).getTime();
        if (orderTimeFilter === "today" && createdMs < startToday) return false;
        if (orderTimeFilter === "7d" && createdMs < start7d) return false;
      }

      if (!q) return true;
      return (
        o.order_code.toLowerCase().includes(q) ||
        o.customer_name.toLowerCase().includes(q) ||
        o.customer_phone.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (orderSort === "oldest") {
        return (
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        );
      }
      if (orderSort === "unpaid_first") {
        const aUnpaid = a.payment_status === "unpaid" ? 0 : 1;
        const bUnpaid = b.payment_status === "unpaid" ? 0 : 1;
        if (aUnpaid !== bUnpaid) return aUnpaid - bUnpaid;
      }
      return (
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    });
  }, [orders, searchQuery, orderFilter, orderTimeFilter, orderSort, nowMs]);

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
      if (data.intent?.id) {
        router.push(`/bayar/${data.intent.id}?returnTo=/admin`);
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

  const handlePayWithBalance = async (
    intentType: "token_deposit" | "subscription",
    amount?: number
  ) => {
    setPayingWithBalance(true);
    try {
      const res = await fetch("/api/admin/pay-with-balance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          intent_type: intentType,
          amount,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? "Gagal memproses potong saldo.");
        return;
      }
      if (data.store) {
        setStore(data.store);
      }
      await loadDashboardData();
      setBalanceConfirmModal(null);
      showToast(
        intentType === "subscription"
          ? `Upgrade Pro aktif! Saldo terpotong ${formatRupiah(
              data.deducted
            )} (+${data.tokens_added} Poin).`
          : `Top up +${data.tokens_added} Poin berhasil via potong saldo!`
      );
    } catch {
      showToast("Gagal memproses potong saldo.");
    } finally {
      setPayingWithBalance(false);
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

  const matchingCustomers = useMemo(() => {
    const q = custSearch.trim().toLowerCase();
    if (!q) return customers.slice(0, 5);
    return customers
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [customers, custSearch]);

  const matchingServices = useMemo(() => {
    const q = serviceSearch.trim().toLowerCase();
    if (!q) return services;
    return services.filter((s) => s.name.toLowerCase().includes(q));
  }, [services, serviceSearch]);

  const walkTotal = useMemo(() => {
    const activeItems =
      walkItems.length > 0
        ? walkItems
        : (() => {
            const svc =
              services.find((s) => s.id === walkServiceId) ?? services[0];
            return svc
              ? [
                  {
                    service_id: svc.id,
                    name: svc.name,
                    price: svc.price,
                    unit: svc.unit,
                    qty: walkQty,
                  },
                ]
              : [];
          })();
    if (activeItems.length === 0) return 0;
    const subtotal = activeItems.reduce(
      (sum, it) =>
        sum + Math.round(it.price * Math.max(0.1, parseDecimalQty(it.qty, 0))),
      0
    );
    const fee = store?.delivery_fee ?? 0;
    const freeMin = store?.free_delivery_min ?? 0;
    const applyDelivery =
      walkPickup === "pickup_delivery" &&
      fee > 0 &&
      !(freeMin > 0 && subtotal >= freeMin);
    const gross = subtotal + (applyDelivery ? fee : 0);
    return Math.max(0, gross - (walkAppliedPromo?.discount_amount ?? 0));
  }, [services, walkItems, walkServiceId, walkQty, walkPickup, store, walkAppliedPromo]);

  const openCreateOrderPage = () => {
    setWalkStep(1);
    setCustSearch("");
    setServiceSearch("");
    setWalkItems([]);
    setActiveTab("buat_pesanan");
  };

  const handleSelectQuickCustomer = (c: CustomerProfile) => {
    setWalkName(c.name);
    setWalkPhone(c.phone);
    setWalkAddress(c.address);
    setCustSearch("");
    setWalkStep(2);
  };

  const handleProceedNewCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!walkName.trim()) {
      showToast("Nama pelanggan wajib diisi.");
      return;
    }
    setWalkStep(2);
  };

  const handleCreateWalkInOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const svc = services.find((s) => s.id === walkServiceId) ?? services[0];
    const itemsToSend =
      walkItems.length > 0
        ? walkItems.map((it) => ({
            service_id: it.service_id,
            service_name: it.name,
            quantity: Math.max(0.1, parseDecimalQty(it.qty, 1)),
            unit: it.unit,
            price: it.price,
          }))
        : svc
        ? [
            {
              service_id: svc.id,
              service_name: svc.name,
              quantity: Math.max(0.1, parseDecimalQty(walkQty, 1)),
              unit: svc.unit,
              price: svc.price,
            },
          ]
        : [];
    if (itemsToSend.length === 0) return;

    const dpVal =
      walkPayOption === "dp"
        ? Math.min(walkTotal, Math.max(1000, Math.round(Number(walkDpAmount) || 0)))
        : 0;

    setWalkSubmitting(true);
    try {
      const res = await fetch("/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_name: walkName.trim(),
          customer_phone: walkPhone.trim(),
          customer_address: walkAddress.trim(),
          items: itemsToSend,
          service_id: itemsToSend[0].service_id,
          service_name: itemsToSend[0].service_name,
          quantity: itemsToSend[0].quantity,
          unit: itemsToSend[0].unit,
          total_price: walkTotal,
          pickup_type: walkPickup,
          payment_option: walkPayOption,
          paid_amount: dpVal,
          payment_method:
            walkPayOption === "unpaid" ? "cash" : walkPayMethod,
          ...(walkAppliedPromo
            ? {
                promo_code: walkAppliedPromo.code,
                discount_amount: walkAppliedPromo.discount_amount,
              }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? "Gagal menambah pesanan.");
        if (res.status === 402) {
          setActiveTab("keuangan");
        }
        return;
      }

      const shouldShowQris =
        walkPayOption !== "unpaid" && walkPayMethod === "qris_escrow";

      if (!shouldShowQris) {
        setOrders((prev) => [data.order, ...prev]);
      }
      if (data.customer) {
        setCustomers((prev) => {
          const exists = prev.some(
            (c) =>
              (c.id && data.customer.id && c.id === data.customer.id) ||
              c.phone === data.customer.phone
          );
          if (exists) {
            return prev.map((c) =>
              (c.id && data.customer.id && c.id === data.customer.id) ||
              c.phone === data.customer.phone
                ? data.customer
                : c
            );
          }
          return [data.customer, ...prev];
        });
      }
      setStore((prev) =>
        prev ? { ...prev, token_points: data.token_points } : prev
      );

      setWalkName("");
      setWalkPhone("");
      setWalkAddress("");
      setWalkQty("3");
      setWalkItems([]);
      setWalkPayOption("unpaid");
      setWalkDpAmount("10000");
      setWalkPromoCode("");
      setWalkAppliedPromo(null);
      setWalkPromoError(null);
      setWalkPayMethod("cash");
      setCustSearch("");
      if (!shouldShowQris) {
        setActiveTab("pesanan");
        showToast(`Pesanan #${data.order.order_code} tersimpan (-2 Token Poin)`);
      }

      if (shouldShowQris) {
        const qRes = await fetch("/api/payment/qris/create", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            intent_type: "order",
            order_id: data.order.id,
            ...(walkPayOption === "dp" ? { amount: dpVal } : {}),
          }),
        });
        const qData = await qRes.json();
        if (qRes.ok && qData.intent?.id) {
          router.push(`/bayar/${qData.intent.id}?returnTo=/admin`);
          return;
        }
        if (qRes.ok && qData.intent) {
          setSaasQrisIntent(qData.intent);
          if (qData.qris_payload) {
            const img = await QRCode.toDataURL(qData.qris_payload, {
              width: 280,
              margin: 2,
              color: { dark: "#1D243B", light: "#FFFFFF" },
            });
            setSaasQrisImg(img);
          } else {
            setSaasQrisImg("");
          }
        }
      }
    } finally {
      setWalkSubmitting(false);
    }
  };

  const openEditOrder = (ord: LaundryOrder) => {
    setEditingOrder(ord);
    setEditQty(String(ord.quantity));
    setEditPrice(String(ord.total_price));
  };

  const handleEditQtyChange = (val: string) => {
    const sanitized = sanitizeDecimalInput(val);
    setEditQty(sanitized);
    if (!editingOrder || !store) return;
    const svc = services.find((s) => s.name === editingOrder.service_name);
    const num = parseDecimalQty(sanitized, 0);
    if (svc && num > 0) {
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
    const qty = Math.max(0.1, parseDecimalQty(editQty, editingOrder.quantity));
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
    if (!expTitle.trim() || Number(expAmount) <= 0) {
      showToast("Keperluan dan nominal pengeluaran wajib diisi.");
      return;
    }

    if (editingExpId) {
      const res = await fetch("/api/admin/expenses", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingExpId,
          title: expTitle.trim(),
          amount: Number(expAmount),
        }),
      });
      const data = await res.json();
      if (res.ok && data.expense) {
        setExpenses((prev) =>
          prev.map((x) => (x.id === editingExpId ? data.expense : x))
        );
        setEditingExpId(null);
        setExpTitle("");
        setExpAmount("");
        showToast("Pengeluaran diperbarui!");
      } else {
        showToast(data.error ?? "Gagal memperbarui pengeluaran.");
      }
      return;
    }

    const res = await fetch("/api/admin/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: expTitle.trim(), amount: Number(expAmount) }),
    });
    const data = await res.json();
    if (res.ok && data.expense) {
      setExpenses((prev) => [data.expense, ...prev]);
      setExpTitle("");
      setExpAmount("");
      showToast("Pengeluaran dicatat!");
    } else {
      showToast(data.error ?? "Gagal mencatat pengeluaran.");
    }
  };

  const handleStartEditExpense = (exp: ExpenseRecord) => {
    setEditingExpId(exp.id);
    setExpTitle(exp.title);
    setExpAmount(String(exp.amount));
  };

  const handleCancelEditExpense = () => {
    setEditingExpId(null);
    setExpTitle("");
    setExpAmount("");
  };

  const handleDeleteExpense = async (id: string) => {
    const res = await fetch(`/api/admin/expenses?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setExpenses((prev) => prev.filter((x) => x.id !== id));
      if (editingExpId === id) {
        handleCancelEditExpense();
      }
      showToast("Pengeluaran dihapus!");
    } else {
      showToast("Gagal menghapus pengeluaran.");
    }
  };

  const openCreateServiceModal = () => {
    setEditingSvcId(null);
    setSvcName("");
    setSvcDurationNum("2");
    setSvcDurationUnit("Hari");
    setSvcPrice("");
    setSvcUnit("kg");
    setSvcIcon("shirt");
    setSvcActive(true);
    setSvcModalOpen(true);
  };

  const openEditServiceModal = (svc: ServiceItem) => {
    setEditingSvcId(svc.id);
    setSvcName(svc.name);
    const rawDur = svc.estimated_duration ?? "2 Hari";
    const numMatch = rawDur.match(/\d+/);
    setSvcDurationNum(numMatch ? numMatch[0] : "2");
    setSvcDurationUnit(
      rawDur.toLowerCase().includes("jam") ? "Jam" : "Hari"
    );
    setSvcPrice(String(svc.price));
    setSvcUnit(svc.unit);
    setSvcIcon(svc.icon_key);
    setSvcActive(svc.is_active !== false);
    setSvcModalOpen(true);
  };

  const handleSaveServiceModal = async (e: React.FormEvent) => {
    e.preventDefault();
    const price = Math.max(0, Math.round(Number(svcPrice) || 0));
    const durNum = Math.max(1, Math.round(Number(svcDurationNum) || 2));
    const estimatedDuration = `${durNum} ${svcDurationUnit}`;
    if (!svcName.trim() || price <= 0) {
      showToast("Isi nama dan harga layanan yang valid.");
      return;
    }

    setSvcSaving(true);
    try {
      if (editingSvcId) {
        const res = await fetch("/api/admin/services", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: editingSvcId,
            name: svcName.trim(),
            estimated_duration: estimatedDuration,
            price,
            unit: svcUnit,
            icon_key: svcIcon,
            is_active: svcActive,
          }),
        });
        const data = await res.json();
        if (res.ok && data.service) {
          setServices((prev) =>
            prev.map((s) => (s.id === editingSvcId ? data.service : s))
          );
          setSvcModalOpen(false);
          showToast(`Layanan "${data.service.name}" diperbarui!`);
        } else {
          showToast(data.error ?? "Gagal memperbarui layanan.");
        }
      } else {
        const res = await fetch("/api/admin/services", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: svcName.trim(),
            estimated_duration: estimatedDuration,
            price,
            unit: svcUnit,
            icon_key: svcIcon,
          }),
        });
        const data = await res.json();
        if (res.ok && data.service) {
          setServices((prev) => [...prev, data.service]);
          setSvcModalOpen(false);
          showToast(`Layanan "${data.service.name}" ditambahkan!`);
        } else {
          showToast(data.error ?? "Gagal menambah layanan.");
        }
      }
    } finally {
      setSvcSaving(false);
    }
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
        payout_bank: store.payout_bank ?? "",
        payout_account_number: store.payout_account_number ?? "",
        payout_account_name: store.payout_account_name ?? "",
        open_hour: store.open_hour ?? "08:00",
        close_hour: store.close_hour ?? "21:00",
        is_open_override:
          store.is_open_override === undefined ? null : store.is_open_override,
        pickup_schedules: store.pickup_schedules ?? [
          "Secepatnya (Hari Ini)",
          "Pagi (08:00 - 11:00)",
          "Siang (12:00 - 15:00)",
          "Sore (16:00 - 19:00)",
        ],
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error ?? "Gagal menyimpan perubahan.");
    } else {
      setStore(data.store);
      setWdBank(data.store.payout_bank ?? "");
      setWdAccNum(data.store.payout_account_number ?? "");
      setWdAccName(data.store.payout_account_name ?? "");
      showToast("Pengaturan toko tersimpan!");
    }
  };

  const handleTopUpMemberDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!depositModalCustomer) return;
    const amt = Math.round(Number(depositMemberAmount) || 0);
    if (amt <= 0) {
      showToast("Nominal deposit harus lebih dari 0.");
      return;
    }
    setSavingMemberDeposit(true);
    try {
      const res = await fetch("/api/admin/customer-deposit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_id: depositModalCustomer.id,
          phone: depositModalCustomer.phone,
          delta: amt,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? "Gagal menambah deposit member.");
        return;
      }
      if (data.customer) {
        setCustomers((prev) =>
          prev.map((c) =>
            (c.id && data.customer.id && c.id === data.customer.id) ||
            c.phone === data.customer.phone
              ? data.customer
              : c
          )
        );
      }
      setDepositModalCustomer(null);
      setDepositMemberAmount("50000");
      showToast(`Deposit ${depositModalCustomer.name} bertambah ${formatRupiah(amt)}!`);
    } finally {
      setSavingMemberDeposit(false);
    }
  };

  const handleTestNtfy = async () => {
    setNtfyTesting(true);
    try {
      const res = await fetch("/api/admin/ntfy-test", { method: "POST" });
      if (res.ok) {
        showToast("Tes notifikasi terkirim ke HP!");
      } else {
        showToast("Gagal mengirim tes notifikasi.");
      }
    } finally {
      setNtfyTesting(false);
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

      {/* Modal Konfirmasi Potong Saldo (Top Up Token / Upgrade Pro) */}
      {balanceConfirmModal &&
        (() => {
          const isSub = balanceConfirmModal.intentType === "subscription";
          const cost = isSub
            ? SAAS_CONFIG.PRO_PRICE
            : Math.max(
                SAAS_CONFIG.MIN_TOKEN_DEPOSIT_RP,
                Math.round(balanceConfirmModal.amount)
              );
          const tokenGain = isSub
            ? SAAS_CONFIG.PRO_BONUS_TOKENS
            : Math.floor(cost / SAAS_CONFIG.RP_PER_TOKEN);
          const currentBalance = store.escrow_balance || 0;
          const remainingBalance = Math.max(0, currentBalance - cost);
          const nextTokens = (store.token_points || 0) + tokenGain;

          return (
            <div className="fixed inset-0 z-50 bg-[#1D243B]/40 backdrop-blur-[2px] flex items-center justify-center p-4">
              <div className="w-full max-w-[360px] bg-[#F8FCFA] rounded-3xl p-5 doobi-card space-y-3.5">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-display text-base font-bold text-[#1D243B] text-left">
                    {isSub
                      ? "Konfirmasi Upgrade Pro"
                      : "Konfirmasi Tukar Saldo ke Token"}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setBalanceConfirmModal(null)}
                    aria-label="Tutup"
                    className="w-8 h-8 shrink-0 rounded-full bg-white border-[1.5px] border-[#1D243B] shadow-[2px_2px_0px_#1D243B] hover:bg-[#FEE2E2] hover:text-[#991B1B] active:translate-y-0.5 transition-all flex items-center justify-center text-[#1D243B]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs text-[#5C6970] leading-relaxed">
                  {isSub
                    ? "Apakah kamu yakin ingin memotong saldo toko untuk mengaktifkan Mode Pro selama 30 hari?"
                    : "Apakah kamu yakin ingin menukarkan saldo toko menjadi Token Poin kasir manual?"}
                </p>

                {/* Kalkulator Rincian Saldo & Token */}
                <div className="bg-white rounded-2xl p-3.5 border-[1.5px] border-[#1D243B] space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#5C6970]">Saldo Saat Ini</span>
                    <span className="font-bold text-[#1D243B]">
                      {formatRupiah(currentBalance)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#5C6970]">
                      {isSub ? "Biaya Upgrade Pro" : "Potongan Top Up"}
                    </span>
                    <span className="font-bold text-[#991B1B]">
                      -{formatRupiah(cost)}
                    </span>
                  </div>
                  <div className="border-t border-dashed border-[#CFE0D9] pt-2 flex items-center justify-between">
                    <span className="font-bold text-[#1D243B]">
                      Sisa Saldo Nanti
                    </span>
                    <span className="font-display text-base font-bold text-[#187A69]">
                      {formatRupiah(remainingBalance)}
                    </span>
                  </div>
                </div>

                <div className="bg-[#FFF3B0] rounded-2xl p-3 border border-[#1D243B] space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#5A5330]">Token Poin Sekarang</span>
                    <span className="font-bold text-[#1D243B]">
                      {store.token_points} Poin
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#5A5330]">Bonus / Tambahan</span>
                    <span className="font-bold text-[#187A69]">
                      +{tokenGain} Poin
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-[#E6D68A]">
                    <span className="font-bold text-[#1D243B]">
                      Total Token Setelah Tukar
                    </span>
                    <span className="font-display font-bold text-[#1D243B]">
                      {nextTokens} Poin
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    disabled={payingWithBalance}
                    onClick={() => setBalanceConfirmModal(null)}
                    className="py-2.5 rounded-full bg-white text-[#1D243B] text-xs font-bold doobi-btn disabled:opacity-50"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={payingWithBalance || currentBalance < cost}
                    onClick={() =>
                      handlePayWithBalance(
                        balanceConfirmModal.intentType,
                        balanceConfirmModal.amount
                      )
                    }
                    className="py-2.5 rounded-full bg-[#187A69] text-white text-xs font-bold doobi-btn disabled:opacity-50"
                  >
                    {payingWithBalance ? "Memproses..." : "Ya, Tukar Saldo"}
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

      {/* Modal Isi Deposit Member */}
      {depositModalCustomer && (
        <div className="fixed inset-0 z-50 bg-[#1D243B]/40 backdrop-blur-[2px] flex items-center justify-center p-4">
          <form
            onSubmit={handleTopUpMemberDeposit}
            className="w-full max-w-[360px] bg-[#F8FCFA] rounded-3xl p-5 doobi-card space-y-3"
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-base font-bold text-[#1D243B] text-left">
                Isi Deposit Member
              </h3>
              <button
                type="button"
                onClick={() => setDepositModalCustomer(null)}
                aria-label="Tutup"
                className="w-8 h-8 shrink-0 rounded-full bg-white border-[1.5px] border-[#1D243B] shadow-[2px_2px_0px_#1D243B] hover:bg-[#FEE2E2] hover:text-[#991B1B] active:translate-y-0.5 transition-all flex items-center justify-center text-[#1D243B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-[#E9E4FF] rounded-2xl p-3 border border-[#1D243B] text-xs space-y-0.5">
              <p className="font-bold text-[#1D243B]">
                {depositModalCustomer.name}
              </p>
              <p className="text-[11px] text-[#3D2C8D]">
                Saldo saat ini:{" "}
                <strong>
                  {formatRupiah(depositModalCustomer.deposit_balance ?? 0)}
                </strong>
              </p>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {[25000, 50000, 100000, 200000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setDepositMemberAmount(String(amt))}
                  className={`py-1.5 rounded-xl text-[11px] font-bold border ${
                    Number(depositMemberAmount) === amt
                      ? "bg-[#7CE0CE] border-[#1D243B] text-[#1D243B]"
                      : "bg-white border-[#DFECE7] text-[#5C6970]"
                  }`}
                >
                  {amt / 1000}rb
                </button>
              ))}
            </div>

            <IdrInput
              value={depositMemberAmount}
              onValueChange={setDepositMemberAmount}
              placeholder="50.000"
              required
              className="rounded-xl bg-white border border-[#CFE0D9] focus-within:border-[#1D243B]"
              inputClassName="text-sm font-bold py-2 pr-3"
            />

            <button
              type="submit"
              disabled={savingMemberDeposit}
              className="w-full py-2.5 rounded-full bg-[#187A69] text-white text-xs font-bold doobi-btn disabled:opacity-60"
            >
              {savingMemberDeposit ? "Menyimpan..." : "Simpan Deposit Member"}
            </button>
          </form>
        </div>
      )}

      {/* Modal Notifikasi HP Android (ntfy) */}
      {ntfyModalOpen &&
        (() => {
          const ntfyTopic = getStoreNtfyTopic(store.id, store.slug);
          const ntfyDeepLink = `ntfy://ntfy.sh/${ntfyTopic}`;
          const playStoreUrl =
            "https://play.google.com/store/apps/details?id=io.heckel.ntfy";
          return (
            <div className="fixed inset-0 z-50 bg-[#1D243B]/40 backdrop-blur-[2px] flex items-center justify-center p-4">
              <div className="w-full max-w-[380px] bg-[#F8FCFA] rounded-3xl p-5 doobi-card space-y-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-[#D9F4EE] border border-[#1D243B] flex items-center justify-center shrink-0">
                      <Smartphone className="w-4 h-4 text-[#187A69]" />
                    </div>
                    <h3 className="font-display text-base font-bold text-[#1D243B] text-left truncate">
                      Notifikasi HP Android
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setNtfyModalOpen(false)}
                    aria-label="Tutup"
                    className="w-8 h-8 shrink-0 rounded-full bg-white border-[1.5px] border-[#1D243B] shadow-[2px_2px_0px_#1D243B] hover:bg-[#FEE2E2] hover:text-[#991B1B] active:translate-y-0.5 transition-all flex items-center justify-center text-[#1D243B]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs text-[#5C6970] leading-relaxed">
                  Terima bunyi &amp; pop-up notifikasi langsung di HP setiap ada{" "}
                  <strong className="text-[#1D243B]">Order Baru</strong> atau{" "}
                  <strong className="text-[#1D243B]">QRIS Lunas</strong> lewat
                  aplikasi gratis <strong>ntfy</strong>.
                </p>

                <div className="space-y-2.5">
                  <a
                    href={playStoreUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 px-4 rounded-2xl bg-white text-[#1D243B] text-xs font-bold doobi-btn flex items-center justify-between gap-2"
                  >
                    <span>1. Install Aplikasi ntfy (Play Store)</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>

                  <a
                    href={ntfyDeepLink}
                    className="w-full py-2.5 px-4 rounded-2xl bg-[#187A69] text-white text-xs font-bold doobi-btn flex items-center justify-between gap-2"
                  >
                    <span>2. Hubungkan Otomatis ke Toko →</span>
                    <Bell className="w-3.5 h-3.5 shrink-0" />
                  </a>
                </div>

                <div className="bg-[#FFF3B0] rounded-2xl p-3 border border-[#1D243B] space-y-1.5 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#5A5330]">
                      Topik Toko Unik (Otomatis):
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(ntfyTopic);
                          showToast("Topik ntfy disalin!");
                        } catch {
                          showToast("Gagal menyalin topik.");
                        }
                      }}
                      className="px-2 py-0.5 rounded-full bg-white border border-[#1D243B] text-[10px] font-bold inline-flex items-center gap-1"
                    >
                      <Copy className="w-2.5 h-2.5" />
                      <span>Salin</span>
                    </button>
                  </div>
                  <p className="font-mono text-[11px] font-bold text-[#1D243B] break-all">
                    {ntfyTopic}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={ntfyTesting}
                  onClick={handleTestNtfy}
                  className="w-full py-2.5 rounded-full bg-[#7CE0CE] text-[#1D243B] text-xs font-bold doobi-btn disabled:opacity-60"
                >
                  {ntfyTesting
                    ? "Mengirim Tes..."
                    : "🔔 Kirim Tes Notifikasi ke HP"}
                </button>
              </div>
            </div>
          );
        })()}

      {/* Modal QR Code Toko */}
      {qrOpen && (
        <div className="fixed inset-0 z-50 bg-[#1D243B]/40 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-[360px] bg-[#F8FCFA] rounded-3xl p-5 doobi-card space-y-4 text-center">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-lg font-bold text-[#1D243B] text-left">
                QR Code Toko
              </h3>
              <button
                type="button"
                onClick={() => setQrOpen(false)}
                aria-label="Tutup"
                className="w-8 h-8 shrink-0 rounded-full bg-white border-[1.5px] border-[#1D243B] shadow-[2px_2px_0px_#1D243B] hover:bg-[#FEE2E2] hover:text-[#991B1B] active:translate-y-0.5 transition-all flex items-center justify-center text-[#1D243B]"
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
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-base font-bold text-[#1D243B] text-left">
                {saasQrisIntent.intent_type === "subscription"
                  ? "Bayar Langganan Pro"
                  : saasQrisIntent.intent_type === "order"
                  ? "Scan QRIS Pelanggan"
                  : "Deposit Token Poin"}
              </h3>
              <button
                type="button"
                onClick={() => setSaasQrisIntent(null)}
                aria-label="Tutup"
                className="w-8 h-8 shrink-0 rounded-full bg-white border-[1.5px] border-[#1D243B] shadow-[2px_2px_0px_#1D243B] hover:bg-[#FEE2E2] hover:text-[#991B1B] active:translate-y-0.5 transition-all flex items-center justify-center text-[#1D243B]"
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
                  Menunggu konfirmasi pembayaran ...
                </p>
              </>
            )}
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Layanan */}
      {svcModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#1D243B]/40 backdrop-blur-[2px] flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveServiceModal}
            className="w-full max-w-[380px] bg-[#F8FCFA] rounded-3xl p-5 doobi-card space-y-3 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-base font-bold text-[#1D243B] text-left">
                {editingSvcId ? "Edit Layanan" : "+ Tambah Layanan Baru"}
              </h3>
              <button
                type="button"
                onClick={() => setSvcModalOpen(false)}
                aria-label="Tutup"
                className="w-8 h-8 shrink-0 rounded-full bg-white border-[1.5px] border-[#1D243B] shadow-[2px_2px_0px_#1D243B] hover:bg-[#FEE2E2] hover:text-[#991B1B] active:translate-y-0.5 transition-all flex items-center justify-center text-[#1D243B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[#1D243B]">
                Nama Layanan *
              </label>
              <input
                type="text"
                placeholder="cth: Cuci Setrika Wangi / Cuci Bedcover"
                value={svcName}
                onChange={(e) => setSvcName(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#CFE0D9] text-xs font-semibold focus:outline-none focus:border-[#1D243B]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[#1D243B]">
                Estimasi Selesai
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min="1"
                  placeholder="2"
                  value={svcDurationNum}
                  onChange={(e) => setSvcDurationNum(e.target.value)}
                  required
                  className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#CFE0D9] text-xs font-bold focus:outline-none focus:border-[#1D243B]"
                />
                <select
                  value={svcDurationUnit}
                  onChange={(e) =>
                    setSvcDurationUnit(e.target.value as "Hari" | "Jam")
                  }
                  className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#CFE0D9] text-xs font-semibold focus:outline-none focus:border-[#1D243B]"
                >
                  <option value="Hari">Hari</option>
                  <option value="Jam">Jam</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[#1D243B]">
                Harga Layanan *
              </label>
              <IdrInput
                value={svcPrice}
                onValueChange={setSvcPrice}
                placeholder="7.000"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[#1D243B]">
                  Satuan
                </label>
                <select
                  value={svcUnit}
                  onChange={(e) =>
                    setSvcUnit(e.target.value as "kg" | "item" | "paket")
                  }
                  className="w-full px-2.5 py-2.5 rounded-xl bg-white border border-[#CFE0D9] text-xs font-semibold focus:outline-none focus:border-[#1D243B]"
                >
                  <option value="kg">per kg</option>
                  <option value="item">per item</option>
                  <option value="paket">per paket</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[#1D243B]">
                  Ikon
                </label>
                <select
                  value={svcIcon}
                  onChange={(e) =>
                    setSvcIcon(
                      e.target.value as "shirt" | "washer" | "bolt" | "scooter"
                    )
                  }
                  className="w-full px-2.5 py-2.5 rounded-xl bg-white border border-[#CFE0D9] text-xs font-semibold focus:outline-none focus:border-[#1D243B]"
                >
                  <option value="shirt">Baju</option>
                  <option value="washer">Mesin</option>
                  <option value="bolt">Kilat</option>
                  <option value="scooter">Kurir</option>
                </select>
              </div>
            </div>

            {editingSvcId && (
              <label className="flex items-center gap-2 text-xs font-semibold text-[#1D243B] pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={svcActive}
                  onChange={(e) => setSvcActive(e.target.checked)}
                  className="w-4 h-4 accent-[#187A69]"
                />
                <span>Layanan Aktif (tampil ke pelanggan)</span>
              </label>
            )}

            <button
              type="submit"
              disabled={svcSaving}
              className="w-full py-2.5 rounded-full bg-[#187A69] text-white text-xs font-bold doobi-btn disabled:opacity-60"
            >
              {svcSaving
                ? "Menyimpan..."
                : editingSvcId
                ? "Simpan Perubahan"
                : "Tambah Layanan"}
            </button>
          </form>
        </div>
      )}

      {/* Modal Edit Berat & Harga Aktual */}
      {/* Popup Multi-Pengumuman / Iklan dari Master Portal */}
      {announcementModalOpen && announcements[announcementIdx] && (
        <div className="fixed inset-0 z-50 bg-[#1D243B]/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-[400px] max-h-[90vh] bg-white rounded-3xl overflow-hidden doobi-card flex flex-col">
            <div className="px-4 py-3 bg-[#FFF3B0] border-b border-[#1D243B] flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <span className="text-[10px] font-bold text-[#5A5330] block">
                  Pengumuman ({announcementIdx + 1}/{announcements.length})
                </span>
                <h3 className="font-display text-sm font-bold text-[#1D243B] truncate">
                  {announcements[announcementIdx].title || "Info & Promo eCuci"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAnnouncementModalOpen(false)}
                aria-label="Tutup"
                className="w-8 h-8 shrink-0 rounded-full bg-white border border-[#1D243B] flex items-center justify-center text-[#1D243B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto flex-1">
              {announcements[announcementIdx].image_url && (
                <div className="bg-[#F8FCFA] border-b border-[#EAF4F0] p-2 flex items-center justify-center">
                  <img
                    src={announcements[announcementIdx].image_url}
                    alt={announcements[announcementIdx].title || "Pengumuman"}
                    className="w-full h-auto max-h-[52vh] object-contain rounded-xl"
                  />
                </div>
              )}
              <div className="p-4 space-y-3">
                {announcements[announcementIdx].message && (
                  <p className="text-sm text-[#3A3B47] whitespace-pre-line leading-relaxed">
                    {announcements[announcementIdx].message}
                  </p>
                )}
                {announcements[announcementIdx].cta_url && (
                  <a
                    href={announcements[announcementIdx].cta_url}
                    target="_blank"
                    rel="noreferrer"
                    className="block w-full py-2.5 rounded-full bg-[#187A69] text-white text-center text-xs font-bold doobi-btn"
                  >
                    {announcements[announcementIdx].cta_label || "Lihat Selengkapnya"}
                  </a>
                )}
                <div className="flex items-center justify-between gap-2 pt-1">
                  {announcements.length > 1 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setAnnouncementIdx((prev) =>
                          prev > 0 ? prev - 1 : announcements.length - 1
                        )
                      }
                      className="px-3 py-1.5 rounded-full bg-[#F4FAF8] border border-[#CFE0D9] text-xs font-bold text-[#1D243B]"
                    >
                      ← Sebelumnya
                    </button>
                  ) : (
                    <span />
                  )}
                  {announcementIdx < announcements.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => setAnnouncementIdx((prev) => prev + 1)}
                      className="px-4 py-1.5 rounded-full bg-[#FFF3B0] border border-[#1D243B] text-xs font-bold text-[#1D243B]"
                    >
                      Berikutnya →
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAnnouncementModalOpen(false)}
                      className="px-4 py-1.5 rounded-full bg-[#1D243B] text-white text-xs font-bold"
                    >
                      Tutup
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Operasional Tambahan (#7, #15) */}
      <OwnerOperationsPanel
        modal={opsModal}
        onClose={() => setOpsModal(null)}
        store={store}
        stores={stores}
        orders={orders}
        selectedCustomer={historyCustomer}
        onRefreshStore={loadDashboardData}
        onUpdateOrderStatus={async (orderId, st) => {
          await handleStatusChange(orderId, st as OrderStatus);
        }}
        onToast={showToast}
      />

      {/* Modal Edit Berat / Harga Pesanan */}
      {editingOrder && (
        <div className="fixed inset-0 z-50 bg-[#1D243B]/40 backdrop-blur-[2px] flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEditOrder}
            className="w-full max-w-[360px] bg-[#F8FCFA] rounded-3xl p-5 doobi-card space-y-3"
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-base font-bold text-[#1D243B] text-left">
                Edit Berat & Harga #{editingOrder.order_code}
              </h3>
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                aria-label="Tutup"
                className="w-8 h-8 shrink-0 rounded-full bg-white border-[1.5px] border-[#1D243B] shadow-[2px_2px_0px_#1D243B] hover:bg-[#FEE2E2] hover:text-[#991B1B] active:translate-y-0.5 transition-all flex items-center justify-center text-[#1D243B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-[#1D243B]">
                Berat / Jumlah Aktual ({editingOrder.unit})
              </label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="20.9 atau 30,87"
                value={editQty}
                onChange={(e) => handleEditQtyChange(e.target.value)}
                required
                className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#CFE0D9] text-sm font-bold focus:outline-none focus:border-[#1D243B]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-[#1D243B]">
                Total Harga Final
              </label>
              <IdrInput
                value={editPrice}
                onValueChange={setEditPrice}
                placeholder="35.000"
                required
                inputClassName="text-sm font-bold py-2 pr-3"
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
        <header className="px-5 pt-4 pb-3 flex items-center justify-between">
          <Link href="/" title="Beranda eCuci">
            <EcuciLogo size="sm" />
          </Link>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setOpsModal("branches")}
              className="px-2.5 py-1 rounded-full border border-[#1D243B] bg-white text-[10px] font-bold inline-flex items-center gap-1"
              title="Kelola & Pindah Cabang"
            >
              <Building2 className="w-3 h-3 text-[#187A69]" />
              <span>{stores.length > 1 ? `${stores.length} Cabang` : "Cabang"}</span>
            </button>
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
          </div>
        </header>

        <main className="flex-1 px-5 pb-24 overflow-y-auto space-y-4">
          {activeTab === "beranda" && (
            <>
              <section className="flex items-center justify-between gap-2 pt-1">
                <div className="min-w-0">
                  <p className="text-xs text-[#5C6970] font-medium">
                    {(() => {
                      if (!nowMs) return "Halo,";
                      const h = new Date(nowMs).getHours();
                      if (h >= 4 && h < 11) return "Selamat pagi,";
                      if (h >= 11 && h < 15) return "Selamat siang,";
                      if (h >= 15 && h < 18) return "Selamat sore,";
                      return "Selamat malam,";
                    })()}
                  </p>
                  <h1 className="font-display text-xl font-bold text-[#1D243B] truncate">
                    {store.name}! 👋
                  </h1>
                  <p className="text-[11px] font-medium text-[#188B77] mt-0.5 leading-snug">
                    {(() => {
                      if (!nowMs) return DAILY_MOTIVATIONS[0];
                      const d = new Date(nowMs);
                      const start = new Date(d.getFullYear(), 0, 0);
                      const dayOfYear = Math.floor(
                        (d.getTime() - start.getTime()) / 86400000
                      );
                      return DAILY_MOTIVATIONS[
                        dayOfYear % DAILY_MOTIVATIONS.length
                      ];
                    })()}
                  </p>
                </div>
                <StorefrontIllustration />
              </section>

              {/* Grid Menu Cepat 3 Kolom (eCuci × Doobi) */}
              <section className="bg-white rounded-3xl p-4 doobi-card space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-[#EFF5F2]">
                  <h2 className="font-display text-xs font-bold text-[#1D243B]">
                    Menu Cepat
                  </h2>
                  <span className="px-2 py-0.5 rounded-full bg-[#F8FCFA] border border-[#DFECE7] text-[10px] font-semibold text-[#5C6970]">
                    Kasir &amp; Operasional
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-y-4 gap-x-2">
                  {[
                    {
                      label: "Buat Pesanan",
                      icon: PlusCircle,
                      boxBg: "bg-[#D9F4EE]",
                      iconColor: "text-[#187A69]",
                      onClick: openCreateOrderPage,
                    },
                    {
                      label: "Pelanggan",
                      icon: Users,
                      boxBg: "bg-[#E9E4FF]",
                      iconColor: "text-[#3D2C8D]",
                      onClick: () => setActiveTab("pelanggan"),
                    },
                    {
                      label: "Layanan",
                      icon: Shirt,
                      boxBg: "bg-[#D9F4EE]",
                      iconColor: "text-[#187A69]",
                      onClick: () => setActiveTab("layanan"),
                    },
                    {
                      label: "Pengeluaran",
                      icon: Receipt,
                      boxBg: "bg-[#FFF3B0]",
                      iconColor: "text-[#1D243B]",
                      onClick: () => setActiveTab("pengeluaran"),
                    },
                    {
                      label: "Deposit Member",
                      icon: Coins,
                      boxBg: "bg-[#FFF3B0]",
                      iconColor: "text-[#B45309]",
                      onClick: () => setActiveTab("deposit_member"),
                    },
                    {
                      label: "Saldo & Token",
                      icon: Wallet,
                      boxBg: "bg-[#D9F4EE]",
                      iconColor: "text-[#187A69]",
                      onClick: () => {
                        setFinanceSection("menu");
                        setActiveTab("keuangan");
                      },
                    },
                    {
                      label: "Pesanan Batal",
                      icon: XCircle,
                      boxBg: "bg-[#FEE2E2]",
                      iconColor: "text-[#991B1B]",
                      onClick: () => {
                        setOrderFilter("cancelled");
                        setActiveTab("pesanan");
                      },
                    },
                    {
                      label: "Tutup Kasir",
                      icon: Landmark,
                      boxBg: "bg-[#D9F4EE]",
                      iconColor: "text-[#136A5B]",
                      onClick: () => setActiveTab("shifts"),
                    },
                    {
                      label: "Tugas Kurir",
                      icon: Truck,
                      boxBg: "bg-[#E9E4FF]",
                      iconColor: "text-[#3D2C8D]",
                      onClick: () => setActiveTab("courier"),
                    },
                    {
                      label: "Kode Promo",
                      icon: Tag,
                      boxBg: "bg-[#FFF3B0]",
                      iconColor: "text-[#B45309]",
                      onClick: () => setActiveTab("promos"),
                    },
                    {
                      label: "Pegawai & PIN",
                      icon: Users,
                      boxBg: "bg-[#D9F4EE]",
                      iconColor: "text-[#187A69]",
                      onClick: () => setActiveTab("staff"),
                    },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.label}
                        type="button"
                        onClick={item.onClick}
                        className="flex flex-col items-center justify-start gap-1.5 py-2 px-1 rounded-2xl hover:bg-[#F3FAF7] active:scale-95 transition-all group"
                      >
                        <div
                          className={`w-11 h-11 rounded-2xl ${item.boxBg} border-[1.5px] border-[#1D243B] shadow-[2px_2px_0px_#1D243B] group-hover:translate-x-[0.5px] group-hover:translate-y-[0.5px] group-hover:shadow-none flex items-center justify-center transition-all`}
                        >
                          <Icon
                            className={`w-5 h-5 ${item.iconColor} stroke-[2]`}
                          />
                        </div>
                        <span className="text-[11px] font-bold text-[#1D243B] text-center leading-tight">
                          {item.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Kartu Aksi Mendesak (Smart Reminder) */}
              {(() => {
                const unweighedCount = orders.filter(
                  (o) => o.status !== "cancelled" && !o.is_weight_confirmed
                ).length;
                const readyCount = orders.filter(
                  (o) => o.status === "ready" || o.status === "delivering"
                ).length;
                if (unweighedCount === 0 && readyCount === 0) return null;

                return (
                  <section className="space-y-2">
                    {unweighedCount > 0 && (
                      <div className="bg-[#FFF3B0] rounded-2xl p-3.5 doobi-card-sm flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-white border border-[#1D243B] flex items-center justify-center shrink-0">
                            <Scale className="w-4 h-4 text-[#B45309]" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#1D243B] truncate">
                              {unweighedCount} pesanan perlu ditimbang
                            </p>
                            <p className="text-[10px] text-[#5A5330] truncate">
                              Order masuk menunggu input berat aktual
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setOrderFilter("unweighed");
                            setActiveTab("pesanan");
                          }}
                          className="px-3 py-1.5 rounded-full bg-white text-[11px] font-bold text-[#1D243B] doobi-btn shrink-0"
                        >
                          Timbang →
                        </button>
                      </div>
                    )}

                    {readyCount > 0 && (
                      <div className="bg-[#C8F3D8] rounded-2xl p-3.5 doobi-card-sm flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-white border border-[#1D243B] flex items-center justify-center shrink-0">
                            <Package className="w-4 h-4 text-[#166534]" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#1D243B] truncate">
                              {readyCount} cucian siap diambil / antar
                            </p>
                            <p className="text-[10px] text-[#166534] truncate">
                              Segera kabari pelanggan lewat WhatsApp
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setOrderFilter("ready");
                            setActiveTab("pesanan");
                          }}
                          className="px-3 py-1.5 rounded-full bg-white text-[11px] font-bold text-[#1D243B] doobi-btn shrink-0"
                        >
                          Lihat →
                        </button>
                      </div>
                    )}
                  </section>
                );
              })()}

              {/* Pesanan Terbaru */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-bold text-[#1D243B]">
                    Pesanan Terbaru
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab("pesanan")}
                    className="text-xs font-bold text-[#188B77] inline-flex items-center gap-1"
                  >
                    <span>Semua</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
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

              <PoweredByKreaWords />
            </>
          )}

          {activeTab === "layanan" && (
            <section className="space-y-3.5 pb-16">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h1 className="font-display text-xl font-bold text-[#1D243B]">
                    Kelola Layanan ({services.length})
                  </h1>
                  <p className="text-[11px] text-[#5C6970]">
                    Atur tarif dan estimasi pengerjaan layanan.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab("beranda")}
                  aria-label="Kembali ke Beranda"
                  className="px-3 py-1.5 rounded-full bg-white text-xs font-bold text-[#1D243B] doobi-btn inline-flex items-center gap-1 shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Search Bar Layanan */}
              <div className="relative">
                <Search className="w-4 h-4 text-[#6B7A75] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Cari nama layanan atau satuan (kg, item, paket)..."
                  value={svcManageSearch}
                  onChange={(e) => setSvcManageSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 rounded-2xl bg-white border-[1.5px] border-[#1D243B] text-xs font-medium focus:outline-none"
                />
              </div>

              {/* Grid Layanan 2 Kolom */}
              {(() => {
                const q = svcManageSearch.trim().toLowerCase();
                const filteredSvcs = q
                  ? services.filter(
                      (s) =>
                        s.name.toLowerCase().includes(q) ||
                        s.unit.toLowerCase().includes(q)
                    )
                  : services;

                if (filteredSvcs.length === 0) {
                  return (
                    <div className="bg-white rounded-2xl p-6 clean-card text-center text-xs text-[#5C6970]">
                      Layanan tidak ditemukan. Tekan tombol{" "}
                      <strong>+ Layanan</strong> di kanan bawah untuk membuat
                      layanan baru.
                    </div>
                  );
                }

                return (
                  <div className="grid grid-cols-2 gap-3">
                    {filteredSvcs.map((svc) => {
                      const active = svc.is_active !== false;
                      return (
                        <div
                          key={svc.id}
                          className={`rounded-2xl p-3.5 doobi-card-sm flex flex-col justify-between gap-2.5 ${
                            active ? "bg-white" : "bg-[#F3F4F6] opacity-75"
                          }`}
                        >
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-1">
                              <ServiceFlatIcon iconKey={svc.icon_key} />
                              <span
                                className={`px-2 py-0.5 rounded-full text-[9px] font-bold border border-[#1D243B] ${
                                  active
                                    ? "bg-[#C8F3D8] text-[#166534]"
                                    : "bg-white text-[#6B7A75]"
                                }`}
                              >
                                {active ? "Aktif" : "Nonaktif"}
                              </span>
                            </div>

                            <div>
                              <p className="text-xs font-bold text-[#1D243B] leading-snug">
                                {svc.name}
                              </p>
                              <p className="text-[10px] text-[#5C6970] mt-0.5">
                                Estimasi: {svc.estimated_duration ?? "0 Hari"}
                              </p>
                            </div>

                            <p className="font-display text-sm font-bold text-[#187A69]">
                              {formatRupiah(svc.price)}
                              <span className="text-[10px] font-normal text-[#5C6970]">
                                /{svc.unit}
                              </span>
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 pt-1 border-t border-[#EFF5F2]">
                            <button
                              type="button"
                              onClick={() => openEditServiceModal(svc)}
                              className="flex-1 py-1.5 rounded-lg bg-[#FFF3B0] border border-[#1D243B] text-[11px] font-bold text-[#1D243B] inline-flex items-center justify-center gap-1"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteService(svc.id)}
                              title="Hapus layanan"
                              className="p-1.5 rounded-lg bg-[#FEE2E2] text-[#991B1B] border border-[#1D243B]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </section>
          )}

          {activeTab === "buat_pesanan" && (
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h1 className="font-display text-xl font-bold text-[#1D243B]">
                    {walkStep === 1
                      ? "1. Pilih / Buat Pelanggan"
                      : walkStep === 2
                      ? "2. Pilih Layanan"
                      : "3. Atur Detail Pesanan"}
                  </h1>
                  <p className="text-[11px] text-[#5C6970]">
                    Biaya: <strong>2 Token Poin</strong> • Sisa:{" "}
                    <strong>{store.token_points} Poin</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (walkStep === 3) setWalkStep(2);
                    else if (walkStep === 2) setWalkStep(1);
                    else setActiveTab("beranda");
                  }}
                  className="px-3 py-1.5 rounded-full bg-white text-xs font-bold text-[#1D243B] doobi-btn inline-flex items-center gap-1 shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{walkStep === 1 ? "Beranda" : "Kembali"}</span>
                </button>
              </div>

              {walkStep === 1 && (
                <>
                  {/* Cari Pelanggan Terdaftar */}
                  <div className="bg-[#D9F4EE] rounded-2xl p-4 doobi-card-sm space-y-2.5">
                    <span className="text-xs font-bold text-[#136A5B] block">
                      Cari Pelanggan yang Sudah Ada
                    </span>
                    <div className="relative">
                      <Search className="w-4 h-4 text-[#6B7A75] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Ketik nama atau nomor HP..."
                        value={custSearch}
                        onChange={(e) => setCustSearch(e.target.value)}
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white border border-[#1D243B] text-xs font-semibold focus:outline-none"
                      />
                    </div>

                    {matchingCustomers.length > 0 ? (
                      <div className="space-y-1.5 max-h-44 overflow-y-auto pt-0.5">
                        {matchingCustomers.map((c) => (
                          <button
                            key={c.phone}
                            type="button"
                            onClick={() => handleSelectQuickCustomer(c)}
                            className="w-full text-left bg-white hover:bg-[#FFF3B0] px-3 py-2.5 rounded-xl border border-[#1D243B] flex items-center justify-between gap-2 transition-colors"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#1D243B] truncate">
                                {c.name}
                              </p>
                              <p className="text-[10px] text-[#5C6970] truncate">
                                {c.phone} • {c.address}
                              </p>
                            </div>
                            <span className="text-[11px] font-bold text-[#187A69] shrink-0">
                              Pilih →
                            </span>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-[#136A5B]">
                        Pelanggan tidak ditemukan. Buat data pelanggan baru di
                        bawah!
                      </p>
                    )}
                  </div>

                  {/* Atau Buat Data Pelanggan Baru */}
                  <form
                    onSubmit={handleProceedNewCustomer}
                    className="bg-white rounded-2xl p-4 doobi-card-sm space-y-2.5"
                  >
                    <p className="text-xs font-bold text-[#1D243B]">
                      Belum Ada? Buat Data Pelanggan Baru
                    </p>
                    <input
                      type="text"
                      placeholder="Nama Pelanggan *"
                      value={walkName}
                      onChange={(e) => setWalkName(e.target.value)}
                      required
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] text-xs focus:outline-none focus:border-[#1D243B]"
                    />
                    <input
                      type="tel"
                      placeholder="No. WhatsApp (cth: 08123456789)"
                      value={walkPhone}
                      onChange={(e) => setWalkPhone(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] text-xs focus:outline-none focus:border-[#1D243B]"
                    />
                    <textarea
                      rows={2}
                      placeholder="Alamat (opsional jika datang ke toko)"
                      value={walkAddress}
                      onChange={(e) => setWalkAddress(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] text-xs resize-none focus:outline-none focus:border-[#1D243B]"
                    />
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-full bg-[#187A69] text-white text-xs font-bold doobi-btn"
                    >
                      Lanjut Pilih Layanan →
                    </button>
                  </form>
                </>
              )}

              {walkStep === 2 && (
                <div className="space-y-3">
                  {/* Ringkasan Pelanggan Terpilih */}
                  <div className="bg-[#D9F4EE] rounded-2xl px-4 py-3 border-[1.5px] border-[#1D243B] flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#1D243B] truncate">
                        {walkName}
                      </p>
                      <p className="text-[11px] text-[#136A5B] truncate">
                        {walkPhone || "Tanpa No. HP"} •{" "}
                        {walkAddress || "Datang ke Toko"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setWalkStep(1)}
                      className="text-[11px] font-bold text-[#1D243B] underline shrink-0"
                    >
                      Ubah
                    </button>
                  </div>

                  {/* Search Layanan */}
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#6B7A75] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Cari layanan (cth: kiloan, satuan, express)..."
                      value={serviceSearch}
                      onChange={(e) => setServiceSearch(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 rounded-full bg-white border-[1.5px] border-[#1D243B] text-xs font-semibold focus:outline-none"
                    />
                  </div>

                  {walkItems.length > 0 && (
                    <div className="bg-[#FFF3B0] rounded-2xl px-4 py-2.5 border border-[#1D243B] flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[#1D243B]">
                        {walkItems.length} layanan sudah dipilih
                      </span>
                      <button
                        type="button"
                        onClick={() => setWalkStep(3)}
                        className="px-3 py-1 rounded-full bg-[#187A69] text-white font-bold text-[11px]"
                      >
                        Lanjut Atur Detail →
                      </button>
                    </div>
                  )}

                  {/* Feed Layanan Vertikal */}
                  <div className="space-y-2.5">
                    {matchingServices.map((s) => {
                      const alreadyIn = walkItems.some(
                        (it) => it.service_id === s.id
                      );
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setWalkServiceId(s.id);
                            setWalkItems((prev) =>
                              prev.some((it) => it.service_id === s.id)
                                ? prev
                                : [
                                    ...prev,
                                    {
                                      service_id: s.id,
                                      name: s.name,
                                      price: s.price,
                                      unit: s.unit,
                                      qty: s.unit === "kg" ? "3" : "1",
                                    },
                                  ]
                            );
                            setWalkStep(3);
                          }}
                          className={`w-full text-left rounded-2xl p-3.5 doobi-card-sm flex items-center justify-between gap-3 transition-colors group ${
                            alreadyIn
                              ? "bg-[#FFF3B0]"
                              : "bg-white hover:bg-[#FFF3B0]"
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <ServiceFlatIcon iconKey={s.icon_key} />
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[#1D243B] truncate">
                                {s.name}
                              </p>
                              <p className="text-xs text-[#5C6970] mt-0.5">
                                {formatRupiah(s.price)} / {s.unit}
                              </p>
                            </div>
                          </div>
                          <span className="px-3 py-1 rounded-full bg-[#D9F4EE] border border-[#1D243B] text-[11px] font-bold text-[#1D243B] shrink-0">
                            {alreadyIn ? "Dipilih ✓" : "+ Pilih"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {walkStep === 3 && (
                <form onSubmit={handleCreateWalkInOrder} className="space-y-3">
                  {/* Ringkasan Pelanggan + Daftar Layanan Terpilih */}
                  <div className="bg-[#D9F4EE] rounded-2xl p-4 border-[1.5px] border-[#1D243B] space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#1D243B] truncate">
                          {walkName}
                        </p>
                        <p className="text-[11px] text-[#136A5B] truncate">
                          {walkPhone || "Tanpa No. HP"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setWalkStep(2)}
                        className="px-2.5 py-1 rounded-full bg-white border border-[#1D243B] text-[11px] font-bold text-[#1D243B] shrink-0"
                      >
                        + Tambah Layanan
                      </button>
                    </div>

                    <div className="space-y-2">
                      {(walkItems.length > 0
                        ? walkItems
                        : (() => {
                            const chosen =
                              services.find((s) => s.id === walkServiceId) ??
                              services[0];
                            return chosen
                              ? [
                                  {
                                    service_id: chosen.id,
                                    name: chosen.name,
                                    price: chosen.price,
                                    unit: chosen.unit,
                                    qty: walkQty,
                                  },
                                ]
                              : [];
                          })()
                      ).map((item) => {
                        const qtyNum = Math.max(
                          0.1,
                          parseDecimalQty(item.qty, 0)
                        );
                        const itemSub = Math.round(item.price * qtyNum);
                        return (
                          <div
                            key={item.service_id}
                            className="bg-white rounded-xl p-3 border border-[#1D243B] space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <div className="min-w-0">
                                <p className="font-bold text-[#1D243B] truncate">
                                  {item.name}
                                </p>
                                <p className="text-[10px] text-[#5C6970]">
                                  {formatRupiah(item.price)}/{item.unit} •
                                  Subtotal:{" "}
                                  <strong className="text-[#187A69]">
                                    {formatRupiah(itemSub)}
                                  </strong>
                                </p>
                              </div>
                              {walkItems.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setWalkItems((prev) =>
                                      prev.filter(
                                        (x) => x.service_id !== item.service_id
                                      )
                                    )
                                  }
                                  title="Hapus layanan"
                                  className="p-1 rounded-lg bg-[#FEE2E2] text-[#991B1B] border border-[#1D243B] shrink-0"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>

                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold text-[#5C6970]">
                                Berat / Jumlah ({item.unit})
                              </span>
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = String(
                                      Math.max(
                                        0.5,
                                        Math.round((qtyNum - 0.5) * 100) / 100
                                      )
                                    );
                                    if (walkItems.length > 0) {
                                      setWalkItems((prev) =>
                                        prev.map((x) =>
                                          x.service_id === item.service_id
                                            ? { ...x, qty: next }
                                            : x
                                        )
                                      );
                                    } else {
                                      setWalkQty(next);
                                    }
                                  }}
                                  className="w-7 h-7 rounded-full bg-[#F8FCFA] border border-[#1D243B] flex items-center justify-center"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  placeholder="0,5"
                                  value={item.qty}
                                  onChange={(e) => {
                                    const next = sanitizeDecimalInput(
                                      e.target.value
                                    );
                                    if (walkItems.length > 0) {
                                      setWalkItems((prev) =>
                                        prev.map((x) =>
                                          x.service_id === item.service_id
                                            ? { ...x, qty: next }
                                            : x
                                        )
                                      );
                                    } else {
                                      setWalkQty(next);
                                    }
                                  }}
                                  required
                                  className="w-16 px-2 py-1 rounded-xl bg-[#F8FCFA] border border-[#1D243B] text-xs font-bold text-center focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = String(
                                      Math.round((qtyNum + 1) * 100) / 100
                                    );
                                    if (walkItems.length > 0) {
                                      setWalkItems((prev) =>
                                        prev.map((x) =>
                                          x.service_id === item.service_id
                                            ? { ...x, qty: next }
                                            : x
                                        )
                                      );
                                    } else {
                                      setWalkQty(next);
                                    }
                                  }}
                                  className="w-7 h-7 rounded-full bg-[#7CE0CE] border border-[#1D243B] flex items-center justify-center"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Metode Penyerahan & Status Bayar */}
                  <div className="bg-white rounded-2xl p-4 clean-card space-y-3">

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

                    <div className="space-y-2 pt-1">
                      <span className="text-xs font-bold text-[#1D243B] block">
                        Opsi Pembayaran
                      </span>
                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            { id: "paid", label: "Lunas" },
                            { id: "dp", label: "DP" },
                            { id: "unpaid", label: "Bayar Nanti" },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setWalkPayOption(opt.id)}
                            className={`py-2 rounded-xl text-xs font-bold border ${
                              walkPayOption === opt.id
                                ? "bg-[#FFF3B0] border-[#1D243B] text-[#1D243B]"
                                : "bg-white border-[#DFECE7] text-[#5C6970]"
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>

                      {walkPayOption === "dp" && (
                        <div className="bg-[#F8FCFA] p-3 rounded-xl border border-[#CFE0D9] space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <label className="font-bold text-[#1D243B]">
                              Nominal DP (Rp)
                            </label>
                            <span className="text-[11px] font-semibold text-[#B45309]">
                              Sisa:{" "}
                              {formatRupiah(
                                Math.max(
                                  0,
                                  walkTotal - (Number(walkDpAmount) || 0)
                                )
                              )}
                            </span>
                          </div>
                          <IdrInput
                            value={walkDpAmount}
                            onValueChange={setWalkDpAmount}
                            placeholder="10.000"
                            required
                            className="rounded-lg bg-white border border-[#1D243B]"
                            inputClassName="text-xs font-bold py-2 pr-3"
                          />
                        </div>
                      )}

                      {walkPayOption !== "unpaid" &&
                        (() => {
                          const matchedCust = customers.find(
                            (c) =>
                              (walkPhone.trim() &&
                                c.phone === walkPhone.trim()) ||
                              c.name.toLowerCase() ===
                                walkName.trim().toLowerCase()
                          );
                          const memberDeposit =
                            matchedCust?.deposit_balance ?? 0;

                          return (
                            <div className="space-y-1.5 pt-1">
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-bold text-[#5C6970]">
                                  Metode Bayar
                                </span>
                                {matchedCust && (
                                  <span className="text-[10px] font-bold text-[#3D2C8D]">
                                    Deposit: {formatRupiah(memberDeposit)}
                                  </span>
                                )}
                              </div>
                              <div className="grid grid-cols-3 gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setWalkPayMethod("cash")}
                                  className={`py-2 rounded-xl text-[11px] font-bold border ${
                                    walkPayMethod === "cash"
                                      ? "bg-[#D9F4EE] border-[#1D243B] text-[#1D243B]"
                                      : "bg-white border-[#DFECE7] text-[#5C6970]"
                                  }`}
                                >
                                  Tunai
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setWalkPayMethod("qris_escrow")
                                  }
                                  className={`py-2 rounded-xl text-[11px] font-bold border ${
                                    walkPayMethod === "qris_escrow"
                                      ? "bg-[#D9F4EE] border-[#1D243B] text-[#1D243B]"
                                      : "bg-white border-[#DFECE7] text-[#5C6970]"
                                  }`}
                                >
                                  QRIS
                                </button>
                                <button
                                  type="button"
                                  disabled={memberDeposit <= 0}
                                  onClick={() => setWalkPayMethod("deposit")}
                                  className={`py-2 rounded-xl text-[11px] font-bold border disabled:opacity-40 ${
                                    walkPayMethod === "deposit"
                                      ? "bg-[#E9E4FF] border-[#1D243B] text-[#3D2C8D]"
                                      : "bg-white border-[#DFECE7] text-[#5C6970]"
                                  }`}
                                >
                                  Deposit
                                </button>
                              </div>
                            </div>
                          );
                        })()}
                    </div>
                  </div>

                  {/* Promo Opsional di Kasir */}
                  <div className="bg-white rounded-2xl p-4 clean-card space-y-2">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-[#1D243B]">
                        Kode Promo (Opsional)
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="Kode promo..."
                          value={walkPromoCode}
                          onChange={(e) => {
                            setWalkPromoCode(e.target.value.toUpperCase());
                            setWalkPromoError(null);
                          }}
                          className="flex-1 px-3 py-2 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] text-xs font-bold uppercase"
                        />
                        <button
                          type="button"
                          disabled={checkingWalkPromo || !walkPromoCode.trim()}
                          onClick={async () => {
                            if (!store || !walkPromoCode.trim()) return;
                            setCheckingWalkPromo(true);
                            setWalkPromoError(null);
                            try {
                              const baseTotal = walkTotal + (walkAppliedPromo?.discount_amount ?? 0);
                              const res = await fetch(
                                `/api/promos/validate?storeId=${encodeURIComponent(
                                  store.id
                                )}&code=${encodeURIComponent(
                                  walkPromoCode.trim()
                                )}&subtotal=${baseTotal}`
                              );
                              const data = await res.json();
                              if (!res.ok) {
                                setWalkAppliedPromo(null);
                                setWalkPromoError(data.error ?? "Kode tidak valid");
                              } else {
                                setWalkAppliedPromo({
                                  code: data.promo.code,
                                  discount_amount: data.discount_amount ?? 0,
                                });
                              }
                            } finally {
                              setCheckingWalkPromo(false);
                            }
                          }}
                          className="px-3.5 py-2 rounded-xl bg-[#187A69] text-white text-xs font-bold disabled:opacity-50"
                        >
                          {checkingWalkPromo ? "..." : "Pakai"}
                        </button>
                      </div>
                      {walkPromoError && (
                        <p className="text-[10px] font-semibold text-red-600">
                          {walkPromoError}
                        </p>
                      )}
                      {walkAppliedPromo && (
                        <p className="text-[10px] font-bold text-[#136A5B]">
                          Promo {walkAppliedPromo.code} aktif: -{formatRupiah(walkAppliedPromo.discount_amount)}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="bg-[#FFF3B0] rounded-2xl p-4 doobi-card flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold text-[#5A5330]">
                        Total Tagihan
                      </p>
                      <p className="font-display text-lg font-bold text-[#1D243B]">
                        {formatRupiah(walkTotal)}
                      </p>
                    </div>
                    <button
                      type="submit"
                      disabled={walkSubmitting}
                      className="px-5 py-2.5 rounded-full bg-[#187A69] text-white text-xs font-bold doobi-btn disabled:opacity-60"
                    >
                      {walkSubmitting ? "Menyimpan..." : "Simpan (-2 Poin)"}
                    </button>
                  </div>
                </form>
              )}
            </section>
          )}

          {activeTab === "pesanan" && (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h1 className="font-display text-xl font-bold text-[#1D243B]">
                  Kelola Pesanan ({filteredOrders.length})
                </h1>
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
                      { id: "unweighed", label: "Perlu Ditimbang" },
                      { id: "ready", label: "Siap/Diantar" },
                      { id: "unpaid", label: "Belum Lunas" },
                      { id: "cancelled", label: "Dibatalkan" },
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
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    {(
                      [
                        { id: "all", label: "Semua" },
                        { id: "today", label: "Hari Ini" },
                        { id: "7d", label: "7 Hari" },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setOrderTimeFilter(t.id)}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                          orderTimeFilter === t.id
                            ? "bg-[#D9F4EE] border-[#1D243B] text-[#136A5B]"
                            : "bg-white border-[#DFECE7] text-[#5C6970]"
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                  <select
                    value={orderSort}
                    onChange={(e) =>
                      setOrderSort(
                        e.target.value as "newest" | "oldest" | "unpaid_first"
                      )
                    }
                    className="px-2.5 py-1 rounded-full bg-white border border-[#CFE0D9] text-[10px] font-bold text-[#1D243B] focus:outline-none"
                  >
                    <option value="newest">Terbaru</option>
                    <option value="oldest">Terlama</option>
                    <option value="unpaid_first">Belum Lunas Dulu</option>
                  </select>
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
                                : (ord.paid_amount ?? 0) > 0
                                ? `DP ${formatRupiah(ord.paid_amount ?? 0)} • Sisa ${formatRupiah(Math.max(0, ord.total_price - (ord.paid_amount ?? 0)))}`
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

                          {(() => {
                            const normalizedStatus: OrderStatus =
                              ord.status === "received" ||
                              ord.status === "washing" ||
                              ord.status === "ironing"
                                ? "washing"
                                : ord.status === "ready" ||
                                  ord.status === "delivering"
                                ? "ready"
                                : ord.status === "completed"
                                ? "completed"
                                : "cancelled";
                            const selectStyle =
                              normalizedStatus === "washing"
                                ? "bg-[#D9F4EE] text-[#136A5B]"
                                : normalizedStatus === "ready"
                                ? "bg-[#C8F3D8] text-[#166534]"
                                : normalizedStatus === "completed"
                                ? "bg-[#B8F2E6] text-[#1D243B]"
                                : "bg-[#FEE2E2] text-[#991B1B]";
                            return (
                              <select
                                value={normalizedStatus}
                                onChange={(e) =>
                                  handleStatusChange(
                                    ord.id,
                                    e.target.value as OrderStatus
                                  )
                                }
                                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border border-[#1D243B] ${selectStyle}`}
                              >
                                <option value="washing">Diproses</option>
                                <option value="ready">
                                  Siap Diambil / Antar
                                </option>
                                <option value="completed">Selesai</option>
                                <option value="cancelled">Dibatalkan</option>
                              </select>
                            );
                          })()}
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
              <div className="flex items-center justify-between gap-2">
                <h1 className="font-display text-xl font-bold text-[#1D243B]">
                  Data Pelanggan ({customers.length})
                </h1>
                <button
                  type="button"
                  onClick={() => setActiveTab("beranda")}
                  className="px-3 py-1.5 rounded-full bg-white text-xs font-bold text-[#1D243B] doobi-btn inline-flex items-center gap-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Beranda</span>
                </button>
              </div>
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
              {financeSection === "menu" ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h1 className="font-display text-xl font-bold text-[#1D243B]">
                        Token & Keuangan
                      </h1>
                      <p className="text-[11px] text-[#5C6970]">
                        Kelola saldo siap ditarik, token poin & pengeluaran.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab("beranda")}
                      className="px-3 py-1.5 rounded-full bg-white text-xs font-bold text-[#1D243B] doobi-btn inline-flex items-center gap-1 shrink-0"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Beranda</span>
                    </button>
                  </div>

                  {/* Feed Menu Keuangan */}
                  <div className="space-y-3">
                    {/* 1. Saldo Siap Ditarik */}
                    <div
                      onClick={() => setFinanceSection("withdraw")}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ")
                          setFinanceSection("withdraw");
                      }}
                      className="bg-[#D9F4EE] rounded-2xl p-4 doobi-card-sm flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <span className="text-[11px] font-bold text-[#136A5B] flex items-center gap-1">
                          <Wallet className="w-3.5 h-3.5" />
                          <span>Saldo Siap Ditarik</span>
                        </span>
                        <p className="font-display text-lg font-bold text-[#1D243B]">
                          {formatRupiah(
                            Math.max(0, store.escrow_balance - settlementBalance)
                          )}
                        </p>
                        <p className="text-[10px] font-semibold text-[#136A5B]">
                          {isProActive ? "Withdraw 0% fee" : "Withdraw 2% fee"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFinanceSection("withdraw");
                        }}
                        title="Tarik Saldo"
                        aria-label="Tarik Saldo"
                        className="w-11 h-11 shrink-0 rounded-xl bg-white border-[1.5px] border-[#1D243B] shadow-[2px_2px_0px_#1D243B] flex items-center justify-center overflow-hidden p-1 active:translate-y-0.5 transition-all"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src="/tarik-saldo-icon.jpg"
                          alt="Tarik Saldo"
                          className="w-full h-full object-contain"
                        />
                      </button>
                    </div>

                    {/* 2. Saldo Settlement H+1 */}
                    <div
                      onClick={() => setFinanceSection("settlement")}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ")
                          setFinanceSection("settlement");
                      }}
                      className="bg-[#E9E4FF] rounded-2xl p-4 doobi-card-sm flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <span className="text-[11px] font-bold text-[#3D2C8D] flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          <span>Saldo Settlement H+1</span>
                        </span>
                        <p className="font-display text-lg font-bold text-[#1D243B]">
                          {formatRupiah(settlementBalance)}
                        </p>
                        <p className="text-[10px] font-semibold text-[#3D2C8D] truncate">
                          {settlementIntents.length > 0
                            ? `${settlementIntents.length} transaksi QRIS dalam kliring H+1`
                            : "Dana QRIS pelanggan dalam proses kliring H+1"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFinanceSection("settlement");
                        }}
                        title="Detail Settlement H+1"
                        aria-label="Detail Settlement H+1"
                        className="w-10 h-10 shrink-0 rounded-xl bg-white border-[1.5px] border-[#1D243B] shadow-[2px_2px_0px_#1D243B] flex items-center justify-center text-[#3D2C8D] active:translate-y-0.5 transition-all"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                    </div>

                    {/* 3. Token Poin */}
                    <div
                      onClick={() => setFinanceSection("topup")}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ")
                          setFinanceSection("topup");
                      }}
                      className="bg-[#FFF3B0] rounded-2xl p-4 doobi-card-sm flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <span className="text-[11px] font-bold text-[#5A5330] flex items-center gap-1">
                          <Coins className="w-3.5 h-3.5" />
                          <span>Token Poin</span>
                        </span>
                        <p className="font-display text-lg font-bold text-[#1D243B]">
                          {store.token_points} Poin
                        </p>
                        <p className="text-[10px] font-semibold text-[#5A5330]">
                          2 poin / trx manual
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFinanceSection("topup");
                        }}
                        title="Top Up Token Poin"
                        aria-label="Top Up Token Poin"
                        className="w-10 h-10 shrink-0 rounded-xl bg-white border-[1.5px] border-[#1D243B] shadow-[2px_2px_0px_#1D243B] flex items-center justify-center text-[#1D243B] active:translate-y-0.5 transition-all"
                      >
                        <Plus className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                </>
              ) : financeSection === "withdraw" ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h1 className="font-display text-lg font-bold text-[#1D243B]">
                        Tarik Saldo Siap Ditarik
                      </h1>
                      <p className="text-[11px] text-[#5C6970]">
                        Cairkan saldo QRIS pelanggan ke rekeningmu.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFinanceSection("menu")}
                      className="px-3 py-1.5 rounded-full bg-white text-xs font-bold text-[#1D243B] doobi-btn inline-flex items-center gap-1 shrink-0"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Kembali</span>
                    </button>
                  </div>

                  {/* Ringkasan Saldo */}
                  {(() => {
                    const readyBal = Math.max(
                      0,
                      store.escrow_balance - settlementBalance
                    );
                    const wdGross = Math.max(0, Math.round(Number(wdAmount) || 0));
                    const feePercent = isProActive
                      ? SAAS_CONFIG.PRO_WITHDRAW_FEE_PERCENT
                      : freeWithdrawFeePercent;
                    const wdFee = Math.round((wdGross * feePercent) / 100);
                    const wdNet = Math.max(0, wdGross - wdFee);
                    const remainingAfter = Math.max(0, readyBal - wdGross);
                    const isOverBalance = wdGross > readyBal;
                    const isBelowMin = wdGross > 0 && wdGross < minWithdrawAmount;

                    return (
                      <>
                        <div className="bg-[#D9F4EE] rounded-2xl p-4 doobi-card-sm flex items-center justify-between">
                          <div>
                            <p className="text-[11px] font-bold text-[#136A5B]">
                              Saldo Siap Ditarik
                            </p>
                            <p className="font-display text-xl font-bold text-[#1D243B]">
                              {formatRupiah(readyBal)}
                            </p>
                          </div>
                          <span className="px-2.5 py-1 rounded-full bg-white border border-[#1D243B] text-[10px] font-bold">
                            {isProActive ? "Fee 0%" : `Fee ${freeWithdrawFeePercent}%`}
                          </span>
                        </div>

                        <form
                          onSubmit={handleWithdraw}
                          className="bg-white rounded-2xl p-4 doobi-card-sm space-y-3 text-xs"
                        >
                          <div className="flex items-center justify-between">
                            <p className="font-bold text-[#1D243B]">
                              Formulir & Kalkulator Pencairan
                            </p>
                            <span className="text-[10px] font-bold text-[#5C6970]">
                              Min. {formatRupiah(minWithdrawAmount)}
                            </span>
                          </div>

                          <div className="space-y-2">
                            <IdrInput
                              value={wdAmount}
                              onValueChange={setWdAmount}
                              placeholder={`Nominal tarik (min. ${minWithdrawAmount.toLocaleString("id-ID")})`}
                              required
                              className="rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] focus-within:border-[#1D243B]"
                              inputClassName="text-xs font-bold py-2 pr-3"
                            />

                            {/* Pilihan Persentase Cepat */}
                            <div className="grid grid-cols-4 gap-1.5">
                              {[
                                { label: "25%", pct: 0.25 },
                                { label: "50%", pct: 0.5 },
                                { label: "75%", pct: 0.75 },
                                { label: "Semua", pct: 1 },
                              ].map((opt) => {
                                const val = Math.floor(readyBal * opt.pct);
                                return (
                                  <button
                                    key={opt.label}
                                    type="button"
                                    disabled={readyBal < minWithdrawAmount}
                                    onClick={() => setWdAmount(String(val))}
                                    className="py-1.5 rounded-xl text-[11px] font-bold border border-[#DFECE7] bg-[#F8FCFA] hover:border-[#1D243B] hover:bg-[#D9F4EE] text-[#1D243B] disabled:opacity-40 transition-colors"
                                  >
                                    {opt.label}
                                  </button>
                                );
                              })}
                            </div>

                            {isOverBalance && (
                              <p className="text-[11px] font-semibold text-[#991B1B]">
                                Nominal melebihi Saldo Siap Ditarik (
                                {formatRupiah(readyBal)}).
                              </p>
                            )}
                            {isBelowMin && (
                              <p className="text-[11px] font-semibold text-[#B45309]">
                                Minimal penarikan adalah {formatRupiah(minWithdrawAmount)}.
                              </p>
                            )}
                          </div>

                          {/* Kalkulator Rincian Transparan */}
                          <div className="bg-[#F8FCFA] rounded-2xl p-3.5 border-[1.5px] border-[#1D243B] space-y-2">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-[#5C6970]">
                                Nominal Penarikan
                              </span>
                              <span className="font-bold text-[#1D243B]">
                                {formatRupiah(wdGross)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-[#5C6970] flex items-center gap-1.5">
                                <span>Biaya Layanan ({feePercent}%)</span>
                                <span
                                  className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold border border-[#1D243B] ${
                                    isProActive
                                      ? "bg-[#C8F3D8] text-[#166534]"
                                      : "bg-[#FFF3B0] text-[#5A5330]"
                                  }`}
                                >
                                  {isProActive ? "Pro 0%" : "Free 2%"}
                                </span>
                              </span>
                              <span className="font-bold text-[#991B1B]">
                                -{formatRupiah(wdFee)}
                              </span>
                            </div>
                            <div className="border-t border-dashed border-[#CFE0D9] pt-2 flex items-center justify-between">
                              <span className="text-xs font-bold text-[#1D243B]">
                                Dana Bersih Diterima
                              </span>
                              <span className="font-display text-base font-bold text-[#187A69]">
                                {formatRupiah(wdNet)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-[10px] text-[#5C6970]">
                              <span>Sisa Saldo Setelah Tarik</span>
                              <span className="font-semibold">
                                {formatRupiah(remainingAfter)}
                              </span>
                            </div>
                          </div>

                          {/* Pilih Rekening Tujuan Tersimpan */}
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <label className="text-[11px] font-bold text-[#1D243B]">
                                Rekening Tujuan Pencairan
                              </label>
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveTab("pengaturan");
                                  setSettingsSection("rekening");
                                }}
                                className="text-[11px] font-bold text-[#187A69] hover:underline"
                              >
                                {store.payout_bank && store.payout_account_number
                                  ? "Ubah Rekening →"
                                  : "Atur Rekening →"}
                              </button>
                            </div>

                            {store.payout_bank &&
                            store.payout_account_number &&
                            store.payout_account_name ? (
                              <>
                                <select
                                  value={wdAccNum || store.payout_account_number}
                                  onChange={(e) => {
                                    if (e.target.value) {
                                      setWdBank(store.payout_bank ?? "");
                                      setWdAccNum(
                                        store.payout_account_number ?? ""
                                      );
                                      setWdAccName(
                                        store.payout_account_name ?? ""
                                      );
                                    }
                                  }}
                                  required
                                  className="w-full px-3 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] font-bold text-[#1D243B] focus:outline-none focus:border-[#1D243B]"
                                >
                                  <option value={store.payout_account_number}>
                                    {store.payout_bank} •{" "}
                                    {store.payout_account_number} (
                                    {store.payout_account_name})
                                  </option>
                                </select>
                                <div className="bg-[#D9F4EE]/60 rounded-xl px-3 py-2 border border-[#CFE0D9] flex items-center justify-between gap-2 text-[11px]">
                                  <div className="min-w-0">
                                    <p className="font-bold text-[#1D243B] truncate">
                                      {store.payout_bank} —{" "}
                                      {store.payout_account_number}
                                    </p>
                                    <p className="text-[#136A5B] truncate">
                                      a.n. {store.payout_account_name}
                                    </p>
                                  </div>
                                  <span className="px-2 py-0.5 rounded-full bg-white border border-[#1D243B] text-[9px] font-bold shrink-0">
                                    Tersimpan
                                  </span>
                                </div>
                              </>
                            ) : (
                              <div className="bg-[#FFF3B0] rounded-xl p-3 border border-[#1D243B] space-y-2 text-[11px]">
                                <p className="font-semibold text-[#5A5330]">
                                  Belum ada rekening pencairan tersimpan. Simpan
                                  rekening di Pengaturan terlebih dahulu.
                                </p>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveTab("pengaturan");
                                    setSettingsSection("rekening");
                                  }}
                                  className="w-full py-2 rounded-full bg-white text-[#1D243B] font-bold doobi-btn"
                                >
                                  Buka Pengaturan Rekening →
                                </button>
                              </div>
                            )}
                          </div>
                          <button
                            type="submit"
                            disabled={
                              wdSubmitting ||
                              !store.payout_bank ||
                              !store.payout_account_number ||
                              !store.payout_account_name ||
                              readyBal < minWithdrawAmount ||
                              wdGross < minWithdrawAmount ||
                              isOverBalance
                            }
                            className="w-full py-2.5 rounded-full bg-[#187A69] text-white font-bold doobi-btn disabled:opacity-50"
                          >
                            {wdSubmitting
                              ? "Memproses..."
                              : wdGross >= minWithdrawAmount && !isOverBalance
                              ? `Ajukan Pencairan (${formatRupiah(wdNet)} Bersih)`
                              : isProActive
                              ? "Ajukan Tarik Saldo (Fee 0%)"
                              : `Ajukan Tarik Saldo (Potongan ${freeWithdrawFeePercent}%)`}
                          </button>
                        </form>
                      </>
                    );
                  })()}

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
                </>
              ) : financeSection === "topup" ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h1 className="font-display text-lg font-bold text-[#1D243B]">
                        Top Up Token Poin
                      </h1>
                      <p className="text-[11px] text-[#5C6970]">
                        Isi token poin untuk transaksi kasir manual.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFinanceSection("menu")}
                      className="px-3 py-1.5 rounded-full bg-white text-xs font-bold text-[#1D243B] doobi-btn inline-flex items-center gap-1 shrink-0"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Kembali</span>
                    </button>
                  </div>

                  {/* Ringkasan Token */}
                  <div className="bg-[#FFF3B0] rounded-2xl p-4 doobi-card-sm flex items-center justify-between">
                    <div>
                      <p className="text-[11px] font-bold text-[#5A5330]">
                        Saldo Token Poin Saat Ini
                      </p>
                      <p className="font-display text-xl font-bold text-[#1D243B]">
                        {store.token_points} Poin
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-white border border-[#1D243B] text-[10px] font-bold">
                      2 Poin / Trx
                    </span>
                  </div>

                  {/* Form Deposit Token Poin */}
                  <div className="bg-white rounded-2xl p-4 doobi-card-sm space-y-3">
                    <p className="text-xs font-bold text-[#1D243B]">
                      Pilih atau Ketik Nominal Deposit
                    </p>
                    <p className="text-[11px] text-[#5C6970]">
                      Min. deposit Rp1.000 = 10 Poin. 1 transaksi kasir manual =
                      2 Poin.
                    </p>
                    <div className="grid grid-cols-4 gap-1.5">
                      {[2000, 5000, 10000, 25000].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setDepositAmount(String(amt))}
                          className={`py-1.5 rounded-xl text-[11px] font-bold border ${
                            Number(depositAmount) === amt
                              ? "bg-[#7CE0CE] border-[#1D243B] text-[#1D243B]"
                              : "bg-[#F8FCFA] border-[#DFECE7] text-[#5C6970]"
                          }`}
                        >
                          {amt / 1000}rb
                        </button>
                      ))}
                    </div>
                    <IdrInput
                      value={depositAmount}
                      onValueChange={setDepositAmount}
                      placeholder="5.000"
                      className="rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] focus-within:border-[#1D243B]"
                      inputClassName="text-xs font-bold py-2 pr-3"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          startSaasQris("token_deposit", Number(depositAmount))
                        }
                        className="py-2.5 px-3 rounded-xl bg-[#7CE0CE] text-[#1D243B] text-xs font-bold doobi-btn"
                      >
                        Bayar QRIS
                      </button>
                      <button
                        type="button"
                        disabled={
                          payingWithBalance ||
                          store.escrow_balance <
                            Math.max(1000, Number(depositAmount) || 0)
                        }
                        onClick={() =>
                          setBalanceConfirmModal({
                            intentType: "token_deposit",
                            amount: Math.max(
                              SAAS_CONFIG.MIN_TOKEN_DEPOSIT_RP,
                              Number(depositAmount) || 0
                            ),
                          })
                        }
                        className="py-2.5 px-3 rounded-xl bg-[#FFF3B0] text-[#1D243B] text-xs font-bold doobi-btn disabled:opacity-50"
                      >
                        {payingWithBalance ? "Memproses..." : "Potong Saldo"}
                      </button>
                    </div>
                    <p className="text-[10px] text-[#5C6970]">
                      Potong Saldo tersedia:{" "}
                      <strong className="text-[#187A69]">
                        {formatRupiah(store.escrow_balance)}
                      </strong>{" "}
                      (Saldo Siap Ditarik / Settlement).
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h1 className="font-display text-lg font-bold text-[#1D243B]">
                        Saldo Settlement H+1
                      </h1>
                      <p className="text-[11px] text-[#5C6970]">
                        Dana QRIS pelanggan dalam masa kliring H+1.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFinanceSection("menu")}
                      className="px-3 py-1.5 rounded-full bg-white text-xs font-bold text-[#1D243B] doobi-btn inline-flex items-center gap-1 shrink-0"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Kembali</span>
                    </button>
                  </div>

                  <div className="bg-[#E9E4FF] rounded-2xl p-4 doobi-card-sm space-y-1">
                    <p className="text-[11px] font-bold text-[#3D2C8D]">
                      Total Dalam Kliring (H+1)
                    </p>
                    <p className="font-display text-2xl font-bold text-[#1D243B]">
                      {formatRupiah(settlementBalance)}
                    </p>
                    <p className="text-[11px] text-[#3D2C8D]">
                      Setiap transaksi QRIS yang lunas hari ini akan otomatis
                      masuk ke <strong>Saldo Siap Ditarik</strong> pada hari
                      berikutnya (H+1 pukul 00:00 WIB).
                    </p>
                  </div>

                  {settlementIntents.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-bold text-[#1D243B]">
                        Transaksi QRIS Dalam Kliring ({settlementIntents.length})
                      </p>
                      {settlementIntents.map((item) => (
                        <div
                          key={item.id}
                          className="bg-white rounded-xl px-3.5 py-2.5 clean-card flex items-center justify-between text-xs"
                        >
                          <div>
                            <p className="font-bold text-[#1D243B]">
                              Pembayaran QRIS
                            </p>
                            <p className="text-[10px] text-[#5C6970]">
                              Masuk siap tarik:{" "}
                              {new Date(item.release_at).toLocaleString(
                                "id-ID",
                                {
                                  day: "numeric",
                                  month: "short",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                }
                              )}
                            </p>
                          </div>
                          <span className="font-bold text-[#3D2C8D]">
                            {formatRupiah(item.base_amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="bg-white rounded-2xl p-4 doobi-card-sm space-y-2 text-xs">
                    <p className="font-bold text-[#1D243B]">
                      Cara Kerja Settlement H+1
                    </p>
                    <ul className="space-y-1.5 text-[11px] text-[#5C6970]">
                      <li>
                        1. Pelanggan membayar via QRIS dan terverifikasi
                        otomatis.
                      </li>
                      <li>
                        2. Dana masuk masa tunggu kliring bank/QRIS selama H+1.
                      </li>
                      <li>
                        3. Setelah selesai, dana otomatis berpindah ke{" "}
                        <strong className="text-[#1D243B]">
                          Saldo Siap Ditarik
                        </strong>
                        .
                      </li>
                    </ul>
                  </div>
                </>
              )}
            </section>
          )}

          {activeTab === "pengeluaran" && (
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h1 className="font-display text-xl font-bold text-[#1D243B]">
                    Pengeluaran Operasional
                  </h1>
                  <p className="text-[11px] text-[#5C6970]">
                    Catat biaya deterjen, pewangi, listrik, dll.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab("beranda")}
                  className="px-3 py-1.5 rounded-full bg-white text-xs font-bold text-[#1D243B] doobi-btn inline-flex items-center gap-1 shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Beranda</span>
                </button>
              </div>

              <div className="bg-[#FFF3B0] rounded-2xl p-4 doobi-card-sm flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-[#5A5330]">
                    Total Pengeluaran Tercatat
                  </p>
                  <p className="font-display text-xl font-bold text-[#1D243B]">
                    {formatRupiah(expenses.reduce((s, e) => s + e.amount, 0))}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-white border border-[#1D243B] text-[10px] font-bold">
                  {expenses.length} Catatan
                </span>
              </div>

              <form
                onSubmit={handleAddExpense}
                className="bg-white rounded-2xl p-4 doobi-card-sm space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-[#1D243B]">
                    {editingExpId
                      ? "Edit Catatan Pengeluaran"
                      : "Tambah Catatan Pengeluaran"}
                  </p>
                  {editingExpId && (
                    <button
                      type="button"
                      onClick={handleCancelEditExpense}
                      className="text-[11px] font-bold text-[#991B1B] hover:underline"
                    >
                      Batal Edit
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  placeholder="Keperluan (cth: Beli Pewangi)"
                  value={expTitle}
                  onChange={(e) => setExpTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] text-xs focus:outline-none focus:border-[#1D243B]"
                />
                <div className="flex gap-2">
                  <IdrInput
                    value={expAmount}
                    onValueChange={setExpAmount}
                    placeholder="50.000"
                    className="flex-1 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] focus-within:border-[#1D243B]"
                    inputClassName="text-xs font-bold py-2 pr-3"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-[#1D243B] text-white text-xs font-bold"
                  >
                    {editingExpId ? "Simpan" : "Tambah"}
                  </button>
                </div>
              </form>

              {expenses.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-[#1D243B]">
                    Riwayat Pengeluaran
                  </p>
                  {expenses.map((exp) => (
                    <div
                      key={exp.id}
                      className="bg-white rounded-xl px-3.5 py-2.5 clean-card flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-[#1D243B] truncate">
                          {exp.title}
                        </p>
                        <p className="text-[10px] text-[#5C6970]">
                          {new Date(exp.created_at).toLocaleDateString("id-ID", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-bold text-[#991B1B]">
                          -{formatRupiah(exp.amount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleStartEditExpense(exp)}
                          title="Edit pengeluaran"
                          aria-label="Edit pengeluaran"
                          className="p-1.5 rounded-lg bg-[#FFF3B0] border border-[#1D243B] text-[#1D243B]"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteExpense(exp.id)}
                          title="Hapus pengeluaran"
                          aria-label="Hapus pengeluaran"
                          className="p-1.5 rounded-lg bg-[#FEE2E2] border border-[#1D243B] text-[#991B1B]"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {activeTab === "deposit_member" && (
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h1 className="font-display text-xl font-bold text-[#1D243B]">
                    Deposit Member
                  </h1>
                  <p className="text-[11px] text-[#5C6970]">
                    Kelola saldo titipan & langganan bulanan member.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab("beranda")}
                  className="px-3 py-1.5 rounded-full bg-white text-xs font-bold text-[#1D243B] doobi-btn inline-flex items-center gap-1 shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Beranda</span>
                </button>
              </div>

              <div className="bg-[#E9E4FF] rounded-2xl p-4 doobi-card-sm flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-[#3D2C8D]">
                    Total Saldo Deposit Member
                  </p>
                  <p className="font-display text-xl font-bold text-[#1D243B]">
                    {formatRupiah(
                      customers.reduce(
                        (s, c) => s + (c.deposit_balance ?? 0),
                        0
                      )
                    )}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-white border border-[#1D243B] text-[10px] font-bold">
                  {customers.length} Member
                </span>
              </div>

              {customers.length === 0 ? (
                <div className="bg-white rounded-2xl p-5 clean-card text-xs text-[#5C6970] text-center">
                  Belum ada member terdaftar. Data member otomatis tersimpan
                  saat pelanggan memesan via Link-in-Bio atau kasir.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {customers.map((c) => (
                    <div
                      key={c.id ?? c.phone}
                      className="bg-white rounded-2xl p-4 doobi-card-sm flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#1D243B] truncate">
                          {c.name}
                        </p>
                        <p className="text-xs text-[#188B77] font-semibold">
                          {c.phone.startsWith("OFFLINE-")
                            ? "Pelanggan Offline"
                            : c.phone}
                        </p>
                        <p className="text-[11px] text-[#5C6970] truncate">
                          {c.address}
                        </p>
                      </div>
                      <div className="text-right shrink-0 space-y-1.5">
                        <div>
                          <p className="text-[10px] text-[#5C6970]">Deposit</p>
                          <p className="font-display text-sm font-bold text-[#3D2C8D]">
                            {formatRupiah(c.deposit_balance ?? 0)}
                          </p>
                        </div>
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setHistoryCustomer(c);
                              setOpsModal("deposit_history");
                            }}
                            className="px-2.5 py-1 rounded-full bg-[#E9E4FF] border border-[#1D243B] text-[10px] font-bold text-[#3D2C8D]"
                          >
                            Riwayat
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDepositModalCustomer(c);
                              setDepositMemberAmount("50000");
                            }}
                            className="px-2.5 py-1 rounded-full bg-[#FFF3B0] border border-[#1D243B] text-[10px] font-bold text-[#1D243B]"
                          >
                            + Isi Deposit
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {activeTab === "pengaturan" && (
            <section className="space-y-3">
              {settingsSection === "menu" ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h1 className="font-display text-xl font-bold text-[#1D243B]">
                        Pengaturan
                      </h1>
                      <p className="text-[11px] text-[#5C6970]">
                        Kelola profil toko, link bio, ongkir & akun.
                      </p>
                    </div>
                  </div>

                  {/* Ringkasan Akun & Toko */}
                  <div className="bg-white rounded-2xl p-4 doobi-card flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-2xl bg-[#D9F4EE] border-[1.5px] border-[#1D243B] flex items-center justify-center shrink-0">
                        <Store className="w-5 h-5 text-[#187A69]" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#1D243B] truncate">
                          {store.name}
                        </p>
                        <p className="text-[11px] text-[#5C6970] truncate">
                          {ownerEmail ?? store.owner_email}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full border border-[#1D243B] text-[10px] font-bold shrink-0 ${
                        isProActive ? "bg-[#FFF3B0]" : "bg-[#D9F4EE]"
                      }`}
                    >
                      {isProActive ? "Pro 99k" : "Mode Free"}
                    </span>
                  </div>

                  {/* Feed Menu Pengaturan */}
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => setSettingsSection("toko")}
                      className="w-full bg-white rounded-2xl p-3.5 doobi-card-sm flex items-center justify-between gap-3 text-left hover:bg-[#F8FCFA]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#D9F4EE] border border-[#1D243B] flex items-center justify-center shrink-0">
                          <Store className="w-4 h-4 text-[#187A69]" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#1D243B]">
                            Identitas & Profil Toko
                          </p>
                          <p className="text-[11px] text-[#5C6970] truncate">
                            Nama laundry & slug Link-in-Bio (/{store.slug})
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#5C6970] shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setSettingsSection("link_bio")}
                      className="w-full bg-white rounded-2xl p-3.5 doobi-card-sm flex items-center justify-between gap-3 text-left hover:bg-[#F8FCFA]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#FFF3B0] border border-[#1D243B] flex items-center justify-center shrink-0">
                          <QrCode className="w-4 h-4 text-[#1D243B]" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#1D243B]">
                            Link-in-Bio & QR Code Toko
                          </p>
                          <p className="text-[11px] text-[#5C6970] truncate">
                            Salin tautan pelanggan, unduh QR & pratinjau toko
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#5C6970] shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setSettingsSection("ongkir")}
                      className="w-full bg-white rounded-2xl p-3.5 doobi-card-sm flex items-center justify-between gap-3 text-left hover:bg-[#F8FCFA]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#E9E4FF] border border-[#1D243B] flex items-center justify-center shrink-0">
                          <MapPin className="w-4 h-4 text-[#3D2C8D]" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#1D243B]">
                            Ongkos Kirim & Google Maps
                          </p>
                          <p className="text-[11px] text-[#5C6970] truncate">
                            Tarif antar-jemput, gratis ongkir & lokasi toko
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#5C6970] shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setSettingsSection("laporan")}
                      className="w-full bg-white rounded-2xl p-3.5 doobi-card-sm flex items-center justify-between gap-3 text-left hover:bg-[#F8FCFA]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#D9F4EE] border border-[#1D243B] flex items-center justify-center shrink-0">
                          <BarChart3 className="w-4 h-4 text-[#187A69]" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#1D243B]">
                            Laporan Keuangan
                          </p>
                          <p className="text-[11px] text-[#5C6970] truncate">
                            Rekap omzet, kas masuk, pengeluaran & laba bersih
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#5C6970] shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setSettingsSection("rekening")}
                      className="w-full bg-white rounded-2xl p-3.5 doobi-card-sm flex items-center justify-between gap-3 text-left hover:bg-[#F8FCFA]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#FFF3B0] border border-[#1D243B] flex items-center justify-center shrink-0">
                          <Landmark className="w-4 h-4 text-[#1D243B]" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#1D243B]">
                            Rekening Pencairan
                          </p>
                          <p className="text-[11px] text-[#5C6970] truncate">
                            {store.payout_bank && store.payout_account_number
                              ? `${store.payout_bank} • ${store.payout_account_number}`
                              : "Atur bank / e-wallet untuk tarik saldo"}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#5C6970] shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setSettingsSection("paket")}
                      className="w-full bg-white rounded-2xl p-3.5 doobi-card-sm flex items-center justify-between gap-3 text-left hover:bg-[#F8FCFA]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#FFF3B0] border border-[#1D243B] flex items-center justify-center shrink-0">
                          <Crown className="w-4 h-4 text-[#B45309]" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#1D243B]">
                            Paket Langganan & Upgrade Pro
                          </p>
                          <p className="text-[11px] text-[#5C6970] truncate">
                            {isProActive
                              ? "Mode Langganan Pro Aktif (Fee 0%)"
                              : "Mode Free (Fee 2%) — Upgrade Pro Rp99rb/bln"}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#5C6970] shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setNtfyModalOpen(true)}
                      className="w-full bg-white rounded-2xl p-3.5 doobi-card-sm flex items-center justify-between gap-3 text-left hover:bg-[#F8FCFA]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#D9F4EE] border border-[#1D243B] flex items-center justify-center shrink-0">
                          <Smartphone className="w-4 h-4 text-[#187A69]" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#1D243B]">
                            Notifikasi HP Android (ntfy)
                          </p>
                          <p className="text-[11px] text-[#5C6970] truncate">
                            Install &amp; hubungkan notif otomatis ke HP
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#5C6970] shrink-0" />
                    </button>

                    <Link
                      href={`/${store.slug}`}
                      target="_blank"
                      className="w-full bg-[#D9F4EE] rounded-2xl p-3.5 doobi-card-sm flex items-center justify-between gap-3 text-left"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-white border border-[#1D243B] flex items-center justify-center shrink-0">
                          <ExternalLink className="w-4 h-4 text-[#187A69]" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#1D243B]">
                            Lihat Halaman Pelanggan
                          </p>
                          <p className="text-[11px] text-[#136A5B] truncate">
                            Buka tampilan Link-in-Bio toko kamu
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#136A5B] shrink-0" />
                    </Link>
                  </div>

                  {/* Tombol Keluar Akun */}
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full py-3 rounded-2xl bg-[#FEE2E2] text-[#991B1B] text-xs font-bold doobi-btn inline-flex items-center justify-center gap-2 mt-2"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Keluar dari Akun</span>
                  </button>
                </>
              ) : settingsSection === "link_bio" ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <h1 className="font-display text-lg font-bold text-[#1D243B]">
                      Link-in-Bio & QR Code
                    </h1>
                    <button
                      type="button"
                      onClick={() => setSettingsSection("menu")}
                      className="px-3 py-1.5 rounded-full bg-white text-xs font-bold text-[#1D243B] doobi-btn inline-flex items-center gap-1"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Kembali</span>
                    </button>
                  </div>

                  <div className="bg-white rounded-2xl p-4 doobi-card space-y-2.5">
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
                  </div>
                </>
              ) : settingsSection === "toko" ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <h1 className="font-display text-lg font-bold text-[#1D243B]">
                      Identitas & Profil Toko
                    </h1>
                    <button
                      type="button"
                      onClick={() => setSettingsSection("menu")}
                      className="px-3 py-1.5 rounded-full bg-white text-xs font-bold text-[#1D243B] doobi-btn inline-flex items-center gap-1"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Kembali</span>
                    </button>
                  </div>

                  <form
                    onSubmit={handleSaveStoreConfig}
                    className="bg-white rounded-2xl p-4 doobi-card-sm space-y-2.5 text-xs"
                  >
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
                        Akun Google Owner
                      </label>
                      <p className="font-semibold text-[#187A69]">
                        {ownerEmail ?? store.owner_email}
                      </p>
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-full bg-[#FFF3B0] text-[#1D243B] font-bold doobi-btn"
                    >
                      Simpan Identitas Toko
                    </button>
                  </form>
                </>
              ) : settingsSection === "ongkir" ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <h1 className="font-display text-lg font-bold text-[#1D243B]">
                      Ongkir & Google Maps
                    </h1>
                    <button
                      type="button"
                      onClick={() => setSettingsSection("menu")}
                      className="px-3 py-1.5 rounded-full bg-white text-xs font-bold text-[#1D243B] doobi-btn inline-flex items-center gap-1"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Kembali</span>
                    </button>
                  </div>

                  <form
                    onSubmit={handleSaveStoreConfig}
                    className="bg-white rounded-2xl p-4 doobi-card-sm space-y-2.5 text-xs"
                  >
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
                          Ongkos Antar-Jemput
                        </label>
                        <IdrInput
                          value={store.delivery_fee ?? 0}
                          onValueChange={(raw) =>
                            setStore({
                              ...store,
                              delivery_fee: Number(raw) || 0,
                            })
                          }
                          className="rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] focus-within:border-[#1D243B]"
                          inputClassName="text-xs font-bold py-2 pr-3"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] text-[#5C6970]">
                          Gratis Ongkir Min.
                        </label>
                        <IdrInput
                          value={store.free_delivery_min ?? 0}
                          onValueChange={(raw) =>
                            setStore({
                              ...store,
                              free_delivery_min: Number(raw) || 0,
                            })
                          }
                          className="rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] focus-within:border-[#1D243B]"
                          inputClassName="text-xs font-bold py-2 pr-3"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <div className="space-y-1">
                        <label className="text-[11px] text-[#5C6970]">
                          Jam Buka
                        </label>
                        <input
                          type="time"
                          value={store.open_hour ?? "08:00"}
                          onChange={(e) =>
                            setStore({ ...store, open_hour: e.target.value })
                          }
                          className="w-full px-2.5 py-2 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] text-xs font-bold"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] text-[#5C6970]">
                          Jam Tutup
                        </label>
                        <input
                          type="time"
                          value={store.close_hour ?? "21:00"}
                          onChange={(e) =>
                            setStore({ ...store, close_hour: e.target.value })
                          }
                          className="w-full px-2.5 py-2 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] text-xs font-bold"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] text-[#5C6970]">
                          Status Toko
                        </label>
                        <select
                          value={
                            store.is_open_override === true
                              ? "open"
                              : store.is_open_override === false
                              ? "closed"
                              : "auto"
                          }
                          onChange={(e) =>
                            setStore({
                              ...store,
                              is_open_override:
                                e.target.value === "open"
                                  ? true
                                  : e.target.value === "closed"
                                  ? false
                                  : null,
                            })
                          }
                          className="w-full px-2 py-2 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] text-xs font-bold"
                        >
                          <option value="auto">Otomatis</option>
                          <option value="open">Buka</option>
                          <option value="closed">Tutup</option>
                        </select>
                      </div>
                    </div>
                    {/* Slot Jadwal Antar Jemput Dinamis */}
                    <div className="space-y-2 pt-2 border-t border-[#EFF5F2]">
                      <label className="text-[11px] font-bold text-[#1D243B]">
                        Slot Jadwal Antar-Jemput (Tampil di Link-in-Bio)
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          store.pickup_schedules ?? [
                            "Secepatnya (Hari Ini)",
                            "Pagi (08:00 - 11:00)",
                            "Siang (12:00 - 15:00)",
                            "Sore (16:00 - 19:00)",
                          ]
                        ).map((slot, idx) => (
                          <span
                            key={`${slot}-${idx}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#D9F4EE] border border-[#136A5B]/30 text-[11px] font-bold text-[#136A5B]"
                          >
                            {slot}
                            <button
                              type="button"
                              onClick={() => {
                                const current = store.pickup_schedules ?? [
                                  "Secepatnya (Hari Ini)",
                                  "Pagi (08:00 - 11:00)",
                                  "Siang (12:00 - 15:00)",
                                  "Sore (16:00 - 19:00)",
                                ];
                                if (current.length <= 1) return;
                                setStore({
                                  ...store,
                                  pickup_schedules: current.filter(
                                    (_, i) => i !== idx
                                  ),
                                });
                              }}
                              className="text-[#991B1B] font-bold ml-0.5"
                              title="Hapus slot"
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          placeholder="Tambah slot, misal: Malam (19:00 - 21:00)"
                          value={newScheduleSlot}
                          onChange={(e) => setNewScheduleSlot(e.target.value)}
                          className="flex-1 px-3 py-1.5 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const val = newScheduleSlot.trim();
                            if (!val) return;
                            const current = store.pickup_schedules ?? [
                              "Secepatnya (Hari Ini)",
                              "Pagi (08:00 - 11:00)",
                              "Siang (12:00 - 15:00)",
                              "Sore (16:00 - 19:00)",
                            ];
                            if (!current.includes(val)) {
                              setStore({
                                ...store,
                                pickup_schedules: [...current, val],
                              });
                            }
                            setNewScheduleSlot("");
                          }}
                          className="px-3 py-1.5 rounded-xl bg-[#187A69] text-white text-xs font-bold shrink-0"
                        >
                          + Tambah
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-full bg-[#FFF3B0] text-[#1D243B] font-bold doobi-btn"
                    >
                      Simpan Ongkir, Jam &amp; Lokasi
                    </button>
                  </form>
                </>
              ) : settingsSection === "rekening" ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h1 className="font-display text-lg font-bold text-[#1D243B]">
                        Rekening Pencairan
                      </h1>
                      <p className="text-[11px] text-[#5C6970]">
                        Simpan rekening bank atau e-wallet untuk tarik saldo.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSettingsSection("menu")}
                      className="px-3 py-1.5 rounded-full bg-white text-xs font-bold text-[#1D243B] doobi-btn inline-flex items-center gap-1 shrink-0"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Kembali</span>
                    </button>
                  </div>

                  <form
                    onSubmit={handleSaveStoreConfig}
                    className="bg-white rounded-2xl p-4 doobi-card-sm space-y-3 text-xs"
                  >
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[#5C6970]">
                        Pilih Bank / e-Wallet
                      </label>
                      <select
                        value={store.payout_bank ?? ""}
                        onChange={(e) =>
                          setStore({ ...store, payout_bank: e.target.value })
                        }
                        required
                        className="w-full px-3 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] font-semibold focus:outline-none focus:border-[#1D243B]"
                      >
                        <option value="">-- Pilih Bank / e-Wallet --</option>
                        {INDONESIAN_BANKS.map((bank) => (
                          <option key={bank} value={bank}>
                            {bank}
                          </option>
                        ))}
                        {store.payout_bank &&
                          !(INDONESIAN_BANKS as readonly string[]).includes(
                            store.payout_bank
                          ) && (
                            <option value={store.payout_bank}>
                              {store.payout_bank}
                            </option>
                          )}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[#5C6970]">
                        Nomor Rekening / No. HP e-Wallet
                      </label>
                      <input
                        type="text"
                        placeholder="cth: 1234567890"
                        value={store.payout_account_number ?? ""}
                        onChange={(e) =>
                          setStore({
                            ...store,
                            payout_account_number: e.target.value,
                          })
                        }
                        required
                        className="w-full px-3 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] font-semibold focus:outline-none focus:border-[#1D243B]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[#5C6970]">
                        Atas Nama Pemilik Rekening
                      </label>
                      <input
                        type="text"
                        placeholder="Sesuai buku tabungan / akun e-wallet"
                        value={store.payout_account_name ?? ""}
                        onChange={(e) =>
                          setStore({
                            ...store,
                            payout_account_name: e.target.value,
                          })
                        }
                        required
                        className="w-full px-3 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] font-semibold focus:outline-none focus:border-[#1D243B]"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-full bg-[#FFF3B0] text-[#1D243B] font-bold doobi-btn"
                    >
                      Simpan Rekening Pencairan
                    </button>
                  </form>
                </>
              ) : settingsSection === "paket" ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h1 className="font-display text-lg font-bold text-[#1D243B]">
                        Paket Langganan
                      </h1>
                      <p className="text-[11px] text-[#5C6970]">
                        Kelola paket aktif & upgrade ke Mode Pro.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSettingsSection("menu")}
                      className="px-3 py-1.5 rounded-full bg-white text-xs font-bold text-[#1D243B] doobi-btn inline-flex items-center gap-1 shrink-0"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Kembali</span>
                    </button>
                  </div>

                  {/* Paket Aktif Saat Ini */}
                  <div className="bg-[#FFF3B0] rounded-2xl p-4 doobi-card space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-bold text-[#5A5330]">
                          Paket Aktif Saat Ini
                        </p>
                        <p className="font-display text-lg font-bold text-[#1D243B]">
                          {isProActive ? "Mode Langganan Pro" : "Mode Free"}
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-white border border-[#1D243B] text-[11px] font-bold shrink-0">
                        {isProActive ? "Fee Withdraw 0%" : "Fee Withdraw 2%"}
                      </span>
                    </div>
                    {isProActive && store.plan_expires_at && (
                      <p className="text-[11px] font-semibold text-[#5A5330]">
                        Aktif hingga:{" "}
                        {new Date(store.plan_expires_at).toLocaleDateString(
                          "id-ID",
                          { day: "numeric", month: "long", year: "numeric" }
                        )}
                      </p>
                    )}
                    {!isProActive && (
                      <div className="space-y-2">
                        <button
                          type="button"
                          onClick={() => startSaasQris("subscription")}
                          className="w-full py-2.5 rounded-full bg-[#187A69] text-white text-xs font-bold doobi-btn"
                        >
                          Upgrade eCuci Pro Rp99k/bln (QRIS)
                        </button>
                        <button
                          type="button"
                          disabled={
                            payingWithBalance ||
                            store.escrow_balance < SAAS_CONFIG.PRO_PRICE
                          }
                          onClick={() =>
                            setBalanceConfirmModal({
                              intentType: "subscription",
                              amount: SAAS_CONFIG.PRO_PRICE,
                            })
                          }
                          className="w-full py-2.5 rounded-full bg-white text-[#1D243B] text-xs font-bold doobi-btn disabled:opacity-50"
                        >
                          {payingWithBalance
                            ? "Memproses..."
                            : `Potong Saldo (${formatRupiah(
                                store.escrow_balance
                              )})`}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Perbandingan Benefit */}
                  <div className="bg-white rounded-2xl p-4 doobi-card-sm space-y-2.5 text-xs">
                    <p className="font-bold text-[#1D243B]">
                      Keuntungan Paket Pro (Rp99.000 / bulan)
                    </p>
                    <ul className="space-y-1.5 text-[11px] text-[#5C6970]">
                      <li className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-[#187A69] shrink-0" />
                        <span>
                          <strong className="text-[#1D243B]">
                            Bebas Biaya Penarikan (0% Fee)
                          </strong>{" "}
                          untuk setiap pencairan saldo.
                        </span>
                      </li>
                      <li className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-[#187A69] shrink-0" />
                        <span>
                          <strong className="text-[#1D243B]">
                            Bonus 1.000 Token Poin
                          </strong>{" "}
                          otomatis masuk untuk transaksi kasir manual.
                        </span>
                      </li>
                      <li className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-[#187A69] shrink-0" />
                        <span>
                          <strong className="text-[#1D243B]">
                            Badge Pro 99k
                          </strong>{" "}
                          dan dukungan prioritas tim eCuci.
                        </span>
                      </li>
                    </ul>
                  </div>
                </>
              ) : (
                (() => {
                  const now = new Date();
                  const startOfToday = new Date(
                    now.getFullYear(),
                    now.getMonth(),
                    now.getDate()
                  ).getTime();
                  const endOfToday = startOfToday + 86400000 - 1;
                  const startOf7d = startOfToday - 6 * 86400000;
                  const startOfMonth = new Date(
                    now.getFullYear(),
                    now.getMonth(),
                    1
                  ).getTime();

                  const customStart = reportStartDate
                    ? new Date(`${reportStartDate}T00:00:00`).getTime()
                    : 0;
                  const customEnd = reportEndDate
                    ? new Date(`${reportEndDate}T23:59:59`).getTime()
                    : Number.MAX_SAFE_INTEGER;

                  const inPeriod = (iso: string) => {
                    if (reportPeriod === "all") return true;
                    const t = new Date(iso).getTime();
                    if (reportPeriod === "today") return t >= startOfToday;
                    if (reportPeriod === "7d") return t >= startOf7d;
                    if (reportPeriod === "custom") {
                      return t >= customStart && t <= customEnd;
                    }
                    return t >= startOfMonth;
                  };

                  // Pembanding periode sebelumnya untuk Growth Indicator
                  const prevRange: [number, number] | null = (() => {
                    if (reportPeriod === "today") {
                      return [startOfToday - 86400000, startOfToday - 1];
                    }
                    if (reportPeriod === "7d") {
                      return [startOf7d - 7 * 86400000, startOf7d - 1];
                    }
                    if (reportPeriod === "month") {
                      const prevStart = new Date(
                        now.getFullYear(),
                        now.getMonth() - 1,
                        1
                      ).getTime();
                      return [prevStart, startOfMonth - 1];
                    }
                    if (
                      reportPeriod === "custom" &&
                      reportStartDate &&
                      reportEndDate &&
                      customEnd >= customStart
                    ) {
                      const span = customEnd - customStart + 1;
                      return [customStart - span, customStart - 1];
                    }
                    return null;
                  })();

                  const inPrevPeriod = (iso: string) => {
                    if (!prevRange) return false;
                    const t = new Date(iso).getTime();
                    return t >= prevRange[0] && t <= prevRange[1];
                  };

                  const periodOrders = orders.filter(
                    (o) => o.status !== "cancelled" && inPeriod(o.created_at)
                  );
                  const prevOrders = orders.filter(
                    (o) =>
                      o.status !== "cancelled" && inPrevPeriod(o.created_at)
                  );
                  const cancelledCount = orders.filter(
                    (o) => o.status === "cancelled" && inPeriod(o.created_at)
                  ).length;
                  const periodExpenses = expenses.filter((e) =>
                    inPeriod(e.created_at)
                  );
                  const periodWithdrawals = withdrawals.filter(
                    (w) => w.status === "completed" && inPeriod(w.created_at)
                  );

                  const grossRevenue = periodOrders.reduce(
                    (s, o) => s + o.total_price,
                    0
                  );
                  const prevRevenue = prevOrders.reduce(
                    (s, o) => s + o.total_price,
                    0
                  );
                  const revenueGrowthPct =
                    prevRange && prevRevenue > 0
                      ? Math.round(
                          ((grossRevenue - prevRevenue) / prevRevenue) * 100
                        )
                      : null;

                  const collectedCash = periodOrders.reduce((s, o) => {
                    if (o.payment_status === "paid") return s + o.total_price;
                    return s + Math.min(o.total_price, o.paid_amount ?? 0);
                  }, 0);
                  const receivables = Math.max(0, grossRevenue - collectedCash);
                  const totalExpense = periodExpenses.reduce(
                    (s, e) => s + e.amount,
                    0
                  );
                  const netProfit = collectedCash - totalExpense;
                  const profitMarginPct =
                    collectedCash > 0
                      ? Math.round((netProfit / collectedCash) * 100)
                      : 0;
                  const avgOrderValue =
                    periodOrders.length > 0
                      ? Math.round(grossRevenue / periodOrders.length)
                      : 0;
                  const withdrawnNet = periodWithdrawals.reduce(
                    (s, w) => s + w.net_amount,
                    0
                  );

                  const cashOrders = periodOrders.filter(
                    (o) => o.payment_method === "cash"
                  );
                  const qrisOrders = periodOrders.filter(
                    (o) => o.payment_method === "qris_escrow"
                  );
                  const cashTotal = cashOrders.reduce(
                    (s, o) =>
                      s +
                      (o.payment_status === "paid"
                        ? o.total_price
                        : Math.min(o.total_price, o.paid_amount ?? 0)),
                    0
                  );
                  const qrisTotal = qrisOrders.reduce(
                    (s, o) =>
                      s + (o.payment_status === "paid" ? o.total_price : 0),
                    0
                  );

                  const onlineCount = periodOrders.filter(
                    (o) => o.order_source === "online"
                  ).length;
                  const manualCount = periodOrders.filter(
                    (o) => o.order_source === "manual"
                  ).length;
                  const pickupCount = periodOrders.filter(
                    (o) => o.pickup_type === "pickup_delivery"
                  ).length;
                  const dropOffCount = periodOrders.filter(
                    (o) => o.pickup_type === "drop_off"
                  ).length;
                  const activeProcessingCount = periodOrders.filter(
                    (o) => o.status !== "completed"
                  ).length;

                  const totalKg = periodOrders
                    .filter((o) => o.unit === "kg")
                    .reduce((s, o) => s + Number(o.quantity || 0), 0);
                  const totalItemPaket = periodOrders
                    .filter((o) => o.unit !== "kg")
                    .reduce((s, o) => s + Number(o.quantity || 0), 0);

                  // Daftar Piutang (Belum Lunas / DP)
                  const unpaidOrders = periodOrders
                    .map((o) => {
                      const paid =
                        o.payment_status === "paid"
                          ? o.total_price
                          : Math.min(o.total_price, o.paid_amount ?? 0);
                      const remaining = Math.max(0, o.total_price - paid);
                      return { order: o, remaining };
                    })
                    .filter((x) => x.remaining > 0);

                  // Data Grafik Batang Tren Harian (7 hari terakhir dalam konteks periode)
                  const chartEndMs =
                    reportPeriod === "custom" && reportEndDate
                      ? Math.min(endOfToday, customEnd)
                      : endOfToday;
                  const chartDays = Array.from({ length: 7 }, (_, i) => {
                    const dayStart =
                      new Date(
                        new Date(chartEndMs).getFullYear(),
                        new Date(chartEndMs).getMonth(),
                        new Date(chartEndMs).getDate()
                      ).getTime() -
                      (6 - i) * 86400000;
                    const dayEnd = dayStart + 86400000 - 1;
                    const dayOrders = orders.filter((o) => {
                      if (o.status === "cancelled") return false;
                      const t = new Date(o.created_at).getTime();
                      return t >= dayStart && t <= dayEnd;
                    });
                    const income = dayOrders.reduce((s, o) => {
                      if (o.payment_status === "paid") return s + o.total_price;
                      return s + Math.min(o.total_price, o.paid_amount ?? 0);
                    }, 0);
                    const expense = expenses
                      .filter((e) => {
                        const t = new Date(e.created_at).getTime();
                        return t >= dayStart && t <= dayEnd;
                      })
                      .reduce((s, e) => s + e.amount, 0);
                    const d = new Date(dayStart);
                    return {
                      label: d.toLocaleDateString("id-ID", { weekday: "short" }),
                      dateLabel: d.toLocaleDateString("id-ID", {
                        day: "numeric",
                        month: "short",
                      }),
                      income,
                      expense,
                    };
                  });
                  const maxChartVal = Math.max(
                    1,
                    ...chartDays.flatMap((d) => [d.income, d.expense])
                  );

                  // Proporsi Metode Pembayaran
                  const totalPayMix = cashTotal + qrisTotal + receivables;
                  const cashPct =
                    totalPayMix > 0
                      ? Math.round((cashTotal / totalPayMix) * 100)
                      : 0;
                  const qrisPct =
                    totalPayMix > 0
                      ? Math.round((qrisTotal / totalPayMix) * 100)
                      : 0;
                  const debtPct = Math.max(0, 100 - cashPct - qrisPct);

                  const svcMap = new Map<
                    string,
                    { count: number; total: number }
                  >();
                  for (const o of periodOrders) {
                    const prev = svcMap.get(o.service_name) ?? {
                      count: 0,
                      total: 0,
                    };
                    svcMap.set(o.service_name, {
                      count: prev.count + 1,
                      total: prev.total + o.total_price,
                    });
                  }
                  const topServices = Array.from(svcMap.entries())
                    .sort((a, b) => b[1].total - a[1].total)
                    .slice(0, 5);

                  const periodLabel =
                    reportPeriod === "today"
                      ? "Hari Ini"
                      : reportPeriod === "7d"
                      ? "7 Hari Terakhir"
                      : reportPeriod === "month"
                      ? "Bulan Ini"
                      : reportPeriod === "custom"
                      ? `${reportStartDate || "..."} s/d ${
                          reportEndDate || "..."
                        }`
                      : "Semua Waktu";

                  const handleCopyReport = async () => {
                    const text = [
                      `📊 *LAPORAN KEUANGAN — ${store.name.toUpperCase()}*`,
                      `Periode: ${periodLabel}`,
                      `--------------------------------`,
                      `• Total Pesanan: ${periodOrders.length} order${
                        cancelledCount > 0 ? ` (${cancelledCount} batal)` : ""
                      }`,
                      `• Omzet Kotor: ${formatRupiah(grossRevenue)}`,
                      `• Kas Masuk (Lunas + DP): ${formatRupiah(collectedCash)}`,
                      `• Piutang (Belum Lunas): ${formatRupiah(receivables)}`,
                      `• Pengeluaran: ${formatRupiah(totalExpense)}`,
                      `• *Laba Bersih Estimasi: ${formatRupiah(
                        netProfit
                      )}* (Margin ${profitMarginPct}%)`,
                      `--------------------------------`,
                      `Metode Bayar: Tunai ${formatRupiah(
                        cashTotal
                      )} | QRIS ${formatRupiah(qrisTotal)}`,
                      `Dicairkan ke Rekening: ${formatRupiah(withdrawnNet)}`,
                    ].join("\n");
                    try {
                      await navigator.clipboard.writeText(text);
                      showToast("Rekapan laporan disalin!");
                    } catch {
                      showToast("Gagal menyalin laporan.");
                    }
                  };

                  const handleDownloadCsv = () => {
                    const rows = [
                      ["Ringkasan Laporan Keuangan", store.name],
                      ["Periode", periodLabel],
                      ["Total Pesanan Valid", String(periodOrders.length)],
                      ["Pesanan Dibatalkan", String(cancelledCount)],
                      ["Omzet Kotor (IDR)", String(grossRevenue)],
                      ["Kas Masuk (IDR)", String(collectedCash)],
                      ["Piutang (IDR)", String(receivables)],
                      ["Pengeluaran (IDR)", String(totalExpense)],
                      ["Laba Bersih (IDR)", String(netProfit)],
                      ["Margin Keuntungan (%)", String(profitMarginPct)],
                      ["Rata-Rata Order (IDR)", String(avgOrderValue)],
                      ["Pemasukan Tunai (IDR)", String(cashTotal)],
                      ["Pemasukan QRIS (IDR)", String(qrisTotal)],
                      ["Dana Dicairkan (IDR)", String(withdrawnNet)],
                      [],
                      ["Rekap Layanan", "Jumlah Order", "Total Omzet (IDR)"],
                      ...topServices.map(([name, info]) => [
                        name,
                        String(info.count),
                        String(info.total),
                      ]),
                      [],
                      ["Daftar Pengeluaran", "Tanggal", "Nominal (IDR)"],
                      ...periodExpenses.map((e) => [
                        e.title,
                        new Date(e.created_at).toLocaleDateString("id-ID"),
                        String(e.amount),
                      ]),
                    ];
                    const csv = rows
                      .map((r) =>
                        r
                          .map(
                            (cell) =>
                              `"${String(cell).replace(/"/g, '""')}"`
                          )
                          .join(",")
                      )
                      .join("\n");
                    const blob = new Blob([csv], {
                      type: "text/csv;charset=utf-8;",
                    });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `laporan-keuangan-${store.slug}-${reportPeriod}.csv`;
                    a.click();
                    URL.revokeObjectURL(url);
                  };

                  const handlePrintPdf = () => {
                    const win = window.open("", "_blank", "width=800,height=900");
                    if (!win) {
                      showToast("Izinkan pop-up browser untuk mencetak PDF.");
                      return;
                    }
                    const svcRows = topServices
                      .map(
                        ([name, info], i) =>
                          `<tr><td>${i + 1}. ${name}</td><td>${
                            info.count
                          }x</td><td style="text-align:right">${formatRupiah(
                            info.total
                          )}</td></tr>`
                      )
                      .join("");
                    const expRows = periodExpenses
                      .map(
                        (e) =>
                          `<tr><td>${e.title}</td><td>${new Date(
                            e.created_at
                          ).toLocaleDateString(
                            "id-ID"
                          )}</td><td style="text-align:right">-${formatRupiah(
                            e.amount
                          )}</td></tr>`
                      )
                      .join("");
                    win.document.write(`<!doctype html><html><head><title>Laporan Keuangan - ${
                      store.name
                    }</title><style>body{font-family:Arial,sans-serif;padding:28px;color:#1D243B;font-size:12px}h1{margin:0;font-size:20px}p.sub{margin:4px 0 16px;color:#5C6970}table{width:100%;border-collapse:collapse;margin-bottom:16px}th,td{border:1px solid #CFE0D9;padding:8px;text-align:left}th{background:#F0FAF7}.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px}.box{border:1px solid #1D243B;border-radius:10px;padding:12px}</style></head><body><h1>LAPORAN KEUANGAN — ${store.name.toUpperCase()}</h1><p class="sub">Periode: ${periodLabel} • Dicetak pada ${new Date().toLocaleString(
                      "id-ID"
                    )}</p><div class="grid"><div class="box"><strong>Omzet Kotor:</strong> ${formatRupiah(
                      grossRevenue
                    )}<br/><strong>Kas Masuk (Lunas + DP):</strong> ${formatRupiah(
                      collectedCash
                    )}<br/><strong>Piutang Belum Lunas:</strong> ${formatRupiah(
                      receivables
                    )}</div><div class="box"><strong>Total Pengeluaran:</strong> ${formatRupiah(
                      totalExpense
                    )}<br/><strong>Laba Bersih:</strong> ${formatRupiah(
                      netProfit
                    )} (${profitMarginPct}%)<br/><strong>Dana Dicairkan:</strong> ${formatRupiah(
                      withdrawnNet
                    )}</div></div><h3>Rekap Layanan Terlaris</h3><table><thead><tr><th>Layanan</th><th>Transaksi</th><th style="text-align:right">Omzet</th></tr></thead><tbody>${
                      svcRows || "<tr><td colspan='3'>Belum ada data</td></tr>"
                    }</tbody></table><h3>Rincian Pengeluaran</h3><table><thead><tr><th>Keperluan</th><th>Tanggal</th><th style="text-align:right">Nominal</th></tr></thead><tbody>${
                      expRows ||
                      "<tr><td colspan='3'>Belum ada pengeluaran</td></tr>"
                    }</tbody></table><script>window.onload=function(){window.print();}</script></body></html>`);
                    win.document.close();
                  };

                  return (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <h1 className="font-display text-lg font-bold text-[#1D243B]">
                            Laporan Keuangan
                          </h1>
                          <p className="text-[11px] text-[#5C6970]">
                            Rekapan performa kas &amp; laba {store.name}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSettingsSection("menu")}
                          className="px-3 py-1.5 rounded-full bg-white text-xs font-bold text-[#1D243B] doobi-btn inline-flex items-center gap-1 shrink-0"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                          <span>Kembali</span>
                        </button>
                      </div>

                      {/* Filter Periode + Custom Range */}
                      <div className="space-y-2">
                        <div className="grid grid-cols-5 gap-1">
                          {(
                            [
                              { id: "today", label: "Hari Ini" },
                              { id: "7d", label: "7 Hari" },
                              { id: "month", label: "Bulan" },
                              { id: "all", label: "Semua" },
                              { id: "custom", label: "Tanggal" },
                            ] as const
                          ).map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => setReportPeriod(p.id)}
                              className={`py-1.5 rounded-full text-[10px] font-bold border transition-all ${
                                reportPeriod === p.id
                                  ? "bg-[#FFF3B0] border-[#1D243B] text-[#1D243B]"
                                  : "bg-white border-[#DFECE7] text-[#5C6970]"
                              }`}
                            >
                              {p.label}
                            </button>
                          ))}
                        </div>

                        {reportPeriod === "custom" && (
                          <div className="grid grid-cols-2 gap-2 bg-white rounded-2xl p-2.5 border border-[#CFE0D9]">
                            <div>
                              <label className="text-[10px] font-semibold text-[#5C6970] block mb-0.5">
                                Dari Tanggal
                              </label>
                              <input
                                type="date"
                                value={reportStartDate}
                                onChange={(e) =>
                                  setReportStartDate(e.target.value)
                                }
                                className="w-full px-2 py-1 rounded-lg bg-[#F8FCFA] border border-[#CFE0D9] text-[11px] font-semibold"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] font-semibold text-[#5C6970] block mb-0.5">
                                Sampai Tanggal
                              </label>
                              <input
                                type="date"
                                value={reportEndDate}
                                onChange={(e) =>
                                  setReportEndDate(e.target.value)
                                }
                                className="w-full px-2 py-1 rounded-lg bg-[#F8FCFA] border border-[#CFE0D9] text-[11px] font-semibold"
                              />
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Kartu Utama Laba Bersih + Margin + Growth */}
                      <div className="bg-[#187A69] text-white rounded-3xl p-4 doobi-card space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-medium text-[#D9F4EE]">
                            Laba Bersih ({periodLabel})
                          </span>
                          <div className="flex items-center gap-1.5">
                            {revenueGrowthPct !== null && (
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  revenueGrowthPct >= 0
                                    ? "bg-[#C8F3D8] text-[#166534]"
                                    : "bg-[#FEE2E2] text-[#991B1B]"
                                }`}
                              >
                                {revenueGrowthPct >= 0 ? "▲" : "▼"}{" "}
                                {Math.abs(revenueGrowthPct)}%
                              </span>
                            )}
                            <span className="px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-bold">
                              Margin {profitMarginPct}%
                            </span>
                          </div>
                        </div>
                        <p className="font-display text-2xl font-bold">
                          {formatRupiah(netProfit)}
                        </p>
                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/15 text-xs">
                          <div>
                            <p className="text-[10px] text-[#D9F4EE]">
                              Kas Masuk (Lunas + DP)
                            </p>
                            <p className="font-bold">
                              {formatRupiah(collectedCash)}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] text-[#D9F4EE]">
                              Total Pengeluaran
                            </p>
                            <p className="font-bold text-[#FDE68A]">
                              -{formatRupiah(totalExpense)}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Ringkasan 4 Metrik */}
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="bg-white rounded-2xl p-3.5 doobi-card-sm space-y-0.5">
                          <p className="text-[10px] font-semibold text-[#5C6970]">
                            Omzet Kotor
                          </p>
                          <p className="font-display text-sm font-bold text-[#1D243B]">
                            {formatRupiah(grossRevenue)}
                          </p>
                          <p className="text-[10px] text-[#187A69]">
                            {periodOrders.length} order • AOV{" "}
                            {formatRupiah(avgOrderValue)}
                          </p>
                        </div>
                        <div className="bg-white rounded-2xl p-3.5 doobi-card-sm space-y-0.5">
                          <p className="text-[10px] font-semibold text-[#5C6970]">
                            Piutang Belum Lunas
                          </p>
                          <p className="font-display text-sm font-bold text-[#B45309]">
                            {formatRupiah(receivables)}
                          </p>
                          <p className="text-[10px] text-[#5C6970]">
                            {unpaidOrders.length} tagihan • {cancelledCount}{" "}
                            batal
                          </p>
                        </div>
                      </div>

                      {/* Grafik Batang Tren 7 Hari (Kas Masuk vs Pengeluaran) */}
                      <div className="bg-white rounded-2xl p-4 doobi-card-sm space-y-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-bold text-[#1D243B]">
                            Grafik Kas Masuk vs Pengeluaran
                          </p>
                          <div className="flex items-center gap-2 text-[10px] font-semibold">
                            <span className="inline-flex items-center gap-1 text-[#187A69]">
                              <span className="w-2 h-2 rounded-sm bg-[#187A69]" />
                              Masuk
                            </span>
                            <span className="inline-flex items-center gap-1 text-[#B45309]">
                              <span className="w-2 h-2 rounded-sm bg-[#F59E0B]" />
                              Keluar
                            </span>
                          </div>
                        </div>

                        {activeChartDay !== null && chartDays[activeChartDay] && (
                          <div className="bg-[#F8FCFA] rounded-xl px-3 py-1.5 border border-[#CFE0D9] flex items-center justify-between text-[11px]">
                            <span className="font-bold text-[#1D243B]">
                              {chartDays[activeChartDay].dateLabel}
                            </span>
                            <span>
                              Masuk:{" "}
                              <strong className="text-[#187A69]">
                                {formatRupiah(chartDays[activeChartDay].income)}
                              </strong>{" "}
                              • Keluar:{" "}
                              <strong className="text-[#B45309]">
                                {formatRupiah(chartDays[activeChartDay].expense)}
                              </strong>
                            </span>
                          </div>
                        )}

                        <div className="grid grid-cols-7 gap-1.5 items-end h-28 pt-2 border-b border-[#EFF5F2]">
                          {chartDays.map((day, idx) => {
                            const incH = Math.max(
                              day.income > 0 ? 10 : 3,
                              Math.round((day.income / maxChartVal) * 88)
                            );
                            const expH = Math.max(
                              day.expense > 0 ? 10 : 3,
                              Math.round((day.expense / maxChartVal) * 88)
                            );
                            const selected = activeChartDay === idx;
                            return (
                              <button
                                key={day.dateLabel}
                                type="button"
                                onClick={() =>
                                  setActiveChartDay(selected ? null : idx)
                                }
                                className={`flex flex-col items-center gap-1 pb-1 rounded-lg transition-colors ${
                                  selected ? "bg-[#D9F4EE]/60" : ""
                                }`}
                              >
                                <div className="flex items-end gap-1 h-20">
                                  <div
                                    style={{ height: `${incH}%` }}
                                    className="w-2.5 rounded-t-md bg-[#187A69] border border-[#1D243B]"
                                  />
                                  <div
                                    style={{ height: `${expH}%` }}
                                    className="w-2.5 rounded-t-md bg-[#F59E0B] border border-[#1D243B]"
                                  />
                                </div>
                                <span className="text-[9px] font-bold text-[#5C6970]">
                                  {day.label}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                        <p className="text-[10px] text-[#5C6970]">
                          Ketuk batang hari untuk melihat detail nominal.
                        </p>
                      </div>

                      {/* Grafik Proporsi Metode Pembayaran */}
                      <div className="bg-white rounded-2xl p-4 doobi-card-sm space-y-2.5 text-xs">
                        <p className="font-bold text-[#1D243B]">
                          Proporsi Metode Pembayaran
                        </p>
                        <div className="h-3.5 w-full rounded-full overflow-hidden border border-[#1D243B] flex bg-[#F8FCFA]">
                          {cashPct > 0 && (
                            <div
                              style={{ width: `${cashPct}%` }}
                              className="bg-[#7CE0CE] h-full"
                            />
                          )}
                          {qrisPct > 0 && (
                            <div
                              style={{ width: `${qrisPct}%` }}
                              className="bg-[#187A69] h-full"
                            />
                          )}
                          {debtPct > 0 && totalPayMix > 0 && (
                            <div
                              style={{ width: `${debtPct}%` }}
                              className="bg-[#FDE68A] h-full"
                            />
                          )}
                        </div>
                        <div className="space-y-1.5 pt-1">
                          <div className="flex items-center justify-between">
                            <span className="text-[#5C6970] inline-flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-[#7CE0CE] border border-[#1D243B]" />
                              Tunai / Kasir ({cashOrders.length} order •{" "}
                              {cashPct}%)
                            </span>
                            <span className="font-bold text-[#1D243B]">
                              {formatRupiah(cashTotal)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-[#5C6970] inline-flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-[#187A69] border border-[#1D243B]" />
                              QRIS ({qrisOrders.length} order • {qrisPct}%)
                            </span>
                            <span className="font-bold text-[#187A69]">
                              {formatRupiah(qrisTotal)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-[#5C6970] inline-flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-[#FDE68A] border border-[#1D243B]" />
                              Piutang ({unpaidOrders.length} order •{" "}
                              {totalPayMix > 0 ? debtPct : 0}%)
                            </span>
                            <span className="font-bold text-[#B45309]">
                              {formatRupiah(receivables)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between pt-1.5 border-t border-[#EFF5F2]">
                            <span className="text-[#5C6970]">
                              Dana Dicairkan ke Rekening
                            </span>
                            <span className="font-bold text-[#1D243B]">
                              {formatRupiah(withdrawnNet)}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Statistik Sumber Order & Operasional */}
                      <div className="bg-white rounded-2xl p-4 doobi-card-sm space-y-2.5 text-xs">
                        <p className="font-bold text-[#1D243B]">
                          Statistik Operasional &amp; Sumber Order
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          <div className="bg-[#F8FCFA] rounded-xl p-2.5 border border-[#EFF5F2]">
                            <p className="text-[10px] text-[#5C6970]">
                              Sumber Order
                            </p>
                            <p className="font-bold text-[#1D243B] mt-0.5">
                              {onlineCount} Online • {manualCount} Kasir
                            </p>
                          </div>
                          <div className="bg-[#F8FCFA] rounded-xl p-2.5 border border-[#EFF5F2]">
                            <p className="text-[10px] text-[#5C6970]">
                              Pengambilan
                            </p>
                            <p className="font-bold text-[#1D243B] mt-0.5">
                              {pickupCount} Antar • {dropOffCount} Toko
                            </p>
                          </div>
                          <div className="bg-[#F8FCFA] rounded-xl p-2.5 border border-[#EFF5F2]">
                            <p className="text-[10px] text-[#5C6970]">
                              Volume Cucian
                            </p>
                            <p className="font-bold text-[#187A69] mt-0.5">
                              {Math.round(totalKg * 100) / 100} kg •{" "}
                              {totalItemPaket} item
                            </p>
                          </div>
                          <div className="bg-[#F8FCFA] rounded-xl p-2.5 border border-[#EFF5F2]">
                            <p className="text-[10px] text-[#5C6970]">
                              Masih Diproses
                            </p>
                            <p className="font-bold text-[#B45309] mt-0.5">
                              {activeProcessingCount} order aktif
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Daftar Rincian & Aging Piutang (#16) */}
                      {unpaidOrders.length > 0 && (
                        <div className="bg-white rounded-2xl p-4 doobi-card-sm space-y-2.5 text-xs">
                          <div className="flex items-center justify-between">
                            <p className="font-bold text-[#1D243B]">
                              Aging &amp; Rincian Piutang ({unpaidOrders.length})
                            </p>
                            <span className="text-[11px] font-bold text-[#B45309]">
                              {formatRupiah(receivables)}
                            </span>
                          </div>
                          {(() => {
                            const refMs = nowMs || Date.now();
                            let b03 = 0;
                            let b414 = 0;
                            let b15 = 0;
                            unpaidOrders.forEach(({ order, remaining }) => {
                              const ageDays = Math.floor(
                                (refMs - new Date(order.created_at).getTime()) /
                                  86400000
                              );
                              if (ageDays <= 3) b03 += remaining;
                              else if (ageDays <= 14) b414 += remaining;
                              else b15 += remaining;
                            });
                            return (
                              <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                                <div className="p-2 rounded-xl bg-[#F4FAF8] border border-[#CFE0D9]">
                                  <p className="text-[#5C6970]">0–3 Hari</p>
                                  <p className="font-bold text-[#1D243B]">
                                    {formatRupiah(b03)}
                                  </p>
                                </div>
                                <div className="p-2 rounded-xl bg-[#FFF3B0]/60 border border-[#EAB308]">
                                  <p className="text-[#5A5330]">4–14 Hari</p>
                                  <p className="font-bold text-[#B45309]">
                                    {formatRupiah(b414)}
                                  </p>
                                </div>
                                <div className="p-2 rounded-xl bg-[#FEE2E2] border border-[#FCA5A5]">
                                  <p className="text-[#991B1B]">&gt;14 Hari</p>
                                  <p className="font-bold text-[#991B1B]">
                                    {formatRupiah(b15)}
                                  </p>
                                </div>
                              </div>
                            );
                          })()}
                          <div className="space-y-2">
                            {unpaidOrders.slice(0, 6).map(({ order, remaining }) => {
                              const wa = buildWaLink(order);
                              return (
                                <div
                                  key={order.id}
                                  className="flex items-center justify-between gap-2 py-1.5 border-b border-[#EFF5F2] last:border-none"
                                >
                                  <div className="min-w-0">
                                    <p className="font-bold text-[#1D243B] truncate">
                                      #{order.order_code} •{" "}
                                      {order.customer_name}
                                    </p>
                                    <p className="text-[10px] text-[#5C6970]">
                                      Sisa tagihan:{" "}
                                      <strong className="text-[#B45309]">
                                        {formatRupiah(remaining)}
                                      </strong>
                                    </p>
                                  </div>
                                  {wa && (
                                    <a
                                      href={wa}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="px-2.5 py-1 rounded-full bg-[#D9F4EE] border border-[#1D243B] text-[10px] font-bold text-[#136A5B] shrink-0"
                                    >
                                      Tagih WA
                                    </a>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Rincian Pengeluaran di Periode Terpilih */}
                      <div className="bg-white rounded-2xl p-4 doobi-card-sm space-y-2.5 text-xs">
                        <div className="flex items-center justify-between">
                          <p className="font-bold text-[#1D243B]">
                            Rincian Pengeluaran ({periodExpenses.length})
                          </p>
                          <span className="font-bold text-[#991B1B]">
                            -{formatRupiah(totalExpense)}
                          </span>
                        </div>
                        {periodExpenses.length === 0 ? (
                          <p className="text-[11px] text-[#5C6970]">
                            Tidak ada pengeluaran pada periode ini.
                          </p>
                        ) : (
                          <div className="space-y-1.5">
                            {periodExpenses.slice(0, 6).map((exp) => (
                              <div
                                key={exp.id}
                                className="flex items-center justify-between py-1 border-b border-[#EFF5F2] last:border-none"
                              >
                                <div className="min-w-0">
                                  <p className="font-semibold text-[#1D243B] truncate">
                                    {exp.title}
                                  </p>
                                  <p className="text-[10px] text-[#5C6970]">
                                    {new Date(
                                      exp.created_at
                                    ).toLocaleDateString("id-ID", {
                                      day: "numeric",
                                      month: "short",
                                    })}
                                  </p>
                                </div>
                                <span className="font-bold text-[#991B1B] shrink-0">
                                  -{formatRupiah(exp.amount)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Rekap Layanan Terlaris */}
                      <div className="bg-white rounded-2xl p-4 doobi-card-sm space-y-2.5 text-xs">
                        <p className="font-bold text-[#1D243B]">
                          Rekap Layanan Terlaris
                        </p>
                        {topServices.length === 0 ? (
                          <p className="text-[11px] text-[#5C6970]">
                            Belum ada transaksi pada periode ini.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {topServices.map(([name, info], idx) => (
                              <div
                                key={name}
                                className="flex items-center justify-between gap-2 py-1 border-b border-[#EFF5F2] last:border-none"
                              >
                                <div className="min-w-0">
                                  <p className="font-semibold text-[#1D243B] truncate">
                                    {idx + 1}. {name}
                                  </p>
                                  <p className="text-[10px] text-[#5C6970]">
                                    {info.count} transaksi
                                  </p>
                                </div>
                                <span className="font-bold text-[#187A69] shrink-0">
                                  {formatRupiah(info.total)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Rekap Upah Karyawan Mingguan (Per Kg & Per Satuan) */}
                      {(() => {
                        const rKg = Math.max(0, Number(wageRateKg) || 0);
                        const rUnit = Math.max(0, Number(wageRateUnit) || 0);
                        const weekAgo = startOfToday - 6 * 86400000;
                        const prevWeekStart = weekAgo - 7 * 86400000;

                        const thisWeekOrders = orders.filter((o) => {
                          if (o.status === "cancelled") return false;
                          const t = new Date(o.created_at).getTime();
                          return t >= weekAgo;
                        });
                        const prevWeekOrders = orders.filter((o) => {
                          if (o.status === "cancelled") return false;
                          const t = new Date(o.created_at).getTime();
                          return t >= prevWeekStart && t < weekAgo;
                        });

                        const wkKg = thisWeekOrders
                          .filter((o) => o.unit === "kg")
                          .reduce((s, o) => s + Number(o.quantity || 0), 0);
                        const wkUnit = thisWeekOrders
                          .filter((o) => o.unit !== "kg")
                          .reduce((s, o) => s + Number(o.quantity || 0), 0);
                        const wkWage = Math.round(wkKg * rKg + wkUnit * rUnit);

                        const prevKg = prevWeekOrders
                          .filter((o) => o.unit === "kg")
                          .reduce((s, o) => s + Number(o.quantity || 0), 0);
                        const prevUnit = prevWeekOrders
                          .filter((o) => o.unit !== "kg")
                          .reduce((s, o) => s + Number(o.quantity || 0), 0);
                        const prevWage = Math.round(
                          prevKg * rKg + prevUnit * rUnit
                        );

                        return (
                          <div className="bg-white rounded-2xl p-4 doobi-card-sm space-y-3 text-xs">
                            <div className="flex items-center justify-between">
                              <p className="font-bold text-[#1D243B]">
                                Rekap Upah Karyawan Mingguan
                              </p>
                              <span className="px-2 py-0.5 rounded-full bg-[#E9E4FF] border border-[#1D243B] text-[10px] font-bold text-[#3D2C8D]">
                                7 Hari Terakhir
                              </span>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="text-[10px] text-[#5C6970] block mb-1">
                                  Tarif Upah / Kg
                                </label>
                                <IdrInput
                                  value={wageRateKg}
                                  onValueChange={setWageRateKg}
                                  placeholder="1.500"
                                  className="rounded-xl bg-[#F8FCFA] border border-[#CFE0D9]"
                                  inputClassName="text-xs font-bold py-1.5 pr-2"
                                />
                              </div>
                              <div>
                                <label className="text-[10px] text-[#5C6970] block mb-1">
                                  Tarif Upah / Satuan
                                </label>
                                <IdrInput
                                  value={wageRateUnit}
                                  onValueChange={setWageRateUnit}
                                  placeholder="2.000"
                                  className="rounded-xl bg-[#F8FCFA] border border-[#CFE0D9]"
                                  inputClassName="text-xs font-bold py-1.5 pr-2"
                                />
                              </div>
                            </div>

                            <div className="bg-[#F8FCFA] rounded-xl p-3 border border-[#CFE0D9] space-y-1.5">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-[#5C6970]">
                                  Kiloan ({Math.round(wkKg * 100) / 100} kg)
                                </span>
                                <span className="font-bold text-[#1D243B]">
                                  {formatRupiah(Math.round(wkKg * rKg))}
                                </span>
                              </div>
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-[#5C6970]">
                                  Satuan / Paket ({wkUnit} pcs)
                                </span>
                                <span className="font-bold text-[#1D243B]">
                                  {formatRupiah(Math.round(wkUnit * rUnit))}
                                </span>
                              </div>
                              <div className="border-t border-dashed border-[#CFE0D9] pt-1.5 flex items-center justify-between">
                                <span className="font-bold text-[#1D243B]">
                                  Total Upah Minggu Ini
                                </span>
                                <span className="font-display text-sm font-bold text-[#187A69]">
                                  {formatRupiah(wkWage)}
                                </span>
                              </div>
                              <p className="text-[10px] text-[#5C6970]">
                                Minggu lalu: {formatRupiah(prevWage)} (
                                {Math.round(prevKg * 100) / 100} kg • {prevUnit}{" "}
                                pcs)
                              </p>
                            </div>
                          </div>
                        );
                      })()}

                      {/* Tombol Ekspor: Salin WA, Unduh CSV, Cetak / PDF */}
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={handleCopyReport}
                          className="py-2.5 px-2 rounded-full bg-white text-[#1D243B] text-[11px] font-bold doobi-btn inline-flex items-center justify-center gap-1"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Salin WA</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleDownloadCsv}
                          className="py-2.5 px-2 rounded-full bg-[#FFF3B0] text-[#1D243B] text-[11px] font-bold doobi-btn inline-flex items-center justify-center gap-1"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>CSV</span>
                        </button>
                        <button
                          type="button"
                          onClick={handlePrintPdf}
                          className="py-2.5 px-2 rounded-full bg-[#7CE0CE] text-[#1D243B] text-[11px] font-bold doobi-btn inline-flex items-center justify-center gap-1"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Cetak PDF</span>
                        </button>
                      </div>
                    </>
                  );
                })()
              )}

              <PoweredByKreaWords />
            </section>
          )}

          {(activeTab === "shifts" ||
            activeTab === "courier" ||
            activeTab === "promos" ||
            activeTab === "staff") && (
            <OwnerOperationsPanel
              asPage
              modal={activeTab}
              onClose={() => setActiveTab("beranda")}
              store={store}
              stores={stores}
              orders={orders}
              onRefreshStore={loadDashboardData}
              onUpdateOrderStatus={async (orderId, st) => {
                await handleStatusChange(orderId, st as OrderStatus);
              }}
              onToast={showToast}
            />
          )}
        </main>

        {/* Floating CTA Tambah Layanan di Kanan Bawah (khusus tab Layanan) */}
        {activeTab === "layanan" && (
          <button
            type="button"
            onClick={openCreateServiceModal}
            className="absolute bottom-24 right-5 z-30 px-4 py-3 rounded-full bg-[#187A69] text-white text-xs font-bold doobi-btn inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah</span>
          </button>
        )}

        {/* Floating Pill Bottom Navigation Bar (3 Tabs Utama, Fixed at bottom) */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 px-6 pb-4 z-20">
          <nav className="pointer-events-auto w-full bg-white/95 backdrop-blur rounded-full doobi-card px-2 py-1.5 grid grid-cols-3 gap-1">
            {(
              [
                { id: "beranda", label: "Beranda", icon: Home },
                { id: "pesanan", label: "Pesanan", icon: Package },
                { id: "pengaturan", label: "Pengaturan", icon: Settings },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    if (tab.id === "pengaturan") setSettingsSection("menu");
                    setActiveTab(tab.id);
                  }}
                  className={`flex flex-col items-center justify-center py-1.5 rounded-full transition-all ${
                    active
                      ? "bg-[#D9F4EE] border border-[#1D243B] text-[#1D243B] font-bold"
                      : "text-[#6B7A75] hover:text-[#1D243B]"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="text-[10px] mt-0.5 leading-none">
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </div>
  );
}
