import type { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { requireAdmin } from "@/lib/admin";
import { companies, db, leads } from "@/lib/db";
import { commissionInvoiceFromLead } from "@/lib/commission-invoices";
import { commissionPdfResponse, renderCommissionInvoicePdf } from "@/lib/commission-invoice-pdf";

export const runtime = "nodejs";

/** Admin: commissiefactuur van een boeking als pdf. */
export async function GET(_req: NextRequest, ctx: RouteContext<"/admin/boekingen/[id]/factuur">) {
  await requireAdmin();
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Niet gevonden", { status: 404 });
  const [row] = await db
    .select({ lead: leads, company: companies })
    .from(leads)
    .innerJoin(companies, eq(leads.companyId, companies.id))
    .where(eq(leads.id, id))
    .limit(1);
  const invoice = row ? commissionInvoiceFromLead(row.lead, row.company) : null;
  if (!invoice) return new Response("Factuur niet gevonden", { status: 404 });
  return commissionPdfResponse(await renderCommissionInvoicePdf(invoice), invoice);
}
