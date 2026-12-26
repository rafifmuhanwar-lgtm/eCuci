import { Suspense } from "react";
import DigitalTicket from "@/components/DigitalTicket";

async function TicketContent({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <DigitalTicket code={code} />;
}

export default function TicketPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#EAF4F0] flex items-center justify-center">
          <div className="px-5 py-3 rounded-2xl bg-[#FFF3B0] doobi-card-sm text-sm font-bold text-[#1D243B]">
            Memuat Nota Digital...
          </div>
        </div>
      }
    >
      <TicketContent params={params} />
    </Suspense>
  );
}
