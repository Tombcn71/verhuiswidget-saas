import type { Metadata } from "next";
import { requireAdminCompany } from "@/lib/current-company";
import { PageHeader } from "../page-header";
import { TariffForm } from "./tariff-form";
import { SAMPLE_HOMES } from "@/app/widget/[companyId]/sample-homes";

export const metadata: Metadata = { title: "Tarieven" };

export default async function TariffPage() {
  const company = await requireAdminCompany();

  // Gewone woningen onder de schuif; de prijs rekent het formulier live uit (schuif + velden).
  const voorbeelden = SAMPLE_HOMES.map((h) => ({ title: h.title, areaM2: h.areaM2, m3: h.volume }));

  return (
    <>
      <PageHeader
        title="Tarieven"
        description={
          <>
            Alle bedragen zijn exclusief btw. Hiermee rekenen we jouw prijs uit in de vergelijking;
            wijzigingen gelden direct.
          </>
        }
      />
      <TariffForm company={company} serviceType="verhuizen" voorbeelden={voorbeelden} />
    </>
  );
}
