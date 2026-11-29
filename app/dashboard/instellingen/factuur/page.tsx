import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdminCompany } from "@/lib/current-company";
import { calculatePrice } from "@/lib/pricing";
import type { Invoice } from "@/lib/invoices";
import { Button } from "@/components/ui/button";
import { InvoiceView } from "../../_invoice/invoice-view";

export const metadata: Metadata = { title: "Voorbeeldfactuur" };

/** Voorbeeldfactuur met de gegevens en tarieven van het bedrijf, voor een verzonnen klus. */
export default async function InvoicePreviewPage() {
  const company = await requireAdminCompany();

  const price = calculatePrice(company, {
    inventory: [{ name: "Inboedel", quantity: 1, volumeM3: 30, category: "meubel" }],
    distanceKm: 25,
    options: { packing: false, assembly: false, boxes: false, storageMonths: 0 },
  });
  const invoice: Invoice = {
    number: `${new Date().getFullYear()}-0001`,
    date: new Date(),
    customer: { name: "Jan de Vries", email: "jan@voorbeeld.nl", phone: "06 12345678" },
    title: "Verhuizing Den Haag → Rotterdam · 30 m³ inboedel",
    moveDate: null,
    lines: price.breakdown,
    subtotalCents: price.subtotalCents,
    vatCents: price.vatCents,
    totalCents: price.totalCents,
  };

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center justify-between gap-4">
        <Button asChild variant="ghost" size="sm">
          <Link href="/dashboard/instellingen">
            <ArrowLeft /> Terug naar Bedrijf
          </Link>
        </Button>
        <p className="text-sm text-muted-foreground">Voorbeeld met jouw gegevens en tarieven</p>
      </div>
      <InvoiceView seller={company} invoice={invoice} />
    </div>
  );
}
