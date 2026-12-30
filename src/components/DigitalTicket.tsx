"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toPng } from "html-to-image";
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  MapPin,
  Printer,
  Shirt,
} from "lucide-react";
import { EcuciLogo } from "./EcuciIllustrations";
import {
  LaundryOrder,
  ORDER_STATUS_META,
  ORDER_STEPS,
  formatRupiah,
} from "@/lib/types";

interface TicketStore {
  name: string;
  slug: string;
  address: string;
  whatsapp: string;
  maps_url?: string | null;
}

export default function DigitalTicket({ code }: { code: string }) {
  const ticketRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [order, setOrder] = useState<LaundryOrder | null>(null);
  const [store, setStore] = useState<TicketStore | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch(`/api/orders/${encodeURIComponent(code)}`)
      .then(async (r) => {
        if (!r.ok) {
          setNotFound(true);
          return;
        }
        const data = await r.json();
        setOrder(data.order);
        setStore(data.store);
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [code]);

  const handleDownloadPng = async () => {
    if (!ticketRef.current || !order) return;
    setDownloading(true);
    try {
      const dataUrl = await toPng(ticketRef.current, {
        pixelRatio: 2.5,
        backgroundColor: "#FFFFFF",
        cacheBust: true,
      });
      const link = document.createElement("a");
      link.download = `Nota-eCuci-${order.order_code}.png`;
      link.href = dataUrl;
      link.click();
    } finally {
      setDownloading(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#EAF4F0] flex items-center justify-center p-4">
        <div className="px-5 py-3 rounded-2xl bg-[#FFF3B0] doobi-card-sm text-sm font-bold text-[#1D243B]">
          Memuat Nota Digital...
        </div>
      </div>
    );
  }

  if (notFound || !order || !store) {
    return (
      <div className="min-h-screen bg-[#EAF4F0] flex items-center justify-center p-4">
        <div className="w-full max-w-[400px] bg-white rounded-3xl p-6 doobi-card text-center space-y-3">
          <EcuciLogo size="md" />
          <h1 className="font-display text-xl font-bold text-[#1D243B]">
            Nota Tidak Ditemukan
          </h1>
          <p className="text-xs text-[#5C6970]">
            Kode pesanan <strong>#{code}</strong> tidak ditemukan.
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

  const meta = ORDER_STATUS_META[order.status];

  return (
    <div className="min-h-screen bg-[#EAF4F0] flex flex-col items-center justify-center p-4 space-y-4">
      <div className="w-full max-w-[420px] flex items-center justify-between print:hidden">
        <Link
          href={`/${store.slug}`}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1D243B] hover:text-[#188B77]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke {store.name}</span>
        </Link>
        <button
          type="button"
          onClick={handleCopyLink}
          className="px-3 py-1.5 rounded-full bg-white text-xs font-bold doobi-btn inline-flex items-center gap-1.5"
        >
          <Copy className="w-3.5 h-3.5" />
          <span>{copied ? "Tersalin!" : "Salin Link"}</span>
        </button>
      </div>

      {/* Kartu Nota Digital (untuk Download PNG / Print) */}
      <div
        ref={ticketRef}
        className="w-full max-w-[420px] bg-white rounded-[28px] p-6 doobi-card space-y-5"
      >
        <div className="flex items-center justify-between border-b border-dashed border-[#CFE0D9] pb-4">
          <EcuciLogo size="sm" />
          <div className="text-right">
            <p className="text-xs font-bold text-[#1D243B]">{store.name}</p>
            <p className="text-[10px] text-[#5C6970] max-w-[180px] truncate">
              {store.address}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#D9F4EE] border-[1.5px] border-[#1D243B] flex items-center justify-center">
              <Shirt className="w-5 h-5 text-[#187A69]" />
            </div>
            <div>
              <p className="text-[11px] text-[#5C6970]">Kode Pesanan</p>
              <p className="font-display text-lg font-bold text-[#1D243B]">
                #{order.order_code}
              </p>
            </div>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-xs font-bold border border-[#1D243B] ${meta.bg} ${meta.text}`}
          >
            {meta.label}
          </span>
        </div>

        {/* 4-Step Progress Tracker */}
        <div className="bg-[#F8FCFA] rounded-2xl p-3.5 border border-[#DFECE7] grid grid-cols-4 gap-1">
          {ORDER_STEPS.map((step, idx) => {
            const isDone = idx <= meta.stepIndex;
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
                  className={`text-[10px] mt-1 font-semibold ${
                    isDone ? "text-[#1D243B]" : "text-[#8B9B95]"
                  }`}
                >
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>

        {/* Rincian */}
        <div className="space-y-2 text-xs border-t border-b border-dashed border-[#CFE0D9] py-4">
          <div className="flex justify-between">
            <span className="text-[#5C6970]">Pelanggan</span>
            <span className="font-bold text-[#1D243B]">
              {order.customer_name}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#5C6970]">Layanan</span>
            <span className="font-bold text-[#1D243B]">
              {order.service_name}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#5C6970]">Metode</span>
            <span className="font-bold text-[#1D243B]">
              {order.pickup_type === "pickup_delivery"
                ? "Antar Jemput"
                : "Antar Sendiri"}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#5C6970]">Berat / Qty</span>
            <span className="font-bold text-[#1D243B]">
              {order.is_weight_confirmed
                ? `${order.quantity} ${order.unit}`
                : "Menunggu Ditimbang"}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#5C6970]">Tanggal</span>
            <span className="font-semibold text-[#1D243B]">
              {new Date(order.created_at).toLocaleString("id-ID", {
                day: "numeric",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </div>
          {order.promo_code && (order.discount_amount ?? 0) > 0 && (
            <div className="flex justify-between text-[#136A5B]">
              <span>Promo ({order.promo_code})</span>
              <span className="font-bold">
                -{formatRupiah(order.discount_amount ?? 0)}
              </span>
            </div>
          )}
        </div>

        {/* Total & Status Bayar */}
        <div className="bg-[#FFF3B0] rounded-2xl p-3.5 border border-[#1D243B] flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold text-[#5A5330]">
              Total Tagihan
            </p>
            <p className="font-display text-xl font-bold text-[#1D243B]">
              {order.is_weight_confirmed
                ? formatRupiah(order.total_price)
                : "Belum Ditimbang"}
            </p>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-xs font-bold border border-[#1D243B] ${
              order.payment_status === "paid"
                ? "bg-[#C8F3D8] text-[#166534]"
                : "bg-white text-[#B45309]"
            }`}
          >
            {order.payment_status === "paid" ? "LUNAS" : "BELUM LUNAS"}
          </span>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="w-full max-w-[420px] grid grid-cols-2 gap-2.5 print:hidden">
        <button
          type="button"
          onClick={handleDownloadPng}
          disabled={downloading}
          className="py-2.5 px-4 rounded-full bg-[#7CE0CE] text-[#1D243B] text-xs font-bold doobi-btn inline-flex items-center justify-center gap-1.5"
        >
          <Download className="w-4 h-4" />
          <span>{downloading ? "Menyimpan..." : "Download PNG"}</span>
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="py-2.5 px-4 rounded-full bg-white text-[#1D243B] text-xs font-bold doobi-btn inline-flex items-center justify-center gap-1.5"
        >
          <Printer className="w-4 h-4" />
          <span>Print Nota</span>
        </button>
        {store.maps_url && (
          <a
            href={store.maps_url}
            target="_blank"
            rel="noopener noreferrer"
            className="col-span-2 py-2.5 px-4 rounded-full bg-[#187A69] text-white text-xs font-bold doobi-btn inline-flex items-center justify-center gap-1.5"
          >
            <MapPin className="w-4 h-4" />
            <span>Buka Lokasi Toko di Google Maps</span>
          </a>
        )}
      </div>
    </div>
  );
}
