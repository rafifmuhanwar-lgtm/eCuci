import { Suspense } from "react";
import QrisCheckoutPage from "@/components/QrisCheckoutPage";

async function BayarContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const { id } = await params;
  const { returnTo } = await searchParams;
  const safeReturn =
    returnTo && returnTo.startsWith("/") ? returnTo : "/";

  return <QrisCheckoutPage intentId={id} returnTo={safeReturn} />;
}

export default function BayarQrisPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ returnTo?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#EAF4F0] flex items-center justify-center">
          <div className="px-5 py-3 rounded-2xl bg-[#FFF3B0] doobi-card-sm text-sm font-bold text-[#1D243B]">
            Menyiapkan halaman QRIS...
          </div>
        </div>
      }
    >
      <BayarContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
