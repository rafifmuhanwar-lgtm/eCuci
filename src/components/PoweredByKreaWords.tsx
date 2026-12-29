import React from "react";

export function PoweredByKreaWords() {
  return (
    <div className="pt-2 pb-1 flex justify-center">
      <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#F3F5F4] border border-[#E5E7EB]">
        <span className="text-[11px] font-medium text-[#6B7280]">
          Ditenagai oleh
        </span>
        <div className="inline-flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/kreawords-logo.png"
            alt="CV. KreaWords Pte.Ltd."
            className="h-9 -my-1.5 w-auto object-contain"
          />
          <span className="font-display text-xs font-extrabold text-[#1D243B] tracking-tight">
            CV. KreaWords Pte.Ltd.
          </span>
        </div>
      </div>
    </div>
  );
}
