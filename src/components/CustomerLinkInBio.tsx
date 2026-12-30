"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import {
  ArrowRight,
  Check,
  Clock,
  Home,
  MapPin,
  Minus,
  Phone,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Shirt,
  Sparkles,
  Store,
  Trash2,
  User,
  X,
} from "lucide-react";
import {
  EcuciLogo,
  ServiceFlatIcon,
  WashingMachineHeroIllustration,
} from "./EcuciIllustrations";
import { PoweredByKreaWords } from "./PoweredByKreaWords";
import {
  CustomerProfile,
  LaundryOrder,
  ORDER_STATUS_META,
  ORDER_STEPS,
  PaymentIntent,
  PickupType,
  ServiceItem,
  formatRupiah,
  isValidIndoPhone,
  normalizePhone,
} from "@/lib/types";

type CustomerTab = "beranda" | "nyuci" | "riwayat" | "profil";

interface PublicStoreInfo {
  id: string;
  name: string;
  slug: string;
  whatsapp: string;
  address: string;
  maps_url?: string | null;
  delivery_fee?: number;
  free_delivery_min?: number;
  open_hour?: string;
  close_hour?: string;
  is_open_override?: boolean | null;
  pickup_schedules?: string[];
}

export default function CustomerLinkInBio({ slug }: { slug: string }) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<CustomerTab>("beranda");
  const [loadingStore, setLoadingStore] = useState(true);
  const [storeNotFound, setStoreNotFound] = useState(false);
  const [store, setStore] = useState<PublicStoreInfo | null>(null);
  const [services, setServices] = useState<ServiceItem[]>([]);

  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [orders, setOrders] = useState<LaundryOrder[]>([]);
  const [refreshingOrders, setRefreshingOrders] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // QRIS Escrow Payment Modal
  const [qrisIntent, setQrisIntent] = useState<PaymentIntent | null>(null);
  const [qrisImgUrl, setQrisImgUrl] = useState<string>("");
  const [creatingQris, setCreatingQris] = useState(false);

  // Form Profil
  const [profName, setProfName] = useState("");
  const [profPhone, setProfPhone] = useState("");
  const [profAddress, setProfAddress] = useState("");
  const [profNotes, setProfNotes] = useState("");
  const [lookupPhone, setLookupPhone] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  // Form Order (Nyuci)
  const [selectedServiceId, setSelectedServiceId] = useState<string>("");
  const [quantity, setQuantity] = useState<number>(1);
  const [cartItems, setCartItems] = useState<
    { service_id: string; quantity: number }[]
  >([]);
  const [pickupType, setPickupType] = useState<PickupType>("pickup_delivery");
  const [pickupSchedule, setPickupSchedule] = useState<string>("Secepatnya (Hari Ini)");
  const [serviceSearch, setServiceSearch] = useState("");
  const [orderName, setOrderName] = useState("");
  const [orderPhone, setOrderPhone] = useState("");
  const [orderAddress, setOrderAddress] = useState("");
  const [orderLandmark, setOrderLandmark] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [orderPayMethod, setOrderPayMethod] = useState<
    "cash" | "qris_escrow" | "deposit"
  >("cash");
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<{
    code: string;
    discount_amount: number;
  } | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [checkingPromo, setCheckingPromo] = useState(false);
  const [submittingOrder, setSubmittingOrder] = useState(false);

  const profileCacheKey = `ecuci_profile_${slug}`;

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  // Load Store & Services from Supabase
  useEffect(() => {
    let active = true;
    setLoadingStore(true);
    fetch(`/api/stores/${encodeURIComponent(slug)}`)
      .then(async (r) => {
        if (!r.ok) {
          if (active) setStoreNotFound(true);
          return;
        }
        const res = await r.json();
        if (!active) return;
        setStore(res.store);
        if (
          Array.isArray(res.store?.pickup_schedules) &&
          res.store.pickup_schedules.length > 0
        ) {
          setPickupSchedule(res.store.pickup_schedules[0]);
        }
        const svcs: ServiceItem[] = res.services ?? [];
        setServices(svcs);
        if (svcs[0]) {
          setSelectedServiceId(svcs[0].id);
          setCartItems([{ service_id: svcs[0].id, quantity: 1 }]);
        }

        // Cek apakah pelanggan pernah simpan profil di perangkat ini
        try {
          const cachedRaw = localStorage.getItem(profileCacheKey);
          if (cachedRaw) {
            const cached: CustomerProfile = JSON.parse(cachedRaw);
            setProfile(cached);
            setProfName(cached.name);
            setProfPhone(cached.phone);
            setProfAddress(cached.address);
            setProfNotes(cached.notes ?? "");
            setOrderName(cached.name);
            setOrderPhone(cached.phone);
            setOrderAddress(cached.address);

            const [ordRes, custRes] = await Promise.all([
              fetch(
                `/api/orders?storeId=${encodeURIComponent(res.store.id)}&phone=${encodeURIComponent(cached.phone)}`
              ).then((x) => x.json()),
              fetch(
                `/api/customer?storeId=${encodeURIComponent(res.store.id)}&phone=${encodeURIComponent(cached.phone)}`
              ).then((x) => x.json()),
            ]);
            if (active && Array.isArray(ordRes.orders)) {
              setOrders(ordRes.orders);
            }
            if (active && custRes.customer) {
              const merged = {
                ...cached,
                deposit_balance: custRes.customer.deposit_balance ?? 0,
              };
              setProfile(merged);
              try {
                localStorage.setItem(profileCacheKey, JSON.stringify(merged));
              } catch {
                // Ignore
              }
            }
          }
        } catch {
          // Ignore cache error
        }
      })
      .catch(() => {
        if (active) setStoreNotFound(true);
      })
      .finally(() => {
        if (active) setLoadingStore(false);
      });

    return () => {
      active = false;
    };
  }, [slug, profileCacheKey]);

  // Auto-refresh pesanan setiap 15 detik saat pelanggan memiliki nomor HP tersimpan
  useEffect(() => {
    if (!store?.id || !profile?.phone) return;
    const interval = setInterval(() => {
      fetch(
        `/api/orders?storeId=${encodeURIComponent(store.id)}&phone=${encodeURIComponent(profile.phone)}`
      )
        .then((r) => r.json())
        .then((res) => {
          if (Array.isArray(res.orders)) setOrders(res.orders);
        })
        .catch(() => {});
    }, 15000);
    return () => clearInterval(interval);
  }, [store?.id, profile?.phone]);

  const handleManualRefreshOrders = async () => {
    if (!store?.id || !profile?.phone) return;
    setRefreshingOrders(true);
    try {
      const res = await fetch(
        `/api/orders?storeId=${encodeURIComponent(store.id)}&phone=${encodeURIComponent(profile.phone)}`
      ).then((r) => r.json());
      if (Array.isArray(res.orders)) {
        setOrders(res.orders);
        showToast("Status cucian diperbarui!");
      }
    } finally {
      setRefreshingOrders(false);
    }
  };

  // Poll QRIS Payment Intent status while modal is open
  useEffect(() => {
    if (!qrisIntent || qrisIntent.status === "PAID" || !store) return;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(
          `/api/payment/qris/create?intentId=${encodeURIComponent(qrisIntent.id)}`
        ).then((r) => r.json());
        if (res.intent?.status === "PAID") {
          setQrisIntent(res.intent);
          showToast("Pembayaran QRIS berhasil diterima!");
          if (profile?.phone) {
            const ordRes = await fetch(
              `/api/orders?storeId=${encodeURIComponent(store.id)}&phone=${encodeURIComponent(profile.phone)}`
            ).then((x) => x.json());
            if (Array.isArray(ordRes.orders)) setOrders(ordRes.orders);
          }
        }
      } catch {
        // Ignore polling error
      }
    }, 4000);
    return () => clearInterval(timer);
  }, [qrisIntent, store, profile]);

  const selectedService = useMemo(
    () => services.find((s) => s.id === selectedServiceId) ?? services[0] ?? null,
    [services, selectedServiceId]
  );

  const activeOrder = useMemo(
    () => orders.find((o) => o.status !== "completed") ?? orders[0] ?? null,
    [orders]
  );

  const resolvedCart = useMemo(() => {
    const base =
      cartItems.length > 0
        ? cartItems
        : selectedService
        ? [{ service_id: selectedService.id, quantity }]
        : [];
    return base
      .map((ci) => {
        const svc = services.find((s) => s.id === ci.service_id);
        return svc ? { service: svc, quantity: ci.quantity } : null;
      })
      .filter(
        (x): x is { service: ServiceItem; quantity: number } => x !== null
      );
  }, [cartItems, selectedService, quantity, services]);

  const hasKgInCart = useMemo(
    () => resolvedCart.some((x) => x.service.unit === "kg"),
    [resolvedCart]
  );

  const fixedItemTotal = useMemo(() => {
    if (resolvedCart.length === 0 || hasKgInCart) return 0;
    const subtotal = resolvedCart.reduce(
      (sum, x) => sum + Math.round(x.service.price * x.quantity),
      0
    );
    const fee = store?.delivery_fee ?? 0;
    const freeMin = store?.free_delivery_min ?? 0;
    const applyDelivery =
      pickupType === "pickup_delivery" &&
      fee > 0 &&
      !(freeMin > 0 && subtotal >= freeMin);
    return subtotal + (applyDelivery ? fee : 0);
  }, [resolvedCart, hasKgInCart, pickupType, store]);

  const syncProfileState = (next: CustomerProfile) => {
    setProfile(next);
    setProfName(next.name);
    setProfPhone(next.phone);
    setProfAddress(next.address);
    setProfNotes(next.notes ?? "");
    setOrderName(next.name);
    setOrderPhone(next.phone);
    setOrderAddress(next.address);
    try {
      localStorage.setItem(profileCacheKey, JSON.stringify(next));
    } catch {
      // Ignore storage error
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store) return;
    const cleanPhone = normalizePhone(profPhone);
    if (!profName.trim() || !isValidIndoPhone(cleanPhone) || !profAddress.trim()) {
      showToast("Gunakan Nama, No. HP valid (08..., 10-14 digit), dan Alamat.");
      return;
    }

    setSavingProfile(true);
    try {
      const res = await fetch("/api/customer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeId: store.id,
          name: profName.trim(),
          phone: cleanPhone,
          address: profAddress.trim(),
          notes: profNotes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? "Gagal menyimpan profil.");
      } else {
        syncProfileState(data.customer);
        showToast("Profil tersimpan!");
      }
    } catch {
      showToast("Gagal terhubung ke server.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleLookupPhone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store) return;
    const clean = normalizePhone(lookupPhone);
    if (!isValidIndoPhone(clean)) {
      showToast("Masukkan nomor HP Indonesia yang valid (08..., 10-14 digit).");
      return;
    }
    try {
      const [custRes, ordRes] = await Promise.all([
        fetch(
          `/api/customer?storeId=${encodeURIComponent(store.id)}&phone=${encodeURIComponent(clean)}`
        ).then((r) => r.json()),
        fetch(
          `/api/orders?storeId=${encodeURIComponent(store.id)}&phone=${encodeURIComponent(clean)}`
        ).then((r) => r.json()),
      ]);

      if (custRes.customer) {
        syncProfileState(custRes.customer);
        if (Array.isArray(ordRes.orders)) {
          setOrders(ordRes.orders);
        }
        showToast(`Selamat datang kembali, ${custRes.customer.name}!`);
      } else {
        showToast("Nomor HP belum terdaftar di toko ini.");
      }
    } catch {
      showToast("Gagal mencari data. Periksa koneksi internet.");
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store || !selectedService) return;
    const cleanPhone = normalizePhone(orderPhone);
    if (!orderName.trim() || !isValidIndoPhone(cleanPhone)) {
      showToast("Isi Nama dan No. HP valid (08..., 10-14 digit).");
      return;
    }
    if (pickupType === "pickup_delivery" && !orderAddress.trim()) {
      showToast("Isi Alamat lengkap untuk penjemputan ya.");
      return;
    }

    setSubmittingOrder(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeId: store.id,
          name: orderName.trim(),
          phone: cleanPhone,
          address: orderAddress.trim(),
          landmark: orderLandmark.trim(),
          pickup_schedule: pickupSchedule,
          notes: orderNotes.trim(),
          items: resolvedCart.map((x) => ({
            service_id: x.service.id,
            quantity: x.service.unit === "kg" ? 1 : x.quantity,
          })),
          service_id: selectedService.id,
          service_name: selectedService.name,
          quantity: selectedService.unit === "kg" ? 1 : quantity,
          unit: selectedService.unit,
          pickup_type: pickupType,
          payment_method: hasKgInCart ? "cash" : orderPayMethod,
          ...(appliedPromo ? { promo_code: appliedPromo.code } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? "Gagal mengirim pesanan.");
      } else {
        const payViaQrisNow = !hasKgInCart && orderPayMethod === "qris_escrow";
        if (!payViaQrisNow) {
          setOrders((prev) => [data.order, ...prev]);
        }
        if (orderAddress.trim() || data.deposit_balance !== undefined) {
          syncProfileState({
            name: orderName.trim(),
            phone: cleanPhone,
            address: orderAddress.trim() || profile?.address || "",
            deposit_balance:
              data.deposit_balance !== undefined
                ? data.deposit_balance
                : profile?.deposit_balance ?? 0,
            notes: orderLandmark.trim() || orderNotes.trim(),
          });
        }
        setOrderNotes("");
        if (payViaQrisNow && data.order?.id) {
          const qRes = await fetch("/api/payment/qris/create", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              intent_type: "order",
              order_id: data.order.id,
            }),
          });
          const qData = await qRes.json();
          if (qRes.ok && qData.intent?.id) {
            router.push(
              `/bayar/${qData.intent.id}?returnTo=${encodeURIComponent(
                `/${store.slug}`
              )}`
            );
            return;
          }
        }
        setActiveTab("beranda");
        showToast(`Pesanan #${data.order.order_code} berhasil dibuat!`);
      }
    } catch {
      showToast("Terjadi kendala saat mengirim pesanan.");
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handlePayOrderQris = async (ord: LaundryOrder) => {
    setCreatingQris(true);
    try {
      const res = await fetch("/api/payment/qris/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          intent_type: "order",
          order_id: ord.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? "Gagal membuat tagihan QRIS.");
        return;
      }
      if (data.intent?.id) {
        router.push(
          `/bayar/${data.intent.id}?returnTo=${encodeURIComponent(
            `/${store?.slug ?? slug}`
          )}`
        );
        return;
      }
      setQrisIntent(data.intent);
      if (data.qris_payload) {
        const img = await QRCode.toDataURL(data.qris_payload, {
          width: 280,
          margin: 2,
          color: { dark: "#1D243B", light: "#FFFFFF" },
        });
        setQrisImgUrl(img);
      } else {
        setQrisImgUrl("");
      }
    } catch {
      showToast("Gagal membuat tagihan QRIS.");
    } finally {
      setCreatingQris(false);
    }
  };

  const openOrderWithService = (serviceId: string) => {
    setSelectedServiceId(serviceId);
    setQuantity(1);
    setCartItems([{ service_id: serviceId, quantity: 1 }]);
    setActiveTab("nyuci");
  };

  if (loadingStore) {
    return (
      <div className="min-h-screen bg-[#EAF4F0] flex items-center justify-center p-4">
        <div className="px-5 py-3 rounded-2xl bg-[#FFF3B0] doobi-card-sm text-sm font-bold text-[#1D243B]">
          Memuat halaman laundry...
        </div>
      </div>
    );
  }

  if (storeNotFound || !store) {
    return (
      <div className="min-h-screen bg-[#EAF4F0] flex items-center justify-center p-4">
        <div className="w-full max-w-[400px] bg-white rounded-3xl p-6 doobi-card text-center space-y-3">
          <EcuciLogo size="md" />
          <h1 className="font-display text-xl font-bold text-[#1D243B]">
            Toko Laundry Tidak Ditemukan
          </h1>
          <p className="text-xs text-[#5C6970]">
            Link <code>/l/{slug}</code> belum terdaftar di eCuci. Pastikan ejaan
            link sudah benar.
          </p>
          <Link
            href="/"
            className="inline-flex px-5 py-2.5 rounded-full bg-[#187A69] text-white text-xs font-bold doobi-btn"
          >
            Kembali ke Beranda
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#EAF4F0] flex flex-col items-center justify-start sm:py-6 px-0 sm:px-4">
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[90%] max-w-[400px] bg-[#FFF3B0] text-[#1D243B] px-4 py-3 rounded-2xl doobi-card-sm text-sm font-semibold flex items-center gap-2">
          <Sparkles className="w-4 h-4 shrink-0 text-[#188B77]" />
          <span>{toast}</span>
        </div>
      )}

      {/* Modal QRIS Platform Escrow (Kode Unik 10-250) */}
      {qrisIntent && (
        <div className="fixed inset-0 z-50 bg-[#1D243B]/40 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-[360px] bg-[#F8FCFA] rounded-3xl p-5 doobi-card space-y-3 text-center">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-base font-bold text-[#1D243B] text-left">
                Bayar QRIS
              </h3>
              <button
                type="button"
                onClick={() => setQrisIntent(null)}
                aria-label="Tutup"
                className="w-8 h-8 shrink-0 rounded-full bg-white border-[1.5px] border-[#1D243B] shadow-[2px_2px_0px_#1D243B] hover:bg-[#FEE2E2] hover:text-[#991B1B] active:translate-y-0.5 transition-all flex items-center justify-center text-[#1D243B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {qrisIntent.status === "PAID" ? (
              <div className="bg-[#C8F3D8] rounded-2xl p-4 border border-[#1D243B] space-y-1">
                <p className="font-display text-lg font-bold text-[#166534]">
                  Pembayaran Lunas!
                </p>
                <p className="text-xs text-[#166534]">
                  Pembayaranmu berhasil dikonfirmasi.
                </p>
              </div>
            ) : (
              <>
                <div className="bg-[#FFF3B0] rounded-2xl p-3 border border-[#1D243B] space-y-0.5">
                  <p className="text-[11px] font-semibold text-[#5A5330]">
                    Transfer / Scan Nominal Pas (Termasuk Kode Unik Rp
                    {qrisIntent.unique_code})
                  </p>
                  <p className="font-display text-2xl font-bold text-[#1D243B]">
                    {formatRupiah(qrisIntent.total_amount)}
                  </p>
                </div>

                {qrisImgUrl ? (
                  <div className="bg-white p-3 rounded-2xl border-[1.5px] border-[#1D243B] inline-block mx-auto">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={qrisImgUrl}
                      alt="QRIS Platform"
                      className="w-48 h-48 object-contain"
                    />
                  </div>
                ) : (
                  <div className="bg-white p-3 rounded-2xl border border-[#DFECE7] text-[11px] text-[#5C6970]">
                    QRIS statis platform belum diisi di server, gunakan nominal
                    pas di atas saat transfer ke QRIS kasir.
                  </div>
                )}

                <p className="text-[11px] text-[#5C6970]">
                  Menunggu konfirmasi otomatis...
                </p>
              </>
            )}
          </div>
        </div>
      )}

      {/* Mobile-First Link-in-Bio Frame */}
      <div className="w-full max-w-[440px] h-dvh sm:h-[840px] sm:max-h-[calc(100dvh-3rem)] bg-[#F8FCFA] sm:rounded-[32px] sm:border-[1.5px] sm:border-[#1D243B] sm:shadow-[6px_6px_0px_#1D243B] flex flex-col relative overflow-hidden">
        <header className="px-5 pt-5 pb-3 flex items-center justify-between bg-[#F8FCFA]">
          <Link href="/" title="Beranda eCuci">
            <EcuciLogo size="md" />
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("profil")}
              aria-label="Buka Profil Saya"
              className="relative w-9 h-9 rounded-full bg-[#D9F4EE] border-[1.5px] border-[#1D243B] flex items-center justify-center hover:bg-[#7CE0CE] transition-colors"
            >
              <User className="w-4 h-4 text-[#1D243B]" />
              {profile && (
                <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#22C55E] border-[1.5px] border-[#1D243B]" />
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 px-5 pb-24 overflow-y-auto space-y-4">
          {activeTab === "beranda" && (
            <>
              <section className="bg-[#FFF3B0] rounded-2xl p-4 doobi-card flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#5A5330] uppercase tracking-wider truncate">
                    {store.name}
                  </p>
                  <h1 className="font-display text-xl font-bold text-[#1D243B] truncate mt-0.5">
                    {profile ? `Hey, ${profile.name}! 👋` : "Halo, Pelanggan! 👋"}
                  </h1>
                  <p className="text-xs text-[#3A3B47] mt-0.5 truncate">
                    {profile
                      ? `${profile.phone} • ${profile.address}`
                      : store.address}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                    {(() => {
                      const openH = store.open_hour ?? "08:00";
                      const closeH = store.close_hour ?? "21:00";
                      const now = new Date();
                      const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(
                        now.getMinutes()
                      ).padStart(2, "0")}`;
                      const isOpen =
                        store.is_open_override !== undefined &&
                        store.is_open_override !== null
                          ? store.is_open_override
                          : hhmm >= openH && hhmm <= closeH;
                      return (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            isOpen
                              ? "bg-[#D9F4EE] border-[#136A5B] text-[#136A5B]"
                              : "bg-[#FEE2E2] border-[#991B1B] text-[#991B1B]"
                          }`}
                        >
                          {isOpen ? "Buka" : "Tutup"} • {openH}–{closeH}
                        </span>
                      );
                    })()}
                    {profile && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white border border-[#1D243B] text-[10px] font-bold text-[#3D2C8D]">
                        Saldo Deposit: {formatRupiah(profile.deposit_balance ?? 0)}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab("profil")}
                  className="shrink-0 px-3 py-1.5 rounded-full bg-white text-xs font-bold text-[#1D243B] doobi-btn"
                >
                  {profile ? "Profil" : "Isi Profil"}
                </button>
              </section>

              <section className="bg-gradient-to-br from-[#DDF5EE] to-[#BFECE0] rounded-3xl p-5 doobi-card flex items-center justify-between gap-2 relative overflow-hidden">
                <div className="space-y-2.5 z-10 max-w-[58%]">
                  <h2 className="font-display text-[22px] leading-[1.15] font-bold text-[#1D243B]">
                    Pakaian Bersih Tanpa Ribet!
                  </h2>
                  <p className="text-xs text-[#2D4742] leading-relaxed">
                    Pesan laundry kapan saja, dari mana saja.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab("nyuci")}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#187A69] text-white text-xs font-bold doobi-btn mt-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Buat Pesanan</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <WashingMachineHeroIllustration />
              </section>

              <section className="space-y-2.5 pt-1">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-base font-bold text-[#1D243B]">
                      Pesanan Aktif Kamu
                    </h3>
                    {profile?.phone && (
                      <button
                        type="button"
                        onClick={handleManualRefreshOrders}
                        title="Refresh Status Cucian"
                        className="p-1 rounded-full bg-white border border-[#DFECE7] hover:border-[#1D243B]"
                      >
                        <RefreshCw
                          className={`w-3 h-3 text-[#188B77] ${
                            refreshingOrders ? "animate-spin" : ""
                          }`}
                        />
                      </button>
                    )}
                  </div>
                  {activeOrder && (
                    <Link
                      href={`/tiket/${activeOrder.order_code}`}
                      className="text-xs font-bold text-[#188B77] hover:underline inline-flex items-center gap-1"
                    >
                      <span>Buka Nota</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  )}
                </div>

                {activeOrder ? (
                  <div className="bg-white rounded-2xl p-4 doobi-card space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#D9F4EE] border-[1.5px] border-[#1D243B] flex items-center justify-center shrink-0">
                          <Shirt className="w-5 h-5 text-[#187A69]" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#1D243B]">
                            #{activeOrder.order_code}
                          </p>
                          <p className="text-xs text-[#5C6970] truncate">
                            {activeOrder.service_name} •{" "}
                            {activeOrder.is_weight_confirmed
                              ? `${activeOrder.quantity} ${activeOrder.unit}`
                              : "Menunggu Ditimbang"}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold border border-[#1D243B] shrink-0 ${
                          ORDER_STATUS_META[activeOrder.status].bg
                        } ${ORDER_STATUS_META[activeOrder.status].text}`}
                      >
                        {ORDER_STATUS_META[activeOrder.status].label}
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-1">
                      {ORDER_STEPS.map((step, idx) => {
                        const currentStep =
                          ORDER_STATUS_META[activeOrder.status].stepIndex;
                        const isDone = idx <= currentStep;
                        return (
                          <div
                            key={step.key}
                            className="flex flex-col items-center text-center"
                          >
                            <div
                              className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold border-[1.5px] ${
                                isDone
                                  ? "bg-[#22B096] border-[#1D243B] text-white"
                                  : "bg-[#EFF5F2] border-[#C6D8D1] text-[#8B9B95]"
                              }`}
                            >
                              {isDone ? (
                                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                              ) : (
                                idx + 1
                              )}
                            </div>
                            <span
                              className={`text-[11px] mt-1.5 font-semibold ${
                                isDone ? "text-[#1D243B]" : "text-[#8B9B95]"
                              }`}
                            >
                              {step.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="bg-white rounded-2xl p-4 clean-card text-center space-y-2">
                    <p className="text-xs text-[#5C6970]">
                      Belum ada pesanan aktif saat ini.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab("nyuci")}
                      className="text-xs font-bold text-[#188B77] hover:underline"
                    >
                      + Buat pesanan pertama kamu
                    </button>
                  </div>
                )}
              </section>

              <PoweredByKreaWords />
            </>
          )}

          {activeTab === "nyuci" && selectedService && (
            <section className="space-y-4">
              <div>
                <h1 className="font-display text-xl font-bold text-[#1D243B]">
                  Buat Pesanan Baru
                </h1>
                <p className="text-xs text-[#5C6970]">
                  Pilih layanan dan lengkapi data penjemputan.
                </p>
              </div>

              <form onSubmit={handleSubmitOrder} className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-[#1D243B]">
                      1. Pilih Layanan (Bisa Lebih dari 1)
                    </label>
                    <span className="text-[10px] font-bold text-[#187A69]">
                      {resolvedCart.length} dipilih
                    </span>
                  </div>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#5C6970] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Cari layanan (misal: kiloan, express, selimut)..."
                      value={serviceSearch}
                      onChange={(e) => setServiceSearch(e.target.value)}
                      className="w-full pl-8 pr-3 py-2 rounded-xl bg-white border border-[#CFE0D9] text-xs font-semibold text-[#1D243B] focus:border-[#1D243B] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {services
                      .filter((svc) => {
                        const q = serviceSearch.trim().toLowerCase();
                        if (!q) return true;
                        return (
                          svc.name.toLowerCase().includes(q) ||
                          svc.subtitle.toLowerCase().includes(q)
                        );
                      })
                      .map((svc) => {
                      const active = resolvedCart.some(
                        (x) => x.service.id === svc.id
                      );
                      return (
                        <button
                          key={svc.id}
                          type="button"
                          onClick={() => {
                            setSelectedServiceId(svc.id);
                            setCartItems((prev) => {
                              const exists = prev.some(
                                (p) => p.service_id === svc.id
                              );
                              if (exists) {
                                return prev.length > 1
                                  ? prev.filter((p) => p.service_id !== svc.id)
                                  : prev;
                              }
                              return [...prev, { service_id: svc.id, quantity: 1 }];
                            });
                          }}
                          className={`p-3 rounded-2xl text-left transition-all relative ${
                            active
                              ? "bg-[#FFF3B0] doobi-card-sm"
                              : "bg-white clean-card hover:border-[#1D243B]"
                          }`}
                        >
                          {active && (
                            <span className="absolute top-2 right-2 w-4 h-4 rounded-full bg-[#187A69] text-white text-[9px] font-bold flex items-center justify-center">
                              ✓
                            </span>
                          )}
                          <p className="text-xs font-bold text-[#1D243B] pr-5">
                            {svc.name}
                          </p>
                          <p className="text-[11px] text-[#5C6970] mt-0.5">
                            {formatRupiah(svc.price)}/{svc.unit} • Est.{" "}
                            {svc.estimated_duration ?? "2 Hari"}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Rincian Jumlah Layanan Terpilih */}
                <div className="space-y-2">
                  {resolvedCart.map(({ service: svc, quantity: qty }) => (
                    <div
                      key={svc.id}
                      className="bg-white rounded-2xl p-3.5 clean-card flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#1D243B] truncate">
                          {svc.name}
                        </p>
                        <p className="text-[11px] text-[#5C6970]">
                          {svc.unit === "kg"
                            ? "Berat ditimbang di toko"
                            : `${formatRupiah(svc.price * qty)} (${qty} ${svc.unit})`}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {svc.unit !== "kg" && (
                          <div className="inline-flex items-center gap-2 bg-[#F3F9F6] px-2 py-1 rounded-full border border-[#1D243B]">
                            <button
                              type="button"
                              onClick={() =>
                                setCartItems((prev) =>
                                  prev.map((p) =>
                                    p.service_id === svc.id
                                      ? { ...p, quantity: Math.max(1, p.quantity - 1) }
                                      : p
                                  )
                                )
                              }
                              className="w-5 h-5 rounded-full bg-white border border-[#1D243B] flex items-center justify-center"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="text-xs font-bold w-4 text-center">
                              {qty}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setCartItems((prev) =>
                                  prev.map((p) =>
                                    p.service_id === svc.id
                                      ? { ...p, quantity: p.quantity + 1 }
                                      : p
                                  )
                                )
                              }
                              className="w-5 h-5 rounded-full bg-[#7CE0CE] border border-[#1D243B] flex items-center justify-center"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                        {resolvedCart.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setCartItems((prev) =>
                                prev.filter((p) => p.service_id !== svc.id)
                              )
                            }
                            aria-label="Hapus layanan"
                            className="p-1.5 rounded-lg bg-[#FEE2E2] text-[#991B1B] border border-[#1D243B]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* 2. Metode Pengiriman */}
                <div className="bg-white rounded-2xl p-4 clean-card space-y-2.5">
                  <label className="text-xs font-bold text-[#1D243B] block">
                    2. Pilih Metode Penyerahan
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPickupType("pickup_delivery")}
                      className={`py-2.5 px-3 rounded-xl text-xs font-bold border ${
                        pickupType === "pickup_delivery"
                          ? "bg-[#D9F4EE] border-[#1D243B] text-[#1D243B]"
                          : "bg-white border-[#DFECE7] text-[#5C6970]"
                      }`}
                    >
                      Antar Jemput
                    </button>
                    <button
                      type="button"
                      onClick={() => setPickupType("drop_off")}
                      className={`py-2.5 px-3 rounded-xl text-xs font-bold border ${
                        pickupType === "drop_off"
                          ? "bg-[#D9F4EE] border-[#1D243B] text-[#1D243B]"
                          : "bg-white border-[#DFECE7] text-[#5C6970]"
                      }`}
                    >
                      Antar Sendiri
                    </button>
                  </div>
                </div>

                {/* 3. Form Lengkap Sesuai Metode */}
                <div className="bg-white rounded-2xl p-4 clean-card space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#1D243B]">
                      3.{" "}
                      {pickupType === "pickup_delivery"
                        ? "Detail Penjemputan & Pengantaran"
                        : "Detail Kedatangan ke Toko"}
                    </span>
                    {profile && (
                      <span className="text-[11px] font-semibold text-[#188B77]">
                        Terisi otomatis
                      </span>
                    )}
                  </div>

                  {pickupType === "drop_off" && (
                    <div className="p-3 rounded-xl bg-[#EAF4F0] border border-[#CFE0D9] text-xs space-y-1">
                      <p className="font-bold text-[#1D243B]">
                        Lokasi Toko: {store.name}
                      </p>
                      <p className="text-[#3D4E49]">{store.address}</p>
                      {store.maps_url && (
                        <a
                          href={store.maps_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-bold text-[#187A69] hover:underline pt-0.5"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          <span>Buka Google Maps Toko →</span>
                        </a>
                      )}
                    </div>
                  )}

                  {pickupType === "pickup_delivery" &&
                    (store.delivery_fee ?? 0) > 0 && (
                      <div className="p-2.5 rounded-xl bg-[#FFF3B0] border border-[#1D243B] text-[11px] font-semibold text-[#1D243B]">
                        Ongkos Antar-Jemput:{" "}
                        <strong>{formatRupiah(store.delivery_fee ?? 0)}</strong>
                        {(store.free_delivery_min ?? 0) > 0 && (
                          <span>
                            {" "}
                            (Gratis jika total ≥{" "}
                            {formatRupiah(store.free_delivery_min ?? 0)})
                          </span>
                        )}
                      </div>
                    )}

                  <input
                    type="text"
                    placeholder="Nama Lengkap *"
                    value={orderName}
                    onChange={(e) => setOrderName(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] focus:border-[#1D243B] focus:outline-none text-sm"
                  />
                  <input
                    type="tel"
                    placeholder="Nomor WhatsApp / HP (08...) *"
                    value={orderPhone}
                    onChange={(e) => setOrderPhone(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] focus:border-[#1D243B] focus:outline-none text-sm"
                  />

                  {pickupType === "pickup_delivery" && (
                    <>
                      <textarea
                        placeholder="Alamat lengkap jemput & antar (Jalan, No. Rumah, RT/RW) *"
                        rows={2}
                        value={orderAddress}
                        onChange={(e) => setOrderAddress(e.target.value)}
                        required
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] focus:border-[#1D243B] focus:outline-none text-sm resize-none"
                      />
                      <input
                        type="text"
                        placeholder="Patokan rumah atau Link Google Maps (opsional)"
                        value={orderLandmark}
                        onChange={(e) => setOrderLandmark(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] focus:border-[#1D243B] focus:outline-none text-sm"
                      />
                    </>
                  )}

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-[#5C6970]">
                      {pickupType === "pickup_delivery"
                        ? "Pilih Jadwal Penjemputan"
                        : "Perkiraan Jam Datang ke Toko"}
                    </label>
                    <select
                      value={pickupSchedule}
                      onChange={(e) => setPickupSchedule(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] text-xs font-semibold focus:border-[#1D243B] focus:outline-none"
                    >
                      {(
                        store.pickup_schedules &&
                        store.pickup_schedules.length > 0
                          ? store.pickup_schedules
                          : [
                              "Secepatnya (Hari Ini)",
                              "Pagi (08:00 - 11:00)",
                              "Siang (12:00 - 15:00)",
                              "Sore (16:00 - 19:00)",
                            ]
                      ).map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </select>
                  </div>

                  <input
                    type="text"
                    placeholder="Catatan cucian (opsional, misal: pisah baju putih)"
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] focus:border-[#1D243B] focus:outline-none text-sm"
                  />
                </div>

                {/* 4. Metode Pembayaran */}
                <div className="bg-white rounded-2xl p-4 clean-card space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-[#1D243B]">
                      4. Metode Pembayaran
                    </label>
                    {profile && (
                      <span className="text-[10px] font-bold text-[#3D2C8D]">
                        Deposit: {formatRupiah(profile.deposit_balance ?? 0)}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setOrderPayMethod("cash")}
                      className={`py-2 px-2 rounded-xl text-[11px] font-bold border ${
                        hasKgInCart || orderPayMethod === "cash"
                          ? "bg-[#D9F4EE] border-[#1D243B] text-[#1D243B]"
                          : "bg-white border-[#DFECE7] text-[#5C6970]"
                      }`}
                    >
                      Bayar Nanti / Tunai
                    </button>
                    <button
                      type="button"
                      disabled={hasKgInCart}
                      onClick={() => setOrderPayMethod("qris_escrow")}
                      className={`py-2 px-2 rounded-xl text-[11px] font-bold border disabled:opacity-40 ${
                        !hasKgInCart && orderPayMethod === "qris_escrow"
                          ? "bg-[#D9F4EE] border-[#1D243B] text-[#1D243B]"
                          : "bg-white border-[#DFECE7] text-[#5C6970]"
                      }`}
                    >
                      QRIS
                    </button>
                    <button
                      type="button"
                      disabled={
                        hasKgInCart ||
                        (profile?.deposit_balance ?? 0) < fixedItemTotal ||
                        fixedItemTotal <= 0
                      }
                      onClick={() => setOrderPayMethod("deposit")}
                      className={`py-2 px-2 rounded-xl text-[11px] font-bold border disabled:opacity-40 ${
                        !hasKgInCart && orderPayMethod === "deposit"
                          ? "bg-[#E9E4FF] border-[#1D243B] text-[#3D2C8D]"
                          : "bg-white border-[#DFECE7] text-[#5C6970]"
                      }`}
                    >
                      Deposit
                    </button>
                  </div>
                  {hasKgInCart && (
                    <p className="text-[10px] text-[#5C6970]">
                      Untuk layanan kiloan, pembayaran QRIS / Deposit aktif
                      setelah cucian ditimbang di toko.
                    </p>
                  )}
                </div>

                {/* 5. Kode Promo (Opsional) */}
                <div className="bg-white rounded-2xl p-4 clean-card space-y-2">
                  <label className="block text-xs font-bold text-[#1D243B]">
                    Kode Promo / Diskon (Opsional)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Masukkan kode promo..."
                      value={promoInput}
                      onChange={(e) => {
                        setPromoInput(e.target.value.toUpperCase());
                        setPromoError(null);
                      }}
                      className="flex-1 px-3.5 py-2 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] text-xs font-bold uppercase focus:border-[#1D243B] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={checkingPromo || !promoInput.trim()}
                      onClick={async () => {
                        if (!store || !promoInput.trim()) return;
                        setCheckingPromo(true);
                        setPromoError(null);
                        try {
                          const res = await fetch(
                            `/api/promos/validate?storeId=${encodeURIComponent(
                              store.id
                            )}&code=${encodeURIComponent(
                              promoInput.trim()
                            )}&subtotal=${fixedItemTotal}`
                          );
                          const data = await res.json();
                          if (!res.ok) {
                            setAppliedPromo(null);
                            setPromoError(data.error ?? "Kode promo tidak valid.");
                          } else {
                            setAppliedPromo({
                              code: data.promo.code,
                              discount_amount: data.discount_amount ?? 0,
                            });
                          }
                        } finally {
                          setCheckingPromo(false);
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-[#187A69] text-white text-xs font-bold disabled:opacity-50"
                    >
                      {checkingPromo ? "Cek..." : "Pakai"}
                    </button>
                  </div>
                  {promoError && (
                    <p className="text-[11px] font-semibold text-red-600">
                      {promoError}
                    </p>
                  )}
                  {appliedPromo && (
                    <div className="flex items-center justify-between text-[11px] font-bold text-[#136A5B] bg-[#D9F4EE] px-3 py-1.5 rounded-xl">
                      <span>
                        Promo {appliedPromo.code} aktif!{" "}
                        {appliedPromo.discount_amount > 0
                          ? `Hemat ${formatRupiah(appliedPromo.discount_amount)}`
                          : "Diterapkan setelah ditimbang"}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setAppliedPromo(null);
                          setPromoInput("");
                        }}
                        className="underline text-[#991B1B]"
                      >
                        Hapus
                      </button>
                    </div>
                  )}
                </div>

                <div className="bg-[#FFF3B0] rounded-2xl p-4 doobi-card flex items-center justify-between gap-3">
                  <div>
                    {hasKgInCart ? (
                      <>
                        <p className="text-[11px] font-semibold text-[#5A5330]">
                          {resolvedCart.length} Layanan Dipilih
                        </p>
                        <p className="font-display text-sm font-bold text-[#1D243B]">
                          Total dihitung setelah ditimbang di toko
                        </p>
                        <p className="text-[10px] text-[#5A5330]">
                          Layanan kiloan akan ditimbang oleh kasir
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="text-[11px] font-semibold text-[#5A5330]">
                          Total Biaya ({resolvedCart.length} layanan)
                        </p>
                        <p className="font-display text-lg font-bold text-[#1D243B]">
                          {formatRupiah(
                            Math.max(
                              0,
                              fixedItemTotal - (appliedPromo?.discount_amount ?? 0)
                            )
                          )}
                        </p>
                        <p className="text-[10px] text-[#5A5330]">
                          {appliedPromo
                            ? `Sudah dipotong promo ${appliedPromo.code}`
                            : "Harga pasti • Bisa langsung bayar QRIS"}
                        </p>
                      </>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={submittingOrder}
                    className="px-5 py-2.5 rounded-full bg-[#187A69] text-white text-xs font-bold doobi-btn disabled:opacity-60 shrink-0"
                  >
                    {submittingOrder ? "Mengirim..." : "Kirim Pesanan →"}
                  </button>
                </div>
              </form>
            </section>
          )}

          {activeTab === "riwayat" && (
            <section className="space-y-3">
              <div>
                <h1 className="font-display text-xl font-bold text-[#1D243B]">
                  Riwayat Cucian
                </h1>
                <p className="text-xs text-[#5C6970]">
                  Semua transaksi milikmu di {store.name}.
                </p>
              </div>

              {orders.length === 0 ? (
                <div className="bg-white rounded-2xl p-6 clean-card text-center space-y-2">
                  <Clock className="w-8 h-8 text-[#7CE0CE] mx-auto" />
                  <p className="text-sm font-bold text-[#1D243B]">
                    Belum ada riwayat pesanan
                  </p>
                  <p className="text-xs text-[#5C6970]">
                    Kalau sudah pernah pesan di HP lain, muat data lewat tab
                    Profil pakai Nomor HP.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {orders.map((ord) => {
                    const meta = ORDER_STATUS_META[ord.status];
                    return (
                      <div
                        key={ord.id}
                        className="bg-white rounded-2xl p-4 clean-card flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <Link
                              href={`/tiket/${ord.order_code}`}
                              className="text-sm font-bold text-[#1D243B] hover:text-[#188B77] underline decoration-[#7CE0CE]"
                            >
                              #{ord.order_code}
                            </Link>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border border-[#1D243B] ${meta.bg} ${meta.text}`}
                            >
                              {meta.label}
                            </span>
                          </div>
                          <p className="text-xs text-[#5C6970] mt-1">
                            {ord.service_name} •{" "}
                            {ord.is_weight_confirmed
                              ? `${ord.quantity} ${ord.unit}`
                              : "Menunggu Ditimbang"}
                          </p>
                          <p className="text-[11px] text-[#8B9B95] mt-0.5">
                            {new Date(ord.created_at).toLocaleDateString(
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
                        <div className="text-right shrink-0 flex flex-col items-end gap-1">
                          <p className="text-sm font-bold text-[#1D243B]">
                            {ord.is_weight_confirmed
                              ? formatRupiah(ord.total_price)
                              : "Belum Ditimbang"}
                          </p>
                          <span
                            className={`text-[10px] font-bold ${
                              ord.payment_status === "paid"
                                ? "text-[#188B77]"
                                : "text-[#B45309]"
                            }`}
                          >
                            {ord.payment_status === "paid"
                              ? "Lunas"
                              : "Belum Lunas"}
                          </span>
                          {ord.payment_status === "unpaid" &&
                            ord.total_price > 0 &&
                            (ord.is_weight_confirmed ? (
                              <button
                                type="button"
                                disabled={creatingQris}
                                onClick={() => handlePayOrderQris(ord)}
                                className="px-2.5 py-0.5 rounded-full bg-[#D9F4EE] border border-[#1D243B] text-[10px] font-bold text-[#136A5B] inline-flex items-center gap-1"
                              >
                                <QrCode className="w-3 h-3" />
                                <span>Bayar QRIS</span>
                              </button>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full bg-[#FFF3B0] border border-[#1D243B] text-[9px] font-bold text-[#5A5330]">
                                Menunggu Ditimbang
                              </span>
                            ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {activeTab === "profil" && (
            <section className="space-y-4">
              <div>
                <h1 className="font-display text-xl font-bold text-[#1D243B]">
                  Profil Saya
                </h1>
                <p className="text-xs text-[#5C6970]">
                  Tanpa email atau password—cukup Nama, Nomor HP, dan Alamat.
                </p>
              </div>

              {/* Kartu Saldo Deposit Member */}
              <div className="bg-[#E9E4FF] rounded-2xl p-4 doobi-card-sm flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold text-[#3D2C8D]">
                    Saldo Deposit Member Kamu
                  </p>
                  <p className="font-display text-xl font-bold text-[#1D243B]">
                    {formatRupiah(profile?.deposit_balance ?? 0)}
                  </p>
                  <p className="text-[10px] text-[#3D2C8D] mt-0.5">
                    Bisa langsung dipakai bayar saat pesan atau di kasir toko.
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-white border border-[#1D243B] text-[10px] font-bold text-[#1D243B] shrink-0">
                  Member
                </span>
              </div>

              <form
                onSubmit={handleSaveProfile}
                className="bg-white rounded-2xl p-4 doobi-card space-y-3"
              >
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#1D243B] flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-[#188B77]" />
                    <span>Nama Lengkap</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Nama lengkap kamu"
                    value={profName}
                    onChange={(e) => setProfName(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] focus:border-[#1D243B] focus:outline-none text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#1D243B] flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-[#188B77]" />
                    <span>Nomor HP / WhatsApp</span>
                  </label>
                  <input
                    type="tel"
                    placeholder="Contoh: 081234567890"
                    value={profPhone}
                    onChange={(e) => setProfPhone(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] focus:border-[#1D243B] focus:outline-none text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#1D243B] flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#188B77]" />
                    <span>Alamat Jemput & Antar</span>
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Jalan, nomor rumah, RT/RW..."
                    value={profAddress}
                    onChange={(e) => setProfAddress(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] focus:border-[#1D243B] focus:outline-none text-sm resize-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#1D243B]">
                    Patokan Rumah (Opsional)
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: Pagar hijau sebelah warung"
                    value={profNotes}
                    onChange={(e) => setProfNotes(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] focus:border-[#1D243B] focus:outline-none text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingProfile}
                  className="w-full py-2.5 rounded-full bg-[#7CE0CE] text-[#1D243B] text-sm font-bold doobi-btn disabled:opacity-60"
                >
                  {savingProfile ? "Menyimpan..." : "Simpan Profil Saya"}
                </button>
              </form>

              <form
                onSubmit={handleLookupPhone}
                className="bg-[#FFF3B0] rounded-2xl p-4 clean-card border border-[#1D243B] space-y-2.5"
              >
                <p className="text-xs font-bold text-[#1D243B]">
                  Sudah pernah pesan di HP lain?
                </p>
                <div className="flex gap-2">
                  <input
                    type="tel"
                    placeholder="Masukkan No. HP kamu..."
                    value={lookupPhone}
                    onChange={(e) => setLookupPhone(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl bg-white border border-[#1D243B] text-xs focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 rounded-xl bg-[#1D243B] text-white text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>Muat</span>
                  </button>
                </div>
              </form>

              <PoweredByKreaWords />
            </section>
          )}
        </main>

        {/* Floating Pill Bottom Navigation Bar (4 Tabs, Fixed at bottom) */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 px-4 pb-3.5 z-20">
          <nav className="pointer-events-auto w-full bg-white/95 backdrop-blur rounded-full doobi-card px-2 py-1.5 grid grid-cols-4 gap-1">
            {(
              [
                { id: "beranda", label: "Beranda", icon: Home },
                { id: "nyuci", label: "Nyuci", icon: Shirt },
                { id: "riwayat", label: "Riwayat", icon: Clock },
                { id: "profil", label: "Profil", icon: User },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex flex-col items-center justify-center py-1.5 rounded-full transition-all ${
                    active
                      ? "bg-[#D9F4EE] border border-[#1D243B] text-[#1D243B] font-bold"
                      : "text-[#6B7A75] hover:text-[#1D243B]"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="text-[11px] mt-0.5 leading-none">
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
