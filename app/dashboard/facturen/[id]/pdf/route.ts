import type { NextRequest } from "next/server";
import { requireCompany } from "@/lib/current-company";
import { getLeadForCompany } from "@/lib/leads";
import { invoiceFromLead } from "@/lib/invoices";
import { invoiceFileName, renderInvoicePdf } from "@/lib/invoice-pdf";

export const runtime = "nodejs";

/** Factuur van één boeking als pdf. */
export async function GET(_req: NextRequest, ctx: RouteContext<"/dashboard/facturen/[id]/pdf">) {
  const { id } = await ctx.params;
  const company = await requireCompany();
  const lead = await getLeadForCompany(company.id, id);
  const invoice = lead ? invoiceFromLead(lead) : null;
  if (!invoice) return new Response("Factuur niet gevonden", { status: 404 });

  const pdf = await renderInvoicePdf(company, invoice);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${invoiceFileName(invoice)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
