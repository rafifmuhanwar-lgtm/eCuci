import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import MasterPortal from "@/components/MasterPortal";
import { createServerSupabase } from "@/lib/supabase/server";
import { isMasterAdminEmail } from "@/lib/supabase/master-auth";

async function MasterContent() {
  await connection();
  const supabase = await createServerSupabase();
  if (!supabase) {
    redirect("/admin/login");
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/admin/login");
  }

  if (!isMasterAdminEmail(user.email)) {
    return (
      <div className="min-h-screen bg-[#EAF4F0] flex items-center justify-center p-4">
        <div className="w-full max-w-[420px] bg-white rounded-3xl p-6 doobi-card text-center space-y-3">
          <h1 className="font-display text-xl font-bold text-[#1D243B]">
            Akses Master Portal Ditolak
          </h1>
          <p className="text-xs text-[#5C6970]">
            Email <strong>{user.email}</strong> tidak terdaftar di{" "}
            <code>MASTER_ADMIN_EMAILS</code>.
          </p>
          <Link
            href="/admin"
            className="inline-flex px-5 py-2.5 rounded-full bg-[#187A69] text-white text-xs font-bold doobi-btn"
          >
            Kembali ke Dashboard Pemilik
          </Link>
        </div>
      </div>
    );
  }

  return <MasterPortal adminEmail={user.email} />;
}

export default function MasterPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#EAF4F0] flex items-center justify-center">
          <div className="px-5 py-3 rounded-2xl bg-[#FFF3B0] doobi-card-sm text-sm font-bold text-[#1D243B]">
            Memuat Master Portal eCuci...
          </div>
        </div>
      }
    >
      <MasterContent />
    </Suspense>
  );
}
