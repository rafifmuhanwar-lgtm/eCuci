"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  Building2,
  Check,
  Copy,
  ExternalLink,
  History,
  KeyRound,
  MapPin,
  MessageCircle,
  Plus,
  Tag,
  Trash2,
  Truck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import {
  CashShift,
  CustomerProfile,
  DepositMutation,
  LaundryOrder,
  PromoCode,
  StoreData,
  StoreStaff,
  formatRupiah,
} from "@/lib/types";

export type OperationsModalKind =
  | null
  | "shifts"
  | "staff"
  | "promos"
  | "courier"
  | "branches"
  | "deposit_history";

interface Props {
  modal: OperationsModalKind;
  asPage?: boolean;
  onClose: () => void;
  store: StoreData;
  stores: StoreData[];
  orders: LaundryOrder[];
  selectedCustomer?: CustomerProfile | null;
  onRefreshStore: () => Promise<void>;
  onUpdateOrderStatus: (orderId: string, status: string) => Promise<void>;
  onToast: (msg: string) => void;
}

export default function OwnerOperationsPanel({
  modal,
  asPage = false,
  onClose,
  store,
  stores,
  orders,
  selectedCustomer,
  onRefreshStore,
  onUpdateOrderStatus,
  onToast,
}: Props) {
  // Shifts (#5)
  const [shifts, setShifts] = useState<CashShift[]>([]);
  const [activeShift, setActiveShift] = useState<CashShift | null>(null);
  const [liveExpected, setLiveExpected] = useState<number>(0);
  const [openingCash, setOpeningCash] = useState("100000");
  const [actualCash, setActualCash] = useState("");
  const [shiftNotes, setShiftNotes] = useState("");

  // Staff (#6)
  const [staffList, setStaffList] = useState<StoreStaff[]>([]);
  const [staffName, setStaffName] = useState("");
  const [staffRole, setStaffRole] = useState<"kasir" | "kurir">("kasir");
  const [staffPin, setStaffPin] = useState("");
  const [copiedStaffLink, setCopiedStaffLink] = useState(false);

  // Promos (#8)
  const [promos, setPromos] = useState<PromoCode[]>([]);
  const [promoCode, setPromoCode] = useState("");
  const [promoType, setPromoType] = useState<"percent" | "fixed">("percent");
  const [promoVal, setPromoVal] = useState("10");
  const [promoMin, setPromoMin] = useState("0");
  const [promoMax, setPromoMax] = useState("0");
  const [promoLimit, setPromoLimit] = useState("0");

  // Courier (#12)
  const [courierTab, setCourierTab] = useState<"pickup" | "delivery">("pickup");

  // Deposit History (#7)
  const [mutations, setMutations] = useState<DepositMutation[]>([]);

  // Branches (#15)
  const [branchName, setBranchName] = useState("");
  const [branchSlug, setBranchSlug] = useState("");
  const [branchAddress, setBranchAddress] = useState("");
  const [busy, setBusy] = useState(false);

  const loadData = async () => {
    if (!modal) return;
    if (modal === "shifts") {
      const r = await fetch("/api/admin/shifts");
      if (r.ok) {
        const d = await r.json();
        setShifts(d.shifts ?? []);
        setActiveShift(d.active_shift ?? null);
        setLiveExpected(d.live_expected_cash ?? 0);
        if (d.live_expected_cash !== null && d.live_expected_cash !== undefined) {
          setActualCash(String(d.live_expected_cash));
        }
      }
    } else if (modal === "staff") {
      const r = await fetch("/api/admin/staff");
      if (r.ok) {
        const d = await r.json();
        setStaffList(d.staff ?? []);
      }
    } else if (modal === "promos") {
      const r = await fetch("/api/admin/promos");
      if (r.ok) {
        const d = await r.json();
        setPromos(d.promos ?? []);
      }
    } else if (modal === "deposit_history" && selectedCustomer?.id) {
      const r = await fetch(
        `/api/admin/customer-deposit?customer_id=${encodeURIComponent(
          selectedCustomer.id
        )}`
      );
      if (r.ok) {
        const d = await r.json();
        setMutations(d.mutations ?? []);
      }
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modal, selectedCustomer?.id]);

  if (!modal) return null;

  const pickupOrders = orders.filter(
    (o) => o.pickup_type === "pickup_delivery" && o.status === "received"
  );
  const deliveryOrders = orders.filter(
    (o) =>
      o.pickup_type === "pickup_delivery" &&
      (o.status === "ready" || o.status === "delivering")
  );

  const titleText =
    modal === "shifts"
      ? "Tutup Kasir & Shift"
      : modal === "staff"
      ? "Pegawai (Kasir & Kurir)"
      : modal === "promos"
      ? "Kode Promo & Diskon"
      : modal === "courier"
      ? "Tugas Kurir Hari Ini"
      : modal === "branches"
      ? "Multi-Cabang Laundry"
      : `Mutasi Deposit — ${selectedCustomer?.name ?? ""}`;

  const bodyContent = (
    <div className={asPage ? "space-y-4" : "p-5 overflow-y-auto space-y-4"}>
          {/* #5 SHIFTS */}
          {modal === "shifts" && (
            <>
              {!activeShift ? (
                <div className="bg-[#F4FAF8] rounded-2xl p-4 border border-[#CFE0D9] space-y-3">
                  <p className="text-xs font-bold text-[#1D243B]">
                    Buka Shift Kasir Baru
                  </p>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#5C6970] mb-1">
                      Modal Awal Laci Kasir (Rp)
                    </label>
                    <input
                      type="number"
                      value={openingCash}
                      onChange={(e) => setOpeningCash(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#CFE0D9] text-sm font-bold"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        const r = await fetch("/api/admin/shifts", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            opening_cash: Number(openingCash) || 0,
                          }),
                        });
                        const d = await r.json();
                        if (!r.ok) onToast(d.error ?? "Gagal buka shift");
                        else {
                          onToast("Shift kasir dibuka!");
                          await loadData();
                        }
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="w-full py-2.5 rounded-full bg-[#187A69] text-white text-xs font-bold doobi-btn"
                  >
                    Buka Shift Sekarang
                  </button>
                </div>
              ) : (
                <div className="bg-[#FFF3B0] rounded-2xl p-4 border border-[#1D243B] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#D9F4EE] text-[#136A5B] text-[10px] font-bold border border-[#136A5B]">
                      Shift Sedang Berjalan
                    </span>
                    <span className="text-[11px] text-[#5A5330]">
                      Buka:{" "}
                      {new Date(activeShift.opened_at).toLocaleTimeString(
                        "id-ID",
                        { hour: "2-digit", minute: "2-digit" }
                      )}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="bg-white rounded-xl p-2.5 border border-[#1D243B]/20">
                      <p className="text-[10px] text-[#5C6970]">Modal Awal</p>
                      <p className="font-bold text-[#1D243B]">
                        {formatRupiah(activeShift.opening_cash)}
                      </p>
                    </div>
                    <div className="bg-white rounded-xl p-2.5 border border-[#1D243B]/20">
                      <p className="text-[10px] text-[#5C6970]">
                        Estimasi Kas Sistem
                      </p>
                      <p className="font-bold text-[#136A5B]">
                        {formatRupiah(liveExpected)}
                      </p>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#1D243B] mb-1">
                      Uang Fisik di Laci Saat Ini (Rp)
                    </label>
                    <input
                      type="number"
                      value={actualCash}
                      onChange={(e) => setActualCash(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#1D243B] text-sm font-bold"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Catatan tutup kasir (opsional)"
                    value={shiftNotes}
                    onChange={(e) => setShiftNotes(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#CFE0D9] text-xs"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        const r = await fetch("/api/admin/shifts", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            id: activeShift.id,
                            actual_cash: Number(actualCash) || 0,
                            notes: shiftNotes,
                          }),
                        });
                        const d = await r.json();
                        if (!r.ok) onToast(d.error ?? "Gagal tutup shift");
                        else {
                          onToast("Shift kasir ditutup & direkonsiliasi!");
                          setShiftNotes("");
                          await loadData();
                        }
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="w-full py-2.5 rounded-full bg-[#1D243B] text-white text-xs font-bold doobi-btn"
                  >
                    Tutup Shift & Hitung Selisih
                  </button>
                </div>
              )}

              <div className="space-y-2">
                <p className="text-xs font-bold text-[#1D243B]">
                  Riwayat Tutup Kasir
                </p>
                {shifts.filter((s) => s.status === "closed").length === 0 ? (
                  <p className="text-xs text-[#5C6970]">
                    Belum ada riwayat shift yang ditutup.
                  </p>
                ) : (
                  shifts
                    .filter((s) => s.status === "closed")
                    .map((s) => (
                      <div
                        key={s.id}
                        className="p-3 rounded-2xl bg-[#F4FAF8] border border-[#CFE0D9] text-xs space-y-1"
                      >
                        <div className="flex justify-between font-bold text-[#1D243B]">
                          <span>
                            {new Date(s.opened_at).toLocaleDateString("id-ID", {
                              day: "numeric",
                              month: "short",
                            })}
                          </span>
                          <span
                            className={
                              (s.difference ?? 0) === 0
                                ? "text-[#136A5B]"
                                : (s.difference ?? 0) > 0
                                ? "text-blue-700"
                                : "text-red-600"
                            }
                          >
                            Selisih: {(s.difference ?? 0) >= 0 ? "+" : ""}
                            {formatRupiah(s.difference ?? 0)}
                          </span>
                        </div>
                        <div className="flex justify-between text-[11px] text-[#5C6970]">
                          <span>Sistem: {formatRupiah(s.expected_cash)}</span>
                          <span>Fisik: {formatRupiah(s.actual_cash ?? 0)}</span>
                        </div>
                      </div>
                    ))
                )}
              </div>
            </>
          )}

          {/* #6 STAFF */}
          {modal === "staff" && (
            <>
              <div className="p-3 rounded-2xl bg-[#FFF3B0] border border-[#1D243B] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-[#1D243B]">
                    Link Login Pegawai (Kasir & Kurir)
                  </p>
                  <p className="text-[10px] text-[#5A5330] truncate">
                    /staff?slug={store.slug}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const url = `${window.location.origin}/staff?slug=${store.slug}`;
                    await navigator.clipboard.writeText(url);
                    setCopiedStaffLink(true);
                    setTimeout(() => setCopiedStaffLink(false), 2000);
                  }}
                  className="px-3 py-1.5 rounded-full bg-white text-[11px] font-bold border border-[#1D243B] inline-flex items-center gap-1 shrink-0"
                >
                  {copiedStaffLink ? (
                    <Check className="w-3 h-3" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  {copiedStaffLink ? "Tersalin" : "Salin Link"}
                </button>
              </div>

              <div className="bg-[#F4FAF8] rounded-2xl p-4 border border-[#CFE0D9] space-y-2.5">
                <p className="text-xs font-bold text-[#1D243B]">
                  Tambah Pegawai Baru
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Nama pegawai"
                    value={staffName}
                    onChange={(e) => setStaffName(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-white border border-[#CFE0D9] text-xs font-semibold"
                  />
                  <select
                    value={staffRole}
                    onChange={(e) =>
                      setStaffRole(e.target.value as "kasir" | "kurir")
                    }
                    className="px-3 py-2 rounded-xl bg-white border border-[#CFE0D9] text-xs font-bold"
                  >
                    <option value="kasir">Kasir</option>
                    <option value="kurir">Kurir</option>
                  </select>
                </div>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <KeyRound className="w-3.5 h-3.5 text-[#5C6970] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="PIN 4–6 angka (misal: 1234)"
                      value={staffPin}
                      onChange={(e) =>
                        setStaffPin(e.target.value.replace(/\D/g, ""))
                      }
                      className="w-full pl-8 pr-3 py-2 rounded-xl bg-white border border-[#CFE0D9] text-xs font-bold"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        const r = await fetch("/api/admin/staff", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            name: staffName,
                            role: staffRole,
                            pin: staffPin,
                          }),
                        });
                        const d = await r.json();
                        if (!r.ok) onToast(d.error ?? "Gagal tambah pegawai");
                        else {
                          setStaffName("");
                          setStaffPin("");
                          onToast("Pegawai ditambahkan!");
                          await loadData();
                        }
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-[#187A69] text-white text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Simpan
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {staffList.map((st) => (
                  <div
                    key={st.id}
                    className="p-3 rounded-2xl bg-white border border-[#CFE0D9] flex items-center justify-between"
                  >
                    <div>
                      <p className="text-xs font-bold text-[#1D243B]">
                        {st.name}{" "}
                        <span className="ml-1 px-2 py-0.5 rounded-full bg-[#D9F4EE] text-[#136A5B] text-[10px] uppercase">
                          {st.role}
                        </span>
                      </p>
                      <p className="text-[11px] text-[#5C6970]">
                        PIN: {st.pin ?? "••••"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch(`/api/admin/staff?id=${st.id}`, {
                          method: "DELETE",
                        });
                        await loadData();
                      }}
                      className="p-2 rounded-xl bg-red-50 text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* #8 PROMOS */}
          {modal === "promos" && (
            <>
              <div className="bg-[#F4FAF8] rounded-2xl p-4 border border-[#CFE0D9] space-y-2.5">
                <p className="text-xs font-bold text-[#1D243B]">
                  Buat Kode Promo Baru
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="KODE (misal: HEMAT10)"
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                    className="px-3 py-2 rounded-xl bg-white border border-[#CFE0D9] text-xs font-bold uppercase"
                  />
                  <select
                    value={promoType}
                    onChange={(e) =>
                      setPromoType(e.target.value as "percent" | "fixed")
                    }
                    className="px-3 py-2 rounded-xl bg-white border border-[#CFE0D9] text-xs font-bold"
                  >
                    <option value="percent">Diskon Persen (%)</option>
                    <option value="fixed">Potongan Rupiah (Rp)</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-[#5C6970]">
                      Nilai Diskon ({promoType === "percent" ? "%" : "Rp"})
                    </label>
                    <input
                      type="number"
                      value={promoVal}
                      onChange={(e) => setPromoVal(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl bg-white border border-[#CFE0D9] text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-[#5C6970]">
                      Min. Transaksi (Rp)
                    </label>
                    <input
                      type="number"
                      value={promoMin}
                      onChange={(e) => setPromoMin(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl bg-white border border-[#CFE0D9] text-xs font-bold"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-[#5C6970]">
                      Maks. Potongan (0 = bebas)
                    </label>
                    <input
                      type="number"
                      value={promoMax}
                      onChange={(e) => setPromoMax(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl bg-white border border-[#CFE0D9] text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-[#5C6970]">
                      Kuota Pakai (0 = bebas)
                    </label>
                    <input
                      type="number"
                      value={promoLimit}
                      onChange={(e) => setPromoLimit(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl bg-white border border-[#CFE0D9] text-xs font-bold"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const r = await fetch("/api/admin/promos", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          code: promoCode,
                          discount_type: promoType,
                          discount_value: Number(promoVal) || 0,
                          min_order: Number(promoMin) || 0,
                          max_discount: Number(promoMax) || 0,
                          usage_limit: Number(promoLimit) || 0,
                        }),
                      });
                      const d = await r.json();
                      if (!r.ok) onToast(d.error ?? "Gagal buat promo");
                      else {
                        setPromoCode("");
                        onToast("Kode promo dibuat!");
                        await loadData();
                      }
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="w-full py-2 rounded-full bg-[#187A69] text-white text-xs font-bold"
                >
                  Simpan Kode Promo
                </button>
              </div>

              <div className="space-y-2">
                {promos.map((p) => (
                  <div
                    key={p.id}
                    className="p-3 rounded-2xl bg-white border border-[#CFE0D9] flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-xs font-bold text-[#1D243B]">
                        {p.code}{" "}
                        <span className="text-[#187A69]">
                          (
                          {p.discount_type === "percent"
                            ? `${p.discount_value}%`
                            : formatRupiah(p.discount_value)}
                          )
                        </span>
                      </p>
                      <p className="text-[10px] text-[#5C6970]">
                        Min: {formatRupiah(p.min_order)} • Terpakai:{" "}
                        {p.used_count}
                        {p.usage_limit > 0 ? `/${p.usage_limit}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch("/api/admin/promos", {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              id: p.id,
                              is_active: !p.is_active,
                            }),
                          });
                          await loadData();
                        }}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                          p.is_active
                            ? "bg-[#D9F4EE] text-[#136A5B]"
                            : "bg-gray-100 text-gray-500"
                        }`}
                      >
                        {p.is_active ? "Aktif" : "Nonaktif"}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch(`/api/admin/promos?id=${p.id}`, {
                            method: "DELETE",
                          });
                          await loadData();
                        }}
                        className="p-1.5 rounded-xl bg-red-50 text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* #12 COURIER TASKS */}
          {modal === "courier" && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCourierTab("pickup")}
                  className={`py-2 rounded-xl text-xs font-bold border ${
                    courierTab === "pickup"
                      ? "bg-[#187A69] text-white border-[#1D243B]"
                      : "bg-[#F4FAF8] text-[#1D243B] border-[#CFE0D9]"
                  }`}
                >
                  Jemput ({pickupOrders.length})
                </button>
                <button
                  type="button"
                  onClick={() => setCourierTab("delivery")}
                  className={`py-2 rounded-xl text-xs font-bold border ${
                    courierTab === "delivery"
                      ? "bg-[#187A69] text-white border-[#1D243B]"
                      : "bg-[#F4FAF8] text-[#1D243B] border-[#CFE0D9]"
                  }`}
                >
                  Antar ({deliveryOrders.length})
                </button>
              </div>
              <div className="space-y-2.5">
                {(courierTab === "pickup" ? pickupOrders : deliveryOrders)
                  .length === 0 ? (
                  <p className="text-xs text-center text-[#5C6970] py-6">
                    Tidak ada tugas kurir pada kategori ini.
                  </p>
                ) : (
                  (courierTab === "pickup" ? pickupOrders : deliveryOrders).map(
                    (o) => {
                      const waPhone = o.customer_phone.startsWith("0")
                        ? "62" + o.customer_phone.slice(1)
                        : o.customer_phone;
                      return (
                        <div
                          key={o.id}
                          className="p-3.5 rounded-2xl bg-[#F4FAF8] border border-[#CFE0D9] space-y-2"
                        >
                          <div className="flex justify-between items-start">
                            <div>
                              <p className="text-[10px] font-bold text-[#187A69]">
                                #{o.order_code}
                              </p>
                              <p className="text-xs font-bold text-[#1D243B]">
                                {o.customer_name}
                              </p>
                            </div>
                            <span className="text-[11px] font-bold text-[#1D243B]">
                              {o.total_price > 0
                                ? formatRupiah(o.total_price)
                                : "Belum timbang"}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#5C6970] flex items-start gap-1">
                            <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#187A69]" />
                            {o.customer_address}
                          </p>
                          <div className="flex gap-2">
                            <a
                              href={`https://wa.me/${waPhone}`}
                              target="_blank"
                              rel="noreferrer"
                              className="flex-1 py-1.5 rounded-xl bg-white border border-[#CFE0D9] text-[11px] font-bold text-[#136A5B] flex items-center justify-center gap-1"
                            >
                              <MessageCircle className="w-3 h-3" />
                              WA
                            </a>
                            <a
                              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                                o.customer_address
                              )}`}
                              target="_blank"
                              rel="noreferrer"
                              className="flex-1 py-1.5 rounded-xl bg-white border border-[#CFE0D9] text-[11px] font-bold text-[#3D2C8D] flex items-center justify-center gap-1"
                            >
                              <ExternalLink className="w-3 h-3" />
                              Maps
                            </a>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateOrderStatus(
                                  o.id,
                                  courierTab === "pickup"
                                    ? "washing"
                                    : "completed"
                                )
                              }
                              className="flex-1 py-1.5 rounded-xl bg-[#187A69] text-white text-[11px] font-bold"
                            >
                              {courierTab === "pickup" ? "Dijemput" : "Selesai"}
                            </button>
                          </div>
                        </div>
                      );
                    }
                  )
                )}
              </div>
            </>
          )}

          {/* #7 DEPOSIT HISTORY */}
          {modal === "deposit_history" && (
            <div className="space-y-2">
              {mutations.length === 0 ? (
                <p className="text-xs text-center text-[#5C6970] py-6">
                  Belum ada riwayat mutasi deposit untuk member ini.
                </p>
              ) : (
                mutations.map((m) => (
                  <div
                    key={m.id}
                    className="p-3 rounded-2xl bg-[#F4FAF8] border border-[#CFE0D9] flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#1D243B]">
                        {m.notes || (m.type === "topup" ? "Top Up" : "Pemakaian")}
                      </p>
                      <p className="text-[10px] text-[#5C6970]">
                        {new Date(m.created_at).toLocaleString("id-ID", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                    <div className="text-right">
                      <p
                        className={`font-bold ${
                          m.type === "topup"
                            ? "text-[#136A5B]"
                            : "text-red-600"
                        }`}
                      >
                        {m.type === "topup" ? "+" : "-"}
                        {formatRupiah(m.amount)}
                      </p>
                      <p className="text-[10px] text-[#5C6970]">
                        Sisa: {formatRupiah(m.balance_after)}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* #15 MULTI-BRANCH */}
          {modal === "branches" && (
            <>
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#1D243B]">
                  Daftar Cabang Milik Anda ({stores.length})
                </p>
                {stores.map((s) => (
                  <div
                    key={s.id}
                    className={`p-3 rounded-2xl border flex items-center justify-between ${
                      s.id === store.id
                        ? "bg-[#D9F4EE] border-[#187A69]"
                        : "bg-white border-[#CFE0D9]"
                    }`}
                  >
                    <div>
                      <p className="text-xs font-bold text-[#1D243B]">
                        {s.name}
                      </p>
                      <p className="text-[10px] text-[#5C6970]">/{s.slug}</p>
                    </div>
                    {s.id === store.id ? (
                      <span className="px-2.5 py-1 rounded-full bg-[#187A69] text-white text-[10px] font-bold">
                        Aktif
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            const r = await fetch("/api/admin/store", {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ switch_store_id: s.id }),
                            });
                            if (r.ok) {
                              onToast(`Pindah ke cabang ${s.name}`);
                              await onRefreshStore();
                              onClose();
                            }
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="px-3 py-1 rounded-full bg-[#FFF3B0] border border-[#1D243B] text-[10px] font-bold"
                      >
                        Buka Cabang
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="bg-[#F4FAF8] rounded-2xl p-4 border border-[#CFE0D9] space-y-2.5">
                <p className="text-xs font-bold text-[#1D243B]">
                  + Tambah Cabang Baru
                </p>
                <input
                  type="text"
                  placeholder="Nama Cabang (misal: LaundryApip Cabang 2)"
                  value={branchName}
                  onChange={(e) => setBranchName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#CFE0D9] text-xs font-semibold"
                />
                <input
                  type="text"
                  placeholder="Slug URL (misal: laundryapip-2)"
                  value={branchSlug}
                  onChange={(e) => setBranchSlug(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#CFE0D9] text-xs font-semibold"
                />
                <input
                  type="text"
                  placeholder="Alamat Cabang"
                  value={branchAddress}
                  onChange={(e) => setBranchAddress(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#CFE0D9] text-xs font-semibold"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const r = await fetch("/api/admin/store", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          create_branch: true,
                          name: branchName,
                          slug: branchSlug,
                          whatsapp: store.whatsapp,
                          address: branchAddress || store.address,
                        }),
                      });
                      const d = await r.json();
                      if (!r.ok) onToast(d.error ?? "Gagal buat cabang");
                      else {
                        setBranchName("");
                        setBranchSlug("");
                        setBranchAddress("");
                        onToast("Cabang baru berhasil dibuat!");
                        await onRefreshStore();
                        onClose();
                      }
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="w-full py-2.5 rounded-full bg-[#187A69] text-white text-xs font-bold"
                >
                  Buat Cabang Baru
                </button>
              </div>
            </>
          )}
        </div>
  );

  if (asPage) {
    return (
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="font-display text-xl font-bold text-[#1D243B]">
              {titleText}
            </h1>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-full bg-white text-xs font-bold text-[#1D243B] doobi-btn inline-flex items-center gap-1 shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali</span>
          </button>
        </div>
        {bodyContent}
      </section>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-[460px] max-h-[88vh] bg-white rounded-t-[28px] sm:rounded-[28px] doobi-card flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EAF4F0] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            {modal === "shifts" && <Wallet className="w-5 h-5 text-[#187A69]" />}
            {modal === "staff" && <Users className="w-5 h-5 text-[#187A69]" />}
            {modal === "promos" && <Tag className="w-5 h-5 text-[#187A69]" />}
            {modal === "courier" && <Truck className="w-5 h-5 text-[#187A69]" />}
            {modal === "branches" && (
              <Building2 className="w-5 h-5 text-[#187A69]" />
            )}
            {modal === "deposit_history" && (
              <History className="w-5 h-5 text-[#3D2C8D]" />
            )}
            <h3 className="font-display text-base font-bold text-[#1D243B]">
              {titleText}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F4FAF8] border border-[#CFE0D9] flex items-center justify-center text-[#1D243B]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {bodyContent}
      </div>
    </div>
  );
}
