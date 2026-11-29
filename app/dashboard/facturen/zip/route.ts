import type { NextRequest } from "next/server";
import JSZip from "jszip";
import { requireCompany } from "@/lib/current-company";
import { invoiceFromLead, listInvoiceLeads, parsePeriod } from "@/lib/invoices";
import { invoiceFileName, renderInvoicePdf } from "@/lib/invoice-pdf";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Alle facturen van een maand (?periode=2026-11) of jaar (?periode=2026) als zip, voor de boekhouder. */
export async function GET(req: NextRequest) {
  const company = await requireCompany();
  const period = parsePeriod(req.nextUrl.searchParams.get("periode"));
  if (!period) return new Response("Kies een maand of jaar", { status: 400 });

  const invoices = (await listInvoiceLeads(company.id, period)).flatMap((l) => invoiceFromLead(l) ?? []);
  if (invoices.length === 0) return new Response("Geen facturen in deze periode", { status: 404 });

  const zip = new JSZip();
  for (const inv of invoices) zip.file(invoiceFileName(inv), await renderInvoicePdf(company, inv));
  const data = await zip.generateAsync({ type: "arraybuffer" });

  return new Response(data, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="facturen-${period.label}.zip"`,
      "Cache-Control": "private, no-store",
    },
  });
}
