"use client";

import React from "react";

export function formatThousandsIdr(value: string | number): string {
  const digits = String(value ?? "").replace(/\D/g, "");
  if (!digits) return "";
  return new Intl.NumberFormat("id-ID").format(Number(digits));
}

export function parseThousandsIdr(formatted: string): string {
  return formatted.replace(/\D/g, "");
}

interface IdrInputProps {
  value: string | number;
  onValueChange: (rawDigits: string) => void;
  placeholder?: string;
  required?: boolean;
  className?: string;
  inputClassName?: string;
}

/**
 * Input nominal Rupiah dengan pemisah ribuan otomatis (misal 7000 -> 7.000) dan prefix Rp.
 */
export function IdrInput({
  value,
  onValueChange,
  placeholder = "0",
  required,
  className = "rounded-xl bg-white border border-[#CFE0D9] focus-within:border-[#1D243B]",
  inputClassName = "text-xs font-bold py-2.5 pr-3",
}: IdrInputProps) {
  const display = formatThousandsIdr(value);

  return (
    <div className={`flex items-center overflow-hidden ${className}`}>
      <span className="pl-3 pr-1.5 text-xs font-bold text-[#187A69] select-none shrink-0">
        Rp.
      </span>
      <input
        type="text"
        inputMode="numeric"
        placeholder={placeholder}
        value={display}
        required={required}
        onChange={(e) => onValueChange(parseThousandsIdr(e.target.value))}
        className={`w-full bg-transparent focus:outline-none ${inputClassName}`}
      />
    </div>
  );
}
