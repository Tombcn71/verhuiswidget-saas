import type { NextRequest } from "next/server";
import { requireCompany } from "@/lib/current-company";
import { getLeadForCompany } from "@/lib/leads";
import { commissionInvoiceFromLead } from "@/lib/commission-invoices";
import { commissionPdfResponse, renderCommissionInvoicePdf } from "@/lib/commission-invoice-pdf";

export const runtime = "nodejs";

/** Commissiefactuur van moverAI aan deze verhuizer, als pdf. */
export async function GET(_req: NextRequest, ctx: RouteContext<"/dashboard/facturen/commissie/[id]">) {
  const { id } = await ctx.params;
  const company = await requireCompany();
  const lead = await getLeadForCompany(company.id, id);
  const invoice = lead ? commissionInvoiceFromLead(lead, company) : null;
  if (!invoice) return new Response("Factuur niet gevonden", { status: 404 });
  return commissionPdfResponse(await renderCommissionInvoicePdf(invoice), invoice);
}
