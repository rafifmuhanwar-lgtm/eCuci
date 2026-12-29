"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ImagePlus,
  Send,
  ShieldCheck,
} from "lucide-react";
import { EcuciLogo } from "./EcuciIllustrations";
import { PoweredByKreaWords } from "./PoweredByKreaWords";
import { PaymentIntent, formatRupiah } from "@/lib/types";

interface QrisDetailResponse {
  intent: PaymentIntent;
  store_name: string;
  store_slug: string;
  order_code: string | null;
  news_label: string;
  qris_slot: "qris1" | "qris2";
  qris_label: string;
  qris_payload: string | null;
  qris_static_image: string | null;
}

export default function QrisCheckoutPage({
  intentId,
  returnTo,
}: {
  intentId: string;
  returnTo: string;
}) {
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<QrisDetailResponse | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [step, setStep] = useState<"pay" | "checking">("pay");
  const [submittingConfirm, setSubmittingConfirm] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState<string | null>(null);
  const [proofNote, setProofNote] = useState("");
  const [proofSent, setProofSent] = useState(false);
  const [sendingProof, setSendingProof] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [remainingText, setRemainingText] = useState("");

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const fetchDetail = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/payment/qris/create?intentId=${encodeURIComponent(intentId)}`
      );
      if (!res.ok) {
        setLoading(false);
        return;
      }
      const data: QrisDetailResponse = await res.json();
      setDetail(data);
      if (data.qris_payload) {
        const img = await QRCode.toDataURL(data.qris_payload, {
          width: 320,
          margin: 2,
          color: { dark: "#1D243B", light: "#FFFFFF" },
        });
        setQrDataUrl(img);
      } else if (data.qris_static_image) {
        setQrDataUrl(data.qris_static_image);
      }
    } finally {
      setLoading(false);
    }
  }, [intentId]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  // Polling status pembayaran setiap 4 detik selama masih PENDING
  useEffect(() => {
    if (!detail || detail.intent.status !== "PENDING") return;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(
          `/api/payment/qris/create?intentId=${encodeURIComponent(intentId)}`
        );
        if (!res.ok) return;
        const data: QrisDetailResponse = await res.json();
        setDetail(data);
      } catch {
        // Ignore transient network errors
      }
    }, 4000);
    return () => clearInterval(timer);
  }, [detail, intentId]);

  // Countdown masa berlaku tagihan
  useEffect(() => {
    if (!detail || detail.intent.status !== "PENDING") return;
    const updateTimer = () => {
      const diff =
        new Date(detail.intent.expires_at).getTime() - Date.now();
      if (diff <= 0) {
        setRemainingText("Kedaluwarsa");
        return;
      }
      const hours = Math.floor(diff / 3600000);
      const mins = Math.floor((diff % 3600000) / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      setRemainingText(
        `${String(hours).padStart(2, "0")}:${String(mins).padStart(
          2,
          "0"
        )}:${String(secs).padStart(2, "0")}`
      );
    };
    updateTimer();
    const t = setInterval(updateTimer, 1000);
    return () => clearInterval(t);
  }, [detail]);

  const handleCopyNominal = async () => {
    if (!detail) return;
    try {
      await navigator.clipboard.writeText(String(detail.intent.total_amount));
      showToast("Nominal pas disalin!");
    } catch {
      showToast("Gagal menyalin nominal.");
    }
  };

  const handleAlreadyPaid = async () => {
    if (!detail) return;
    setSubmittingConfirm(true);
    try {
      const fd = new FormData();
      fd.append("intent_id", detail.intent.id);
      fd.append("action", "confirm");
      await fetch("/api/payment/qris/proof", { method: "POST", body: fd });
      setStep("checking");
    } finally {
      setSubmittingConfirm(false);
    }
  };

  const handleCancelQris = async () => {
    if (!detail) return;
    setCancelling(true);
    try {
      const res = await fetch("/api/payment/qris/create", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          intent_id: detail.intent.id,
          action: "cancel",
        }),
      });
      const data = await res.json();
      if (res.ok && data.intent) {
        setDetail((prev) => (prev ? { ...prev, intent: data.intent } : prev));
        showToast("Pembayaran QRIS dibatalkan.");
      } else {
        showToast(data.error ?? "Gagal membatalkan tagihan.");
      }
    } finally {
      setCancelling(false);
    }
  };

  const handleSelectProofFile = (file: File | null) => {
    setProofFile(file);
    if (!file) {
      setProofPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setProofPreview(url);
  };

  const handleSendProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    if (!proofFile && !proofNote.trim()) {
      showToast("Ambil foto bukti atau tulis catatan kendala terlebih dahulu.");
      return;
    }
    setSendingProof(true);
    try {
      const fd = new FormData();
      fd.append("intent_id", detail.intent.id);
      fd.append("action", "proof");
      if (proofNote.trim()) fd.append("note", proofNote.trim());
      if (proofFile) fd.append("file", proofFile);
      const res = await fetch("/api/payment/qris/proof", {
        method: "POST",
        body: fd,
      });
      if (res.ok) {
        setProofSent(true);
        showToast("Bukti transfer terkirim ke Admin Telegram!");
      } else {
        showToast("Gagal mengirim bukti.");
      }
    } finally {
      setSendingProof(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#EAF4F0] flex items-center justify-center p-4">
        <div className="px-5 py-3 rounded-2xl bg-[#FFF3B0] doobi-card-sm text-sm font-bold text-[#1D243B]">
          Menyiapkan halaman pembayaran QRIS...
        </div>
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="min-h-screen bg-[#EAF4F0] flex items-center justify-center p-4">
        <div className="w-full max-w-[420px] bg-white rounded-3xl p-6 doobi-card text-center space-y-3">
          <h1 className="font-display text-lg font-bold text-[#1D243B]">
            Tagihan QRIS Tidak Ditemukan
          </h1>
          <Link
            href={returnTo}
            className="inline-flex px-5 py-2.5 rounded-full bg-[#187A69] text-white text-xs font-bold doobi-btn"
          >
            Kembali
          </Link>
        </div>
      </div>
    );
  }

  const { intent } = detail;

  return (
    <div className="min-h-screen bg-[#EAF4F0] flex justify-center sm:py-6 sm:px-4">
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#FFF3B0] text-[#1D243B] text-xs font-bold doobi-card-sm">
          {toast}
        </div>
      )}

      <div className="w-full max-w-[460px] min-h-screen sm:min-h-[780px] bg-[#F8FCFA] sm:rounded-[32px] sm:border-[1.5px] sm:border-[#1D243B] sm:shadow-[6px_6px_0px_#1D243B] flex flex-col justify-between overflow-hidden">
        <header className="px-5 pt-4 pb-3 flex items-center justify-between border-b border-[#E5F0EC] bg-white">
          <Link
            href={returnTo}
            className="px-3 py-1.5 rounded-full bg-[#F8FCFA] text-xs font-bold text-[#1D243B] doobi-btn inline-flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali</span>
          </Link>
          <EcuciLogo size="sm" />
          <span className="px-2.5 py-1 rounded-full bg-[#D9F4EE] border border-[#1D243B] text-[10px] font-bold text-[#136A5B]">
            {detail.qris_label}
          </span>
        </header>

        <main className="flex-1 p-5 space-y-4">
          {/* Berita Pembayaran */}
          <div className="bg-white rounded-2xl p-4 doobi-card-sm space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#5C6970]">
              Berita Pembayaran
            </p>
            <p className="text-sm font-bold text-[#1D243B]">
              {detail.news_label}
            </p>
          </div>

          {intent.status === "PAID" ? (
            <div className="bg-[#C8F3D8] rounded-3xl p-6 doobi-card text-center space-y-3">
              <div className="w-14 h-14 mx-auto rounded-full bg-white border-[1.5px] border-[#1D243B] flex items-center justify-center text-[#166534]">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h1 className="font-display text-xl font-bold text-[#166534]">
                Pembayaran Berhasil!
              </h1>
              <p className="text-xs text-[#166534] leading-relaxed">
                Dana sebesar <strong>{formatRupiah(intent.total_amount)}</strong>{" "}
                untuk <strong>{detail.news_label}</strong> sudah terkonfirmasi
                lunas.
              </p>
              <div className="pt-2 flex flex-col gap-2">
                {detail.order_code && (
                  <Link
                    href={`/tiket/${detail.order_code}`}
                    className="w-full py-2.5 rounded-full bg-white text-[#1D243B] text-xs font-bold doobi-btn"
                  >
                    Lihat Nota Digital →
                  </Link>
                )}
                <Link
                  href={returnTo}
                  className="w-full py-2.5 rounded-full bg-[#187A69] text-white text-xs font-bold doobi-btn"
                >
                  Kembali ke Halaman Utama
                </Link>
              </div>
            </div>
          ) : intent.status === "EXPIRED" ? (
            <div className="bg-[#FEE2E2] rounded-3xl p-6 doobi-card text-center space-y-3">
              <h1 className="font-display text-lg font-bold text-[#991B1B]">
                Tagihan Kedaluwarsa / Dibatalkan
              </h1>
              <p className="text-xs text-[#991B1B]">
                Silakan kembali dan buat tagihan QRIS baru.
              </p>
              <Link
                href={returnTo}
                className="inline-flex px-5 py-2.5 rounded-full bg-white text-[#1D243B] text-xs font-bold doobi-btn"
              >
                Kembali
              </Link>
            </div>
          ) : step === "pay" ? (
            <>
              {/* Nominal Transfer Pas */}
              <div className="bg-[#FFF3B0] rounded-3xl p-4 doobi-card space-y-2 text-center">
                <div className="flex items-center justify-between text-[11px] font-bold text-[#5A5330]">
                  <span>Transfer Nominal Pas</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {remainingText || "24:00:00"}
                  </span>
                </div>
                <p className="font-display text-3xl font-bold text-[#1D243B]">
                  {formatRupiah(intent.total_amount)}
                </p>
                <div className="flex items-center justify-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#1D243B] text-[10px] font-bold text-[#1D243B]">
                    Termasuk Kode Unik Rp{intent.unique_code}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyNominal}
                    className="px-2.5 py-0.5 rounded-full bg-[#187A69] text-white text-[10px] font-bold inline-flex items-center gap-1"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Salin</span>
                  </button>
                </div>
              </div>

              {/* QRIS Code Card */}
              <div className="bg-white rounded-3xl p-5 doobi-card text-center space-y-3">
                <p className="text-xs font-bold text-[#1D243B]">
                  Scan QRIS di Aplikasi Bank / e-Wallet Mana Saja
                </p>
                {qrDataUrl && (
                  <div className="bg-white p-3 rounded-2xl border-[1.5px] border-[#1D243B] inline-block mx-auto">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={qrDataUrl}
                      alt="QRIS Pembayaran eCuci"
                      className="w-56 h-56 object-contain mx-auto"
                    />
                  </div>
                )}
                {detail.qris_static_image && (
                  <p className="text-[11px] font-semibold text-[#B45309]">
                    Masukkan nominal pas{" "}
                    <strong>{formatRupiah(intent.total_amount)}</strong> saat
                    membayar di aplikasi.
                  </p>
                )}
                <div className="flex gap-2 pt-1">
                  {qrDataUrl && (
                    <a
                      href={qrDataUrl}
                      download={`qris-${intent.id.slice(0, 8)}.png`}
                      className="flex-1 py-2.5 rounded-full bg-white text-[#1D243B] text-xs font-bold doobi-btn inline-flex items-center justify-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Simpan QR</span>
                    </a>
                  )}
                  <button
                    type="button"
                    disabled={submittingConfirm}
                    onClick={handleAlreadyPaid}
                    className="flex-[1.5] py-2.5 rounded-full bg-[#187A69] text-white text-xs font-bold doobi-btn disabled:opacity-60"
                  >
                    {submittingConfirm
                      ? "Mengirim..."
                      : "Saya Sudah Bayar →"}
                  </button>
                </div>
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={handleCancelQris}
                  className="w-full py-2 rounded-full bg-[#FEE2E2] text-[#991B1B] text-xs font-bold border border-[#1D243B] disabled:opacity-60"
                >
                  {cancelling ? "Membatalkan..." : "Batalkan Pembayaran"}
                </button>
              </div>
            </>
          ) : (
            /* Tahap 2: Menunggu Verifikasi + Upload Bukti Kendala */
            <div className="space-y-4">
              <div className="bg-[#D9F4EE] rounded-3xl p-5 doobi-card text-center space-y-2">
                <div className="w-12 h-12 mx-auto rounded-full bg-white border-[1.5px] border-[#1D243B] flex items-center justify-center text-[#187A69]">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <h2 className="font-display text-lg font-bold text-[#1D243B]">
                  Mengecek Pembayaranmu...
                </h2>
                <p className="text-[10px] text-[#7C7C7C] leading-relaxed font-medium">
                  Tunggu sebentar, sistem sedang memverifikasi pembayaran
                  Anda. Proses ini biasanya cepat. Jika status tidak berubah
                  setelah beberapa saat, silakan laporkan kendala jika diperlukan.
                </p>
                <button
                  type="button"
                  onClick={() => setStep("pay")}
                  className="text-[11px] font-bold text-[#187A69] underline pt-1"
                >
                  Lihat ulang kode QRIS
                </button>
              </div>

              {/* Kendala / Kirim Bukti Foto atau Kamera */}
              <form
                onSubmit={handleSendProof}
                className="bg-white rounded-3xl p-4 doobi-card-sm space-y-3 text-xs"
              >
                <div>
                  <p className="font-bold text-[#1D243B]">
                    Ada Kendala? Kirim Bukti!
                  </p>
                  <p className="text-[11px] text-[#5C6970]">
                    Foto langsung lewat kamera atau pilih screenshot bukti
                    bayar.
                  </p>
                </div>

                {proofSent ? (
                  <div className="bg-[#C8F3D8] rounded-2xl p-3.5 border border-[#1D243B] text-[#166534] font-semibold text-center">
                    ✅ Bukti berhasil dikirim! Mohon tunggu
                    konfirmasi ya.
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="py-2.5 px-3 rounded-xl bg-[#FFF3B0] border-[1.5px] border-[#1D243B] text-[#1D243B] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer">
                        <Camera className="w-4 h-4" />
                        <span>Kamera</span>
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          className="hidden"
                          onChange={(e) =>
                            handleSelectProofFile(e.target.files?.[0] ?? null)
                          }
                        />
                      </label>
                      <label className="py-2.5 px-3 rounded-xl bg-[#F8FCFA] border-[1.5px] border-[#1D243B] text-[#1D243B] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer">
                        <ImagePlus className="w-4 h-4" />
                        <span>Galeri / File</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) =>
                            handleSelectProofFile(e.target.files?.[0] ?? null)
                          }
                        />
                      </label>
                    </div>

                    {proofPreview && (
                      <div className="rounded-2xl overflow-hidden border border-[#1D243B] bg-[#F8FCFA] p-2 text-center">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={proofPreview}
                          alt="Preview Bukti Bayar"
                          className="max-h-48 mx-auto rounded-xl object-contain"
                        />
                      </div>
                    )}

                    <input
                      type="text"
                      placeholder="Catatan kendala (opsional)"
                      value={proofNote}
                      onChange={(e) => setProofNote(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#F8FCFA] border border-[#CFE0D9] focus:outline-none focus:border-[#1D243B]"
                    />

                    <button
                      type="submit"
                      disabled={sendingProof}
                      className="w-full py-2.5 rounded-full bg-[#1D243B] text-white font-bold doobi-btn inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>
                        {sendingProof
                          ? "Mengirim..."
                          : "Kirim Bukti"}
                      </span>
                    </button>
                  </>
                )}
              </form>
            </div>
          )}
        </main>

        <footer className="pb-4 px-5">
          <PoweredByKreaWords />
        </footer>
      </div>
    </div>
  );
}
