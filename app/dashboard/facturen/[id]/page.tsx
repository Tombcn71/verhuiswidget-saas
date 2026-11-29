import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download } from "lucide-react";
import { requireCompany } from "@/lib/current-company";
import { getLeadForCompany } from "@/lib/leads";
import { invoiceFromLead } from "@/lib/invoices";
import { Button } from "@/components/ui/button";
import { InvoiceView } from "../../_invoice/invoice-view";

export const metadata: Metadata = { title: "Factuur" };

export default async function InvoicePage({ params }: PageProps<"/dashboard/facturen/[id]">) {
  const { id } = await params;
  const company = await requireCompany();
  const lead = await getLeadForCompany(company.id, id);
  const invoice = lead ? invoiceFromLead(lead) : null;
  if (!invoice) notFound();

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center justify-between gap-4">
        <Button asChild variant="ghost" size="sm">
          <Link href="/dashboard/leads?tab=facturen">
            <ArrowLeft /> Terug naar facturen
          </Link>
        </Button>
        <Button asChild>
          <a href={`/dashboard/facturen/${id}/pdf`}>
            <Download /> Download
          </a>
        </Button>
      </div>
      <InvoiceView seller={company} invoice={invoice} />
    </div>
  );
}
