import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";
import { EcuciLogo } from "@/components/EcuciIllustrations";
import { PoweredByKreaWords } from "@/components/PoweredByKreaWords";

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#EAF4F0] text-[#1D243B]">
      <header className="sticky top-0 z-30 bg-[#EAF4F0]/90 backdrop-blur border-b border-[#D4E6DF]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/">
            <EcuciLogo size="md" />
          </Link>
          <Link
            href="/"
            className="px-4 py-2 rounded-full bg-white text-xs font-bold text-[#1D243B] doobi-btn inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Beranda</span>
          </Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
        <div className="bg-white rounded-3xl p-6 sm:p-8 doobi-card space-y-6">
          <div className="space-y-2 border-b border-[#EFF5F2] pb-5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF3B0] border border-[#1D243B] text-xs font-bold text-[#1D243B]">
              <FileText className="w-3.5 h-3.5" />
              <span>Ketentuan Layanan Platform</span>
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1D243B]">
              Syarat &amp; Ketentuan eCuci
            </h1>
            <p className="text-xs text-[#5C6970]">
              Pembaruan Terakhir: 30 Desember 2026 • Pengelola: CV. KreaWords
              Pte.Ltd.
            </p>
          </div>

          <div className="space-y-5 text-sm text-[#3D4E49] leading-relaxed">
            <section className="space-y-1.5">
              <h2 className="font-display text-base font-bold text-[#1D243B]">
                1. Ruang Lingkup Layanan
              </h2>
              <p>
                eCuci adalah platform perangkat lunak berbasis web (SaaS) yang
                menyediakan halaman pemesanan Link-in-Bio, sistem kasir laundry,
                pencatatan keuangan, deposit member, nota digital, serta
                integrasi pembayaran QRIS bagi pelaku usaha laundry. Dengan
                menggunakan eCuci, Anda menyetujui Syarat &amp; Ketentuan ini.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="font-display text-base font-bold text-[#1D243B]">
                2. Akun Pemilik &amp; Tanggung Jawab Toko
              </h2>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  Pemilik usaha wajib masuk menggunakan akun Google yang sah
                  dan memberikan data toko serta rekening pencairan yang benar.
                </li>
                <li>
                  Pemilik toko bertanggung jawab penuh atas kualitas layanan
                  laundry, tarif layanan, ongkos antar-jemput, ketepatan
                  penimbangan cucian, serta penyelesaian pesanan pelanggan.
                </li>
                <li>
                  Dilarang menggunakan platform untuk transaksi fiktif, pencucian
                  uang, atau aktivitas yang melanggar hukum di Indonesia.
                </li>
              </ul>
            </section>

            <section className="space-y-1.5">
              <h2 className="font-display text-base font-bold text-[#1D243B]">
                3. Paket Mode Free &amp; Mode Langganan Pro
              </h2>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  <strong>Mode Free (Rp0/bulan):</strong> Pencairan saldo
                  dikenakan biaya layanan platform sebesar <strong>2%</strong>.
                  Pencatatan transaksi kasir manual menggunakan{" "}
                  <strong>Token Poin</strong> (2 poin per transaksi manual;
                  deposit minimal Rp1.000 = 10 poin).
                </li>
                <li>
                  <strong>Mode Langganan Pro (Rp99.000/30 hari):</strong> Bebas
                  biaya pencairan saldo (<strong>0% fee</strong>) serta
                  mendapatkan bonus <strong>1.000 Token Poin</strong> setiap
                  aktivasi/perpanjangan.
                </li>
                <li>
                  Pembelian Token Poin dan Upgrade Paket Pro dapat dibayar
                  melalui QRIS maupun fitur <strong>Potong Saldo</strong> toko
                  yang tersedia.
                </li>
              </ul>
            </section>

            <section className="space-y-1.5">
              <h2 className="font-display text-base font-bold text-[#1D243B]">
                4. Pembayaran QRIS, Settlement H+1, &amp; Penarikan Saldo
              </h2>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  Setiap tagihan QRIS berlaku selama <strong>24 jam</strong>{" "}
                  dengan kode unik nominal untuk verifikasi otomatis (Payhook)
                  maupun verifikasi manual Admin melalui bukti transfer.
                </li>
                <li>
                  Dana pembayaran QRIS dari pelanggan akan masuk ke{" "}
                  <strong>Saldo Settlement H+1</strong> selama 24 jam sejak
                  terkonfirmasi lunas sebelum otomatis berpindah ke{" "}
                  <strong>Saldo Siap Ditarik</strong>.
                </li>
                <li>
                  Pengajuan pencairan dana hanya dapat dilakukan terhadap{" "}
                  <strong>Saldo Siap Ditarik</strong> sesuai batas minimal
                  penarikan ke rekening bank / e-wallet yang telah disimpan di
                  menu Pengaturan.
                </li>
              </ul>
            </section>

            <section className="space-y-1.5">
              <h2 className="font-display text-base font-bold text-[#1D243B]">
                5. Pembatalan &amp; Kendala Transaksi
              </h2>
              <p>
                Tagihan QRIS yang dibatalkan sebelum dibayar otomatis berstatus{" "}
                <code>EXPIRED</code> dan tidak masuk ke daftar pesanan aktif.
                Apabila terjadi kendala pembayaran QRIS yang sudah terdebet,
                pengguna dapat mengirimkan bukti transfer langsung melalui
                halaman pembayaran untuk ditinjau dan diverifikasi oleh Admin.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="font-display text-base font-bold text-[#1D243B]">
                6. Perubahan Ketentuan &amp; Hukum yang Berlaku
              </h2>
              <p>
                <strong>CV. KreaWords Pte.Ltd.</strong> berhak memperbarui
                Syarat &amp; Ketentuan maupun kebijakan biaya platform dengan
                pemberitahuan melalui sistem. Ketentuan ini tunduk dan
                ditafsirkan berdasarkan hukum Negara Republik Indonesia.
              </p>
            </section>
          </div>
        </div>

        <div className="flex items-center justify-center gap-4 text-xs font-bold">
          <Link href="/privasi" className="text-[#187A69] hover:underline">
            Lihat Kebijakan Privasi →
          </Link>
        </div>

        <PoweredByKreaWords />
      </main>
    </div>
  );
}
