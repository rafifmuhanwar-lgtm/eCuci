import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import OwnerDashboard from "@/components/OwnerDashboard";
import { createServerSupabase } from "@/lib/supabase/server";

async function AdminContent() {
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

  const ownerName =
    (user.user_metadata?.full_name as string | undefined) ||
    (user.user_metadata?.name as string | undefined) ||
    user.email?.split("@")[0] ||
    null;

  return <OwnerDashboard ownerEmail={user.email} ownerName={ownerName} />;
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#EAF4F0] flex items-center justify-center">
          <div className="px-5 py-3 rounded-2xl bg-[#FFF3B0] doobi-card-sm text-sm font-bold text-[#1D243B]">
            Memuat Dashboard eCuci...
          </div>
        </div>
      }
    >
      <AdminContent />
    </Suspense>
  );
}
