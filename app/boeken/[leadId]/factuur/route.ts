import type { NextRequest } from "next/server";
import { getCompanyById } from "@/lib/companies";
import { getLeadForBooking } from "@/lib/leads";
import { invoiceFromLead } from "@/lib/invoices";
import { invoiceFileName, renderInvoicePdf } from "@/lib/invoice-pdf";

export const runtime = "nodejs";

/** Factuur als pdf voor de klant, via de unieke boekingslink (geen inlog). */
export async function GET(req: NextRequest, ctx: RouteContext<"/boeken/[leadId]/factuur">) {
  const { leadId } = await ctx.params;
  const token = req.nextUrl.searchParams.get("t") ?? "";
  const lead = await getLeadForBooking(leadId, token);
  const invoice = lead ? invoiceFromLead(lead) : null;
  const company = lead && invoice ? await getCompanyById(lead.companyId) : null;
  if (!invoice || !company) return new Response("Factuur niet gevonden", { status: 404 });

  const pdf = await renderInvoicePdf(company, invoice);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${invoiceFileName(invoice)}"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
