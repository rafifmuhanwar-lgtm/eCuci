"use client";

import React, { useEffect, useState } from "react";
import { Megaphone, X } from "lucide-react";
import { EcuciLogo } from "./EcuciIllustrations";
import { PlatformSettings } from "@/lib/types";

export default function GlobalBroadcastModal() {
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem("ecuci_broadcast_dismissed") === "1") return;
    } catch {
      // Ignore
    }

    fetch("/api/platform-settings")
      .then((r) => r.json())
      .then((res) => {
        const s: PlatformSettings | undefined = res.settings;
        if (s?.broadcast_enabled && s.broadcast_message?.trim()) {
          setSettings(s);
          setOpen(true);
        }
      })
      .catch(() => {});
  }, []);

  const handleClose = () => {
    setOpen(false);
    try {
      sessionStorage.setItem("ecuci_broadcast_dismissed", "1");
    } catch {
      // Ignore
    }
  };

  if (!open || !settings) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#1D243B]/45 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="w-full max-w-[420px] bg-[#F8FCFA] rounded-3xl p-6 doobi-card space-y-4">
        <div className="flex items-center justify-between gap-3">
          <EcuciLogo size="sm" />
          <button
            type="button"
            onClick={handleClose}
            aria-label="Tutup pengumuman"
            className="w-8 h-8 shrink-0 rounded-full bg-white border-[1.5px] border-[#1D243B] shadow-[2px_2px_0px_#1D243B] hover:bg-[#FEE2E2] hover:text-[#991B1B] active:translate-y-0.5 transition-all flex items-center justify-center text-[#1D243B]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="bg-[#FFF3B0] rounded-2xl p-4 border-[1.5px] border-[#1D243B] space-y-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1D243B]">
            <Megaphone className="w-4 h-4 text-[#B45309]" />
            <span>{settings.broadcast_title || "Pengumuman Resmi"}</span>
          </div>
          <p className="text-xs text-[#2D2A1E] whitespace-pre-line leading-relaxed">
            {settings.broadcast_message}
          </p>
        </div>

        <button
          type="button"
          onClick={handleClose}
          className="w-full py-2.5 rounded-full bg-[#187A69] text-white text-xs font-bold doobi-btn"
        >
          Mengerti
        </button>
      </div>
    </div>
  );
}
