import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Crown,
  Sparkles,
  Store,
} from "lucide-react";
import {
  EcuciLogo,
  StorefrontIllustration,
  WashingMachineHeroIllustration,
} from "./EcuciIllustrations";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#EAF4F0] text-[#1D243B]">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-[#EAF4F0]/90 backdrop-blur border-b border-[#D4E6DF]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <EcuciLogo size="md" />

          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-[#3A4A45]">
            <a href="#fitur" className="hover:text-[#1D243B] transition-colors">
              Fitur
            </a>
            <a href="#harga" className="hover:text-[#1D243B] transition-colors">
              Paket SaaS
            </a>
            <a
              href="#cara-kerja"
              className="hover:text-[#1D243B] transition-colors"
            >
              Cara Kerja
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/admin/login"
              className="px-4 py-2 rounded-full bg-[#187A69] text-white text-xs font-bold doobi-btn inline-flex items-center gap-1.5"
            >
              <Store className="w-3.5 h-3.5" />
              <span>Masuk / Daftar</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-16">
        {/* Hero Section */}
        <section className="grid md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FFF3B0] doobi-card-sm text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5 text-[#188B77]" />
              <span>Platform Link-in-Bio & Kasir Laundry</span>
            </div>

            <h1 className="font-display text-3xl sm:text-5xl font-bold leading-[1.12] tracking-tight text-[#1D243B]">
              Satu Link untuk Semua Urusan Laundry Kamu.
            </h1>

            <p className="text-sm sm:text-base text-[#3D4E49] leading-relaxed max-w-xl">
              Buat Link-in-Bio khusus laundry kamu dalam hitungan menit.
              Pelanggan pesan, bayar QRIS, dan pantau cucian{" "}
              <strong className="text-[#1D243B]">tanpa bikin akun</strong>,
              sementara kamu kelola order dan saldo dari satu dashboard.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/admin/login"
                className="px-6 py-3 rounded-full bg-[#187A69] text-white text-sm font-bold doobi-btn inline-flex items-center gap-2"
              >
                <span>Mulai Gratis dengan Google</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#harga"
                className="px-5 py-3 rounded-full bg-white text-[#1D243B] text-sm font-bold doobi-btn inline-flex items-center gap-2"
              >
                <span>Lihat Paket & Biaya</span>
              </a>
            </div>
          </div>

          {/* Hero Preview Card */}
          <div className="md:col-span-5">
            <div className="bg-[#F8FCFA] rounded-[28px] p-5 doobi-card space-y-4">
              <div className="flex items-center justify-between bg-white px-3.5 py-2 rounded-full border border-[#1D243B] text-xs font-bold">
                <span className="text-[#5C6970]">ecuci.id/l/nama-toko</span>
                <span className="px-2 py-0.5 rounded-full bg-[#D9F4EE] text-[#187A69] text-[10px]">
                  Link Bio
                </span>
              </div>

              <div className="bg-[#FFF3B0] rounded-2xl p-3.5 border-[1.5px] border-[#1D243B]">
                <p className="text-[11px] font-semibold text-[#5A5330]">
                  Sapaan Personal Pelanggan
                </p>
                <p className="font-display text-lg font-bold text-[#1D243B]">
                  Hey, Pelanggan! 👋
                </p>
                <p className="text-[11px] text-[#3A3B47]">
                  Tanpa email & password • Tersimpan otomatis via No. HP
                </p>
              </div>

              <div className="bg-[#D9F4EE] rounded-2xl p-4 border-[1.5px] border-[#1D243B] flex items-center justify-between gap-2">
                <div>
                  <p className="font-display text-base font-bold text-[#1D243B] leading-snug">
                    Pakaian Bersih Tanpa Ribet!
                  </p>
                  <span className="inline-block mt-2 px-3 py-1.5 rounded-full bg-[#187A69] text-white text-[11px] font-bold border border-[#1D243B]">
                    + Buat Pesanan →
                  </span>
                </div>
                <WashingMachineHeroIllustration />
              </div>
            </div>
          </div>
        </section>

        {/* 2 Sides Feature Section */}
        <section id="fitur" className="grid md:grid-cols-2 gap-6">
          <div className="bg-white rounded-3xl p-6 doobi-card space-y-4">
            <div className="flex items-center justify-between">
              <span className="px-3 py-1 rounded-full bg-[#D9F4EE] border border-[#1D243B] text-xs font-bold">
                Untuk Pelanggan
              </span>
              <WashingMachineHeroIllustration />
            </div>
            <h2 className="font-display text-2xl font-bold text-[#1D243B]">
              Pesan & Bayar QRIS Tanpa Login
            </h2>
            <ul className="space-y-2.5 text-sm text-[#3D4E49]">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#188B77] shrink-0 mt-0.5" />
                <span>
                  Cukup isi <strong>Nama, Nomor HP, dan Alamat</strong>—otomatis
                  tersimpan untuk order berikutnya.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#188B77] shrink-0 mt-0.5" />
                <span>
                  Pantau progres cucian real-time (
                  <em>Diterima → Dicuci → Disetrika → Selesai</em>).
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#188B77] shrink-0 mt-0.5" />
                <span>
                  Bayar praktis pakai <strong>QRIS</strong> dengan verifikasi
                  otomatis.
                </span>
              </li>
            </ul>
          </div>

          <div className="bg-white rounded-3xl p-6 doobi-card space-y-4">
            <div className="flex items-center justify-between">
              <span className="px-3 py-1 rounded-full bg-[#FFF3B0] border border-[#1D243B] text-xs font-bold">
                Untuk Pemilik Laundry
              </span>
              <StorefrontIllustration />
            </div>
            <h2 className="font-display text-2xl font-bold text-[#1D243B]">
              Dashboard Laundry, Kasir, & QR Code
            </h2>
            <ul className="space-y-2.5 text-sm text-[#3D4E49]">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#188B77] shrink-0 mt-0.5" />
                <span>
                  Login instan pakai <strong>Google Auth</strong> dan langsung
                  buat link toko unikmu.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#188B77] shrink-0 mt-0.5" />
                <span>
                  Dana pembayaran QRIS pelanggan aman di{" "}
                  <strong>Saldo Terkelola Otomatis</strong> dan siap ditarik kapan saja setelah H+1.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#188B77] shrink-0 mt-0.5" />
                <span>
                  Catat transaksi manual walk-in, atur layanan, dan kirim update
                  ke WhatsApp 1-klik.
                </span>
              </li>
            </ul>
          </div>
        </section>

        {/* Paket SaaS: Free vs Langganan 99k */}
        <section id="harga" className="space-y-5">
          <div className="text-center max-w-xl mx-auto space-y-1">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1D243B]">
              Pilih Mode Sesuai Skala Laundry
            </h2>
            <p className="text-sm text-[#3D4E49]">
              Mulai gratis tanpa biaya bulanan, atau langganan untuk bebas biaya
              penarikan dan bonus ribuan token.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {/* Mode Free */}
            <div className="bg-white rounded-3xl p-6 doobi-card space-y-4 flex flex-col justify-between">
              <div className="space-y-3">
                <span className="inline-block px-3 py-1 rounded-full bg-[#D9F4EE] border border-[#1D243B] text-xs font-bold">
                  Mode Free
                </span>
                <div className="flex items-baseline gap-1">
                  <span className="font-display text-3xl font-bold text-[#1D243B]">
                    Rp0
                  </span>
                  <span className="text-xs text-[#5C6970]">/bulan</span>
                </div>
                <ul className="space-y-2 text-sm text-[#3D4E49] pt-2">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#188B77] shrink-0 mt-0.5" />
                    <span>Link-in-Bio pelanggan & QR Code toko gratis</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#188B77] shrink-0 mt-0.5" />
                    <span>
                      Penarikan saldo kena biaya layanan{" "}
                      <strong>2%</strong>
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#188B77] shrink-0 mt-0.5" />
                    <span>
                      Transaksi kasir manual pakai <strong>Token Poin</strong>{" "}
                      (2 poin/trx, deposit min. Rp1.000 = 10 poin)
                    </span>
                  </li>
                </ul>
              </div>
              <Link
                href="/admin/login"
                className="w-full py-3 rounded-full bg-white text-[#1D243B] text-sm font-bold doobi-btn text-center"
              >
                Mulai Mode Free
              </Link>
            </div>

            {/* Mode Langganan 99k */}
            <div className="bg-[#FFF3B0] rounded-3xl p-6 doobi-card space-y-4 flex flex-col justify-between">
              <div className="space-y-3">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1D243B] text-white text-xs font-bold">
                  <Crown className="w-3.5 h-3.5 text-[#FFD447]" />
                  <span>Mode Langganan Pro</span>
                </span>
                <div className="flex items-baseline gap-1">
                  <span className="font-display text-3xl font-bold text-[#1D243B]">
                    Rp99.000
                  </span>
                  <span className="text-xs text-[#5A5330]">/bulan</span>
                </div>
                <ul className="space-y-2 text-sm text-[#1D243B] pt-2">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#187A69] shrink-0 mt-0.5" />
                    <span>
                      <strong>Bebas biaya penarikan saldo (0%)</strong> — cair
                      utuh 100%
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#187A69] shrink-0 mt-0.5" />
                    <span>
                      Gratis <strong>1.000 Token Poin</strong> setiap bulan untuk
                      transaksi manual
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#187A69] shrink-0 mt-0.5" />
                    <span>
                      Semua fitur Link-in-Bio, QR Code, & pembayaran QRIS
                      otomatis
                    </span>
                  </li>
                </ul>
              </div>
              <Link
                href="/admin/login"
                className="w-full py-3 rounded-full bg-[#187A69] text-white text-sm font-bold doobi-btn text-center"
              >
                Daftar & Aktifkan Pro →
              </Link>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section
          id="cara-kerja"
          className="bg-[#D9F4EE] rounded-3xl p-6 sm:p-8 doobi-card space-y-5"
        >
          <h2 className="font-display text-2xl font-bold text-[#1D243B]">
            Cara Pakai dalam 3 Langkah
          </h2>
          <div className="grid sm:grid-cols-3 gap-4">
            {[
              {
                step: "1",
                title: "Masuk dengan Google",
                desc: "Pemilik laundry login cepat pakai akun Google lalu buat slug link tokonya.",
              },
              {
                step: "2",
                title: "Bagikan Link & QR",
                desc: "Tempel link unik tokomu di bio Instagram/WhatsApp atau cetak QR di meja kasir.",
              },
              {
                step: "3",
                title: "Terima Order & Cairkan",
                desc: "Pelanggan pesan & bayar QRIS otomatis, saldo otomatis masuk dan siap ditarik.",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="bg-white rounded-2xl p-4 border-[1.5px] border-[#1D243B] space-y-1.5"
              >
                <span className="inline-flex w-7 h-7 rounded-full bg-[#FFF3B0] border border-[#1D243B] items-center justify-center text-xs font-bold">
                  {item.step}
                </span>
                <h3 className="font-display text-base font-bold text-[#1D243B]">
                  {item.title}
                </h3>
                <p className="text-xs text-[#3D4E49] leading-relaxed">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-[#D4E6DF] bg-white/60 py-6 mt-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#5C6970]">
          <EcuciLogo size="sm" />
          <p>eCuci — Platform Link-in-Bio & Manajemen Laundry</p>
          <Link
            href="/admin/login"
            className="font-semibold text-[#1D243B] hover:text-[#188B77]"
          >
            Login Pemilik (Google)
          </Link>
        </div>
      </footer>
    </div>
  );
}
