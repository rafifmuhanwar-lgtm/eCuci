"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  ExternalLink,
  KeyRound,
  LogOut,
  MapPin,
  MessageCircle,
  Package,
  Search,
  Truck,
  UserCheck,
} from "lucide-react";
import { EcuciLogo } from "./EcuciIllustrations";
import {
  LaundryOrder,
  ORDER_STATUS_META,
  formatRupiah,
} from "@/lib/types";

interface StaffInfo {
  id: string;
  name: string;
  role: "kasir" | "kurir";
}

interface StaffStoreInfo {
  id: string;
  name: string;
  slug: string;
  whatsapp: string;
  address: string;
}

export default function StaffPortal() {
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [staff, setStaff] = useState<StaffInfo | null>(null);
  const [store, setStore] = useState<StaffStoreInfo | null>(null);
  const [orders, setOrders] = useState<LaundryOrder[]>([]);

  const [slug, setSlug] = useState(searchParams.get("slug") ?? "");
  const [pin, setPin] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [courierTab, setCourierTab] = useState<"pickup" | "delivery">("pickup");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadSession = async () => {
    try {
      const res = await fetch("/api/staff/login");
      if (res.ok) {
        const data = await res.json();
        if (data.authenticated) {
          setStaff(data.staff);
          setStore(data.store);
          setOrders(data.orders ?? []);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSession();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);
    try {
      const res = await fetch("/api/staff/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, pin }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error ?? "Gagal login pegawai.");
        return;
      }
      setPin("");
      await loadSession();
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/staff/login", { method: "DELETE" });
    setStaff(null);
    setStore(null);
    setOrders([]);
  };

  const updateOrder = async (
    id: string,
    payload: { status?: string; payment_status?: string }
  ) => {
    setBusyId(id);
    try {
      const res = await fetch("/api/staff/login", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...payload }),
      });
      const data = await res.json();
      if (res.ok && data.order) {
        setOrders((prev) =>
          prev.map((o) => (o.id === id ? (data.order as LaundryOrder) : o))
        );
      }
    } finally {
      setBusyId(null);
    }
  };

  const pickupTasks = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.pickup_type === "pickup_delivery" &&
          o.status === "received"
      ),
    [orders]
  );

  const deliveryTasks = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.pickup_type === "pickup_delivery" &&
          (o.status === "ready" || o.status === "delivering")
      ),
    [orders]
  );

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (!q) return true;
      return (
        o.customer_name.toLowerCase().includes(q) ||
        o.order_code.toLowerCase().includes(q) ||
        o.customer_phone.includes(q)
      );
    });
  }, [orders, search]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#EAF4F0] flex items-center justify-center p-4">
        <div className="px-5 py-3 rounded-2xl bg-[#FFF3B0] doobi-card-sm text-sm font-bold text-[#1D243B]">
          Memuat Portal Pegawai...
        </div>
      </div>
    );
  }

  if (!staff || !store) {
    return (
      <div className="min-h-screen bg-[#EAF4F0] flex items-center justify-center p-4">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-[390px] bg-white rounded-[28px] p-6 doobi-card space-y-4"
        >
          <div className="flex flex-col items-center text-center space-y-1.5">
            <EcuciLogo size="md" />
            <h1 className="font-display text-xl font-bold text-[#1D243B]">
              Portal Pegawai (Kasir & Kurir)
            </h1>
            <p className="text-xs text-[#5C6970]">
              Masuk dengan Slug Toko & PIN 4–6 angka dari Pemilik Laundry.
            </p>
          </div>

          {loginError && (
            <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
              {loginError}
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label className="block text-[11px] font-bold text-[#5C6970] mb-1">
                Slug Toko
              </label>
              <input
                type="text"
                required
                placeholder="contoh: laundryapip"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl border border-[#CFE0D9] bg-[#F4FAF8] text-sm font-semibold text-[#1D243B] outline-none focus:border-[#187A69]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#5C6970] mb-1">
                PIN Pegawai
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#5C6970] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  inputMode="numeric"
                  required
                  maxLength={6}
                  placeholder="••••"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-2xl border border-[#CFE0D9] bg-[#F4FAF8] text-sm font-bold tracking-widest text-[#1D243B] outline-none focus:border-[#187A69]"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={loggingIn}
            className="w-full py-3 rounded-full bg-[#187A69] text-white text-sm font-bold doobi-btn disabled:opacity-60"
          >
            {loggingIn ? "Memeriksa PIN..." : "Masuk Portal Pegawai"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#EAF4F0] pb-10">
      <header className="bg-white border-b border-[#CFE0D9] sticky top-0 z-30">
        <div className="max-w-[540px] mx-auto px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold text-[#187A69] uppercase tracking-wide flex items-center gap-1">
              <UserCheck className="w-3.5 h-3.5" />
              {staff.role === "kurir" ? "Mode Kurir" : "Mode Kasir"} • {staff.name}
            </p>
            <h1 className="font-display text-base font-bold text-[#1D243B]">
              {store.name}
            </h1>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="px-3 py-1.5 rounded-full bg-[#FEE2E2] text-[#991B1B] text-xs font-bold inline-flex items-center gap-1 border border-[#FCA5A5]"
          >
            <LogOut className="w-3.5 h-3.5" />
            Keluar
          </button>
        </div>
      </header>

      <main className="max-w-[540px] mx-auto px-4 pt-4 space-y-4">
        {staff.role === "kurir" ? (
          <>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCourierTab("pickup")}
                className={`py-2.5 px-3 rounded-2xl text-xs font-bold border transition ${
                  courierTab === "pickup"
                    ? "bg-[#187A69] text-white border-[#1D243B] doobi-card-sm"
                    : "bg-white text-[#1D243B] border-[#CFE0D9]"
                }`}
              >
                Perlu Dijemput ({pickupTasks.length})
              </button>
              <button
                type="button"
                onClick={() => setCourierTab("delivery")}
                className={`py-2.5 px-3 rounded-2xl text-xs font-bold border transition ${
                  courierTab === "delivery"
                    ? "bg-[#187A69] text-white border-[#1D243B] doobi-card-sm"
                    : "bg-white text-[#1D243B] border-[#CFE0D9]"
                }`}
              >
                Siap Diantar ({deliveryTasks.length})
              </button>
            </div>

            <div className="space-y-3">
              {(courierTab === "pickup" ? pickupTasks : deliveryTasks).length ===
              0 ? (
                <div className="bg-white rounded-3xl p-6 text-center doobi-card-sm space-y-1">
                  <Truck className="w-8 h-8 text-[#187A69] mx-auto" />
                  <p className="text-sm font-bold text-[#1D243B]">
                    Tidak ada tugas kurir saat ini
                  </p>
                  <p className="text-xs text-[#5C6970]">
                    Semua pesanan antar-jemput sudah ditangani.
                  </p>
                </div>
              ) : (
                (courierTab === "pickup" ? pickupTasks : deliveryTasks).map(
                  (o) => {
                    const waPhone = o.customer_phone.startsWith("0")
                      ? "62" + o.customer_phone.slice(1)
                      : o.customer_phone;
                    const mapsHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      o.customer_address
                    )}`;
                    return (
                      <div
                        key={o.id}
                        className="bg-white rounded-3xl p-4 doobi-card-sm space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-[11px] font-bold text-[#187A69]">
                              #{o.order_code}
                            </span>
                            <h3 className="text-sm font-bold text-[#1D243B]">
                              {o.customer_name}
                            </h3>
                            <p className="text-xs text-[#5C6970]">
                              {o.service_name}
                            </p>
                          </div>
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#FFF3B0] text-[#1D243B] border border-[#1D243B]">
                            {o.payment_status === "paid"
                              ? "Lunas"
                              : o.total_price > 0
                              ? `Tagih ${formatRupiah(o.total_price)}`
                              : "Belum Ditimbang"}
                          </span>
                        </div>

                        <div className="p-2.5 rounded-2xl bg-[#F4FAF8] border border-[#CFE0D9] text-xs text-[#1D243B] flex items-start gap-2">
                          <MapPin className="w-4 h-4 text-[#187A69] shrink-0 mt-0.5" />
                          <span>{o.customer_address}</span>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <a
                            href={`https://wa.me/${waPhone}`}
                            target="_blank"
                            rel="noreferrer"
                            className="py-2 px-3 rounded-xl bg-[#EAF4F0] text-[#136A5B] text-xs font-bold flex items-center justify-center gap-1.5 border border-[#CFE0D9]"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            Chat WA
                          </a>
                          <a
                            href={mapsHref}
                            target="_blank"
                            rel="noreferrer"
                            className="py-2 px-3 rounded-xl bg-[#E9E4FF] text-[#3D2C8D] text-xs font-bold flex items-center justify-center gap-1.5 border border-[#C7BDFB]"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Buka Maps
                          </a>
                        </div>

                        {courierTab === "pickup" ? (
                          <button
                            type="button"
                            disabled={busyId === o.id}
                            onClick={() => updateOrder(o.id, { status: "washing" })}
                            className="w-full py-2.5 rounded-full bg-[#187A69] text-white text-xs font-bold doobi-btn disabled:opacity-60"
                          >
                            {busyId === o.id
                              ? "Menyimpan..."
                              : "Sudah Dijemput (Masuk Proses)"}
                          </button>
                        ) : (
                          <div className="grid grid-cols-2 gap-2">
                            {o.status !== "delivering" && (
                              <button
                                type="button"
                                disabled={busyId === o.id}
                                onClick={() =>
                                  updateOrder(o.id, { status: "delivering" })
                                }
                                className="py-2.5 rounded-full bg-[#FFF3B0] text-[#1D243B] text-xs font-bold doobi-btn"
                              >
                                Sedang Diantar
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busyId === o.id}
                              onClick={() =>
                                updateOrder(o.id, { status: "completed" })
                              }
                              className={`py-2.5 rounded-full bg-[#187A69] text-white text-xs font-bold doobi-btn ${
                                o.status === "delivering" ? "col-span-2" : ""
                              }`}
                            >
                              Tandai Selesai
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  }
                )
              )}
            </div>
          </>
        ) : (
          <>
            <div className="relative">
              <Search className="w-4 h-4 text-[#5C6970] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama pelanggan, HP, atau kode nota..."
                className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border border-[#CFE0D9] text-xs font-semibold text-[#1D243B] outline-none"
              />
            </div>

            <div className="space-y-3">
              {filteredOrders.map((o) => {
                const meta = ORDER_STATUS_META[o.status];
                return (
                  <div
                    key={o.id}
                    className="bg-white rounded-3xl p-4 doobi-card-sm space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-bold text-[#187A69]">
                          #{o.order_code}
                        </span>
                        <h3 className="text-sm font-bold text-[#1D243B]">
                          {o.customer_name}
                        </h3>
                        <p className="text-xs text-[#5C6970]">
                          {o.service_name} • {o.quantity} {o.unit}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${meta.bg} ${meta.text}`}
                      >
                        {meta.label}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-1 border-t border-[#EAF4F0]">
                      <span className="font-bold text-[#1D243B]">
                        {o.total_price > 0
                          ? formatRupiah(o.total_price)
                          : "Belum ditimbang"}
                      </span>
                      <span
                        className={`font-bold ${
                          o.payment_status === "paid"
                            ? "text-[#136A5B]"
                            : "text-amber-700"
                        }`}
                      >
                        {o.payment_status === "paid" ? "Lunas" : "Belum Lunas"}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {o.status !== "washing" && o.status !== "completed" && (
                        <button
                          type="button"
                          disabled={busyId === o.id}
                          onClick={() => updateOrder(o.id, { status: "washing" })}
                          className="px-3 py-1.5 rounded-full bg-[#D9F4EE] text-[#136A5B] text-[11px] font-bold inline-flex items-center gap-1"
                        >
                          <Package className="w-3 h-3" />
                          Proses
                        </button>
                      )}
                      {o.status !== "ready" && o.status !== "completed" && (
                        <button
                          type="button"
                          disabled={busyId === o.id}
                          onClick={() => updateOrder(o.id, { status: "ready" })}
                          className="px-3 py-1.5 rounded-full bg-[#C8F3D8] text-[#166534] text-[11px] font-bold"
                        >
                          Siap Diambil/Antar
                        </button>
                      )}
                      {o.status !== "completed" && (
                        <button
                          type="button"
                          disabled={busyId === o.id}
                          onClick={() =>
                            updateOrder(o.id, { status: "completed" })
                          }
                          className="px-3 py-1.5 rounded-full bg-[#187A69] text-white text-[11px] font-bold inline-flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          Selesai
                        </button>
                      )}
                      {o.payment_status !== "paid" && o.total_price > 0 && (
                        <button
                          type="button"
                          disabled={busyId === o.id}
                          onClick={() =>
                            updateOrder(o.id, { payment_status: "paid" })
                          }
                          className="px-3 py-1.5 rounded-full bg-[#FFF3B0] text-[#1D243B] text-[11px] font-bold border border-[#1D243B]"
                        >
                          Tandai Lunas
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
