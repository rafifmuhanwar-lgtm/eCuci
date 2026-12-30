import { Suspense } from "react";
import StaffPortal from "@/components/StaffPortal";

export default function StaffPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#EAF4F0] flex items-center justify-center">
          <div className="px-5 py-3 rounded-2xl bg-[#FFF3B0] doobi-card-sm text-sm font-bold text-[#1D243B]">
            Memuat Portal Pegawai...
          </div>
        </div>
      }
    >
      <StaffPortal />
    </Suspense>
  );
}
