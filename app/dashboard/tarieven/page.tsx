import type { Metadata } from "next";
import Link from "next/link";
import { requireAdminCompany } from "@/lib/current-company";
import { normalizeServiceType } from "@/lib/companies";
import { PageHeader } from "../page-header";
import { TariffForm } from "./tariff-form";
import { calculatePrice } from "@/lib/pricing";
import { SAMPLE_HOMES } from "@/app/widget/[companyId]/sample-homes";

export const metadata: Metadata = { title: "Tarieven" };

export default async function TariffPage() {
  const company = await requireAdminCompany();
  const serviceType = normalizeServiceType(company.serviceType);

  // Voorbeelden onder de schuif: wat een klant betaalt voor een gewone woning, bij 15 km
  // en zonder extra opties. Berekend op 100%; de schuif rekent het in de browser mee.
  const voorbeelden = SAMPLE_HOMES.map((h) => ({
    title: h.title,
    areaM2: h.areaM2,
    m3: h.volume,
    totalCents: calculatePrice(
      { ...company, priceFactor: "1.00" },
      {
        inventory: [{ name: "Inboedel", quantity: 1, volumeM3: h.volume, category: "meubel" }],
        distanceKm: 15,
        options: { packing: false, assembly: false, boxes: false, storageMonths: 0 },
      },
    ).totalCents,
  }));

  return (
    <>
      <PageHeader
        title="Tarieven"
        description={
          <>
            Alle bedragen zijn exclusief btw. De widget rekent hiermee de offerteprijs uit;
            wijzigingen gelden direct voor nieuwe aanvragen.
            {serviceType === "beide" && (
              <>
                {" "}
                Je biedt verhuizen én ontruimen aan; dat wijzig je bij{" "}
                <Link href="/dashboard/instellingen" className="text-primary underline">
                  Bedrijf
                </Link>
                .
              </>
            )}
          </>
        }
      />
      <TariffForm company={company} serviceType={serviceType} voorbeelden={voorbeelden} />
    </>
  );
}
