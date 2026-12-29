import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { EcuciLogo } from "@/components/EcuciIllustrations";
import { PoweredByKreaWords } from "@/components/PoweredByKreaWords";

export default function PrivacyPolicyPage() {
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
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D9F4EE] border border-[#1D243B] text-xs font-bold text-[#136A5B]">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Dokumen Resmi Platform</span>
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1D243B]">
              Kebijakan Privasi eCuci
            </h1>
            <p className="text-xs text-[#5C6970]">
              Pembaruan Terakhir: 30 Desember 2026 • Pengelola: CV. KreaWords
              Pte.Ltd.
            </p>
          </div>

          <div className="space-y-5 text-sm text-[#3D4E49] leading-relaxed">
            <section className="space-y-1.5">
              <h2 className="font-display text-base font-bold text-[#1D243B]">
                1. Pendahuluan
              </h2>
              <p>
                eCuci (yang dikelola dan ditenagai oleh{" "}
                <strong>CV. KreaWords Pte.Ltd.</strong>) menghargai privasi
                pemilik usaha laundry maupun pelanggan akhir yang menggunakan
                layanan Link-in-Bio, kasir, dan sistem pembayaran kami. Kebijakan
                Privasi ini menjelaskan bagaimana kami mengumpulkan, menggunakan,
                menyimpan, dan melindungi data Anda.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="font-display text-base font-bold text-[#1D243B]">
                2. Data yang Kami Kumpulkan
              </h2>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  <strong>Data Pemilik Laundry (Google OAuth):</strong> Nama
                  akun, alamat email Google, informasi identitas toko (nama
                  laundry, slug URL, nomor WhatsApp, alamat, link Google Maps),
                  serta data rekening bank / e-wallet untuk pencairan saldo.
                </li>
                <li>
                  <strong>Data Pelanggan Laundry (Tanpa Login):</strong> Nama,
                  nomor HP, alamat penjemputan/pengantaran, catatan pesanan, dan
                  riwayat saldo deposit member pada toko terkait.
                </li>
                <li>
                  <strong>Data Transaksi &amp; Pembayaran:</strong> Detail
                  pesanan, berat/jumlah cucian, metode pembayaran (Tunai, QRIS,
                  Deposit Member), kode unik transaksi, serta foto bukti transfer
                  apabila dikirimkan secara sukarela saat kendala pembayaran.
                </li>
                <li>
                  <strong>Data Teknis:</strong> Log aktivitas dasar sistem untuk
                  keamanan, pencegahan penyalahgunaan, dan pemecahan masalah.
                </li>
              </ul>
            </section>

            <section className="space-y-1.5">
              <h2 className="font-display text-base font-bold text-[#1D243B]">
                3. Tujuan Penggunaan Data
              </h2>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  Menjalankan operasional pemesanan laundry, kasir manual, nota
                  digital, dan pelacakan status cucian.
                </li>
                <li>
                  Memproses pembayaran QRIS dinamis, pencatatan settlement H+1,
                  pencairan dana ke rekening pemilik, dan saldo deposit member.
                </li>
                <li>
                  Mengirimkan notifikasi transaksi atau verifikasi pembayaran
                  kepada admin/pemilik toko yang berwenang.
                </li>
                <li>
                  Menyusun laporan keuangan, rekap pengeluaran, dan statistik
                  operasional khusus untuk toko masing-masing.
                </li>
              </ul>
            </section>

            <section className="space-y-1.5">
              <h2 className="font-display text-base font-bold text-[#1D243B]">
                4. Penyimpanan, Keamanan, &amp; Pembagian Data
              </h2>
              <p>
                Data disimpan secara aman menggunakan infrastruktur basis data
                terenkripsi (Supabase) dengan pembatasan akses per toko. Kami{" "}
                <strong>tidak pernah menjual atau menyewakan</strong> data
                pribadi pemilik maupun pelanggan kepada pihak ketiga untuk
                kepentingan iklan. Data hanya diteruskan ke layanan pendukung
                yang diperlukan untuk operasional inti (seperti Google Auth
                untuk login pemilik dan Telegram Bot untuk notifikasi internal
                verifikasi transaksi).
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="font-display text-base font-bold text-[#1D243B]">
                5. Hak Pengguna &amp; Penghapusan Data
              </h2>
              <p>
                Pemilik toko dapat memperbarui profil toko, layanan, rekening
                pencairan, dan data pelanggan langsung melalui dashboard admin.
                Permintaan penghapusan akun atau data tertentu dapat diajukan
                melalui kontak layanan pelanggan resmi kami.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="font-display text-base font-bold text-[#1D243B]">
                6. Kontak Pengelola
              </h2>
              <p>
                Jika ada pertanyaan terkait Kebijakan Privasi ini, silakan
                hubungi tim <strong>eCuci / CV. KreaWords Pte.Ltd.</strong>{" "}
                melalui pusat bantuan resmi yang tertera di platform.
              </p>
            </section>
          </div>
        </div>

        <div className="flex items-center justify-center gap-4 text-xs font-bold">
          <Link
            href="/syarat-ketentuan"
            className="text-[#187A69] hover:underline"
          >
            Lihat Syarat &amp; Ketentuan →
          </Link>
        </div>

        <PoweredByKreaWords />
      </main>
    </div>
  );
}
