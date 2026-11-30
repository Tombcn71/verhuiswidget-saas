import type { Metadata } from "next";
import { requireAdminCompany } from "@/lib/current-company";
import { PageHeader } from "../page-header";
import { TariffForm } from "./tariff-form";

// Gangbare woningen. Appartement, tussenwoning (eengezinswoning) en vrijstaand zijn door onze AI
// gemeten (zie sample-homes); studio en hoekwoning in dezelfde verhouding (± 0,4 m³ per m²).
const WONINGEN = [
  { title: "Studio", areaM2: 35, m3: 14 },
  { title: "Appartement", areaM2: 75, m3: 30 },
  { title: "Tussenwoning", areaM2: 120, m3: 50 },
  { title: "Hoekwoning", areaM2: 135, m3: 56 },
  { title: "Vrijstaande woning", areaM2: 180, m3: 75 },
];

export const metadata: Metadata = { title: "Tarieven" };

export default async function TariffPage() {
  const company = await requireAdminCompany();

  // Onder de schuif; de prijs rekent het formulier live uit (schuif + velden).
  const voorbeelden = WONINGEN;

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
