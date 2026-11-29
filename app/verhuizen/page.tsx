import type { Metadata } from "next";
import { Widget } from "@/app/widget/[companyId]/widget";
import { MARKT_SCAN_COMPANY_ID } from "@/lib/markt";

// Marketplace-flow: foto's, inboedel, adressen, opties, kies je verhuizer, boeken. Nog niet openbaar.
export const metadata: Metadata = {
  title: { absolute: "Bereken je verhuisprijs · moverAI" },
  robots: { index: false, follow: false },
};

export default function VerhuizenPage() {
  // De scan loopt via moverAI zelf; de prijzen worden daarna per verhuizer berekend.
  const company = {
    id: MARKT_SCAN_COMPANY_ID,
    name: "moverAI",
    logoUrl: null,
    primaryColor: "#1f9d55",
    phone: null,
    serviceType: "verhuizen" as const,
  };
  return (
    <div className="mx-auto w-full max-w-md bg-white sm:shadow-xl sm:ring-1 sm:ring-slate-200">
      <Widget company={company} markt />
    </div>
  );
}
