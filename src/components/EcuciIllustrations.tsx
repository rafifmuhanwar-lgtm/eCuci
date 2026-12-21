import React from "react";

export function EcuciLogo({ size = "md" }: { size?: "sm" | "md" }) {
  const heightClass = size === "sm" ? "h-7" : "h-9";

  return (
    <div className="inline-flex items-center select-none">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/ecuci-logo.png"
        alt="eCuci Logo"
        className={`${heightClass} w-auto object-contain`}
      />
    </div>
  );
}

export function WashingMachineHeroIllustration() {
  return (
    <svg
      viewBox="0 0 160 150"
      fill="none"
      className="w-32 h-32 sm:w-36 sm:h-36 shrink-0"
      aria-hidden="true"
    >
      {/* Sparkles */}
      <path
        d="M28 30L30.5 36.5L37 39L30.5 41.5L28 48L25.5 41.5L19 39L25.5 36.5L28 30Z"
        fill="#FFF3B0"
        stroke="#1D243B"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="138" cy="24" r="4" fill="#FFF3B0" stroke="#1D243B" strokeWidth="1.5" />
      <circle cx="146" cy="40" r="2.5" fill="#7CE0CE" stroke="#1D243B" strokeWidth="1.3" />

      {/* Folded clothes stack on top */}
      <rect
        x="62"
        y="12"
        width="44"
        height="11"
        rx="4"
        fill="#E9E4FF"
        stroke="#1D243B"
        strokeWidth="2"
      />
      <rect
        x="58"
        y="23"
        width="52"
        height="11"
        rx="4"
        fill="#7CE0CE"
        stroke="#1D243B"
        strokeWidth="2"
      />

      {/* Washing machine body */}
      <rect
        x="48"
        y="34"
        width="74"
        height="94"
        rx="12"
        fill="#FFFFFF"
        stroke="#1D243B"
        strokeWidth="2.2"
      />
      {/* Top control panel */}
      <path d="M48 53H122" stroke="#1D243B" strokeWidth="2" />
      <rect
        x="56"
        y="40"
        width="18"
        height="7"
        rx="2.5"
        fill="#D9F4EE"
        stroke="#1D243B"
        strokeWidth="1.5"
      />
      <circle cx="102" cy="43.5" r="3.5" fill="#FFF3B0" stroke="#1D243B" strokeWidth="1.5" />
      <circle cx="112" cy="43.5" r="2" fill="#1D243B" />

      {/* Drum */}
      <circle
        cx="85"
        cy="88"
        r="24"
        fill="#EFF7F4"
        stroke="#1D243B"
        strokeWidth="2.2"
      />
      <circle
        cx="85"
        cy="88"
        r="17"
        fill="#7CE0CE"
        stroke="#1D243B"
        strokeWidth="1.8"
      />
      {/* Water wave inside drum */}
      <path
        d="M69 90C74 85 80 94 85 89C90 84 96 93 101 88C101 97 94 104 85 104C76 104 69 97 69 90Z"
        fill="#249D88"
      />
      <circle cx="79" cy="81" r="2.2" fill="#FFFFFF" />
      <circle cx="91" cy="79" r="1.5" fill="#FFFFFF" />

      {/* Laundry basket on bottom-left */}
      <path
        d="M18 96H56L51 128H23L18 96Z"
        fill="#FFF3B0"
        stroke="#1D243B"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M24 106H50M25 116H49" stroke="#1D243B" strokeWidth="1.6" strokeLinecap="round" />
      <path
        d="M25 96C26 88 33 86 38 91C42 86 49 88 50 96"
        fill="#E9E4FF"
        stroke="#1D243B"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function StorefrontIllustration() {
  return (
    <svg
      viewBox="0 0 110 96"
      fill="none"
      className="w-20 h-20 shrink-0"
      aria-hidden="true"
    >
      <rect
        x="16"
        y="34"
        width="78"
        height="50"
        rx="8"
        fill="#FFFFFF"
        stroke="#1D243B"
        strokeWidth="2"
      />
      {/* Awning */}
      <path
        d="M10 34L18 16H92L100 34H10Z"
        fill="#7CE0CE"
        stroke="#1D243B"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M32 16L29 34M55 16V34M78 16L81 34" stroke="#1D243B" strokeWidth="1.8" />
      {/* Door & Window */}
      <rect
        x="26"
        y="46"
        width="24"
        height="38"
        rx="4"
        fill="#FFF3B0"
        stroke="#1D243B"
        strokeWidth="2"
      />
      <rect
        x="58"
        y="46"
        width="26"
        height="22"
        rx="4"
        fill="#D9F4EE"
        stroke="#1D243B"
        strokeWidth="2"
      />
      <circle cx="44" cy="66" r="2" fill="#1D243B" />
    </svg>
  );
}

export function ServiceFlatIcon({
  iconKey,
}: {
  iconKey: "shirt" | "washer" | "bolt" | "scooter";
}) {
  if (iconKey === "shirt") {
    return (
      <div className="w-11 h-11 rounded-xl bg-[#D9F4EE] border-[1.5px] border-[#1D243B] flex items-center justify-center shrink-0">
        <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6">
          <path
            d="M8.5 4L5 6.5L3 10L6 11.5L7.5 9.5V20H16.5V9.5L18 11.5L21 10L19 6.5L15.5 4C14.8 5.2 13.5 6 12 6C10.5 6 9.2 5.2 8.5 4Z"
            fill="#7CE0CE"
            stroke="#1D243B"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    );
  }

  if (iconKey === "washer") {
    return (
      <div className="w-11 h-11 rounded-xl bg-[#E9E4FF] border-[1.5px] border-[#1D243B] flex items-center justify-center shrink-0">
        <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6">
          <rect
            x="4"
            y="3"
            width="16"
            height="18"
            rx="3"
            fill="#FFFFFF"
            stroke="#1D243B"
            strokeWidth="1.7"
          />
          <path d="M4 8H20" stroke="#1D243B" strokeWidth="1.5" />
          <circle
            cx="12"
            cy="14"
            r="4"
            fill="#7CE0CE"
            stroke="#1D243B"
            strokeWidth="1.6"
          />
        </svg>
      </div>
    );
  }

  if (iconKey === "bolt") {
    return (
      <div className="w-11 h-11 rounded-xl bg-[#FFF3B0] border-[1.5px] border-[#1D243B] flex items-center justify-center shrink-0">
        <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6">
          <path
            d="M13 2L4.5 13.5H11.5L10.5 22L19.5 10.5H12.5L13 2Z"
            fill="#FFD447"
            stroke="#1D243B"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    );
  }

  return (
    <div className="w-11 h-11 rounded-xl bg-[#D9F4EE] border-[1.5px] border-[#1D243B] flex items-center justify-center shrink-0">
      <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6">
        <circle cx="6.5" cy="17" r="2.5" fill="#FFF3B0" stroke="#1D243B" strokeWidth="1.6" />
        <circle cx="17.5" cy="17" r="2.5" fill="#FFF3B0" stroke="#1D243B" strokeWidth="1.6" />
        <path
          d="M9 17H15M14 7H16.5L18.5 14H9.5L8 10H13"
          stroke="#1D243B"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="4" y="8" width="5" height="4" rx="1" fill="#7CE0CE" stroke="#1D243B" strokeWidth="1.5" />
      </svg>
    </div>
  );
}
