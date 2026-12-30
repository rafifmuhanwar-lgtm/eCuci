import type { Metadata } from "next";
import { Fredoka, Plus_Jakarta_Sans } from "next/font/google";
import GlobalBroadcastModal from "@/components/GlobalBroadcastModal";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const fredoka = Fredoka({
  variable: "--font-fredoka",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  title: "eCuci — Laundry Kamu, Lebih Praktis",
  description:
    "Pesan laundry antar-jemput, pantau cucian real-time, dan simpan profil pelanggan tanpa ribet login.",
  icons: {
    icon: "/ecuci-icon.png",
    shortcut: "/ecuci-icon.png",
    apple: "/ecuci-icon.png",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${plusJakarta.variable} ${fredoka.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#EFF7F4] text-[#1D243B] selection:bg-[#FFF3B0] selection:text-[#1D243B]">
        <GlobalBroadcastModal />
        {children}
      </body>
    </html>
  );
}
