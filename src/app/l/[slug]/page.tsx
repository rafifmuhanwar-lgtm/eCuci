import { Suspense } from "react";
import CustomerLinkInBio from "@/components/CustomerLinkInBio";

async function StoreLinkContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <CustomerLinkInBio slug={slug} />;
}

export default function StoreLinkInBioPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#EAF4F0] flex items-center justify-center">
          <div className="px-5 py-3 rounded-2xl bg-[#FFF3B0] doobi-card-sm text-sm font-bold text-[#1D243B]">
            Memuat halaman laundry...
          </div>
        </div>
      }
    >
      <StoreLinkContent params={params} />
    </Suspense>
  );
}
