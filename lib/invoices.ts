import { and, desc, eq, gte, isNotNull, isNull, lt, sql } from "drizzle-orm";
import { companies, db, leads, type Company, type Lead, type PriceLine } from "@/lib/db";

/** Gegevens van één factuur, voor het scherm en de pdf. */
export type Invoice = {
  number: string;
  date: Date;
  customer: { name: string; email: string; phone: string | null };
  title: string;
  moveDate: string | null;
  lines: PriceLine[];
  subtotalCents: number;
  vatCents: number;
  totalCents: number;
};

export type InvoiceSeller = Pick<
  Company,
  "name" | "email" | "phone" | "website" | "baseAddress" | "primaryColor" | "kvkNumber" | "vatNumber" | "iban"
>;

/**
 * Geeft een boeking een vast, doorlopend factuurnummer (bijv. 2026-0007).
 * De teller op het bedrijf gaat atomair omhoog; een boeking die al een nummer heeft, houdt dat.
 */
export async function assignInvoiceNumber(companyId: string, leadId: string): Promise<string | null> {
  const [row] = await db
    .update(companies)
    .set({ invoiceSeq: sql`${companies.invoiceSeq} + 1` })
    .where(eq(companies.id, companyId))
    .returning({ seq: companies.invoiceSeq });
  if (!row) return null;
  const now = new Date();
  const [lead] = await db
    .update(leads)
    .set({ invoiceNumber: `${now.getFullYear()}-${String(row.seq).padStart(4, "0")}`, invoicedAt: now })
    .where(and(eq(leads.id, leadId), eq(leads.companyId, companyId), isNull(leads.invoiceNumber)))
    .returning({ number: leads.invoiceNumber });
  return lead?.number ?? null;
}

export function invoiceFromLead(lead: Lead): Invoice | null {
  if (!lead.invoiceNumber) return null;
  const route = [lead.fromAddress, lead.toAddress].filter(Boolean).join(" → ");
  return {
    number: lead.invoiceNumber,
    date: lead.invoicedAt ?? lead.createdAt,
    customer: { name: lead.customerName, email: lead.customerEmail, phone: lead.customerPhone },
    title: `Verhuizing${route ? ` ${route}` : ""} · ${Number(lead.totalVolumeM3).toFixed(1).replace(".", ",")} m³ inboedel`,
    moveDate: lead.moveDate,
    lines: lead.priceBreakdown ?? [],
    subtotalCents: lead.subtotalCents,
    vatCents: lead.vatCents,
    totalCents: lead.totalCents,
  };
}

/** Facturen van een bedrijf, nieuwste eerst; optioneel binnen een periode [from, to). */
export async function listInvoiceLeads(companyId: string, period?: { from: Date; to: Date }): Promise<Lead[]> {
  return db
    .select()
    .from(leads)
    .where(
      and(
        eq(leads.companyId, companyId),
        isNotNull(leads.invoiceNumber),
        period ? gte(leads.invoicedAt, period.from) : undefined,
        period ? lt(leads.invoicedAt, period.to) : undefined,
      ),
    )
    .orderBy(desc(leads.invoicedAt));
}

/** "2026-11" → november 2026; "2026" → heel 2026. Ongeldig → null. */
export function parsePeriod(value: string | null | undefined): { from: Date; to: Date; label: string } | null {
  if (!value) return null;
  const m = /^(\d{4})(?:-(\d{2}))?$/.exec(value);
  if (!m) return null;
  const year = Number(m[1]);
  if (m[2]) {
    const month = Number(m[2]) - 1;
    if (month < 0 || month > 11) return null;
    return { from: new Date(year, month, 1), to: new Date(year, month + 1, 1), label: value };
  }
  return { from: new Date(year, 0, 1), to: new Date(year + 1, 0, 1), label: value };
}
