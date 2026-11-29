import { and, eq, isNull, ne, sql } from "drizzle-orm";
import { companies, db, leads, type Company, type Lead } from "@/lib/db";
import { commissionCents, MARKT_COMMISSIE } from "@/lib/markt";
import { sendCommissionInvoiceEmail } from "@/lib/email";
import { appUrl } from "@/lib/app-url";
import { CONTACT_EMAIL } from "@/lib/plans";

/**
 * Gegevens van moverAI op de commissiefactuur. TIJDELIJK: dummywaarden voor de test;
 * vervangen door de echte gegevens (naam, adres, NIF, VIES-nummer, IBAN).
 */
export const MOVERAI_SELLER = {
  name: "moverAI",
  address: "xxxx, 080xx Barcelona, Spanje",
  nif: "xxxxxxxxx",
  vatNumber: "ESxxxxxxxxx",
  iban: "ESxx xxxx xxxx xxxx xxxx xxxx",
  email: CONTACT_EMAIL,
};

export type CommissionInvoice = {
  number: string;
  date: Date;
  buyer: Pick<Company, "name" | "email" | "baseAddress" | "kvkNumber" | "vatNumber">;
  customerName: string;
  moveDate: string | null;
  bookingTotalCents: number;
  amountCents: number;
};

export function commissionInvoiceFromLead(lead: Lead, company: Company): CommissionInvoice | null {
  if (!lead.commissionInvoiceNumber) return null;
  return {
    number: lead.commissionInvoiceNumber,
    date: lead.commissionInvoicedAt ?? new Date(),
    buyer: company,
    customerName: lead.customerName,
    moveDate: lead.moveDate,
    bookingTotalCents: lead.totalCents,
    amountCents: commissionCents(lead.totalCents),
  };
}

export const commissionLabel = `Commissie moverAI (${Math.round(MARKT_COMMISSIE * 100)}%)`;

/** Geeft een boeking een commissiefactuurnummer (MAI-2026-0001); bestaand nummer blijft. Null als hij er al een had. */
export async function assignCommissionInvoice(leadId: string): Promise<Lead | null> {
  // nextval alleen voor de rij die echt wordt bijgewerkt: geen gaten in de nummering.
  const [lead] = await db
    .update(leads)
    .set({
      commissionInvoiceNumber: sql`'MAI-' || extract(year from now())::int || '-' || lpad(nextval('commission_invoice_seq')::text, 4, '0')`,
      commissionInvoicedAt: new Date(),
    })
    .where(and(eq(leads.id, leadId), eq(leads.source, "markt"), isNull(leads.commissionInvoiceNumber)))
    .returning();
  return lead ?? null;
}

/** Maakt de factuur en mailt de verhuizer een link (geen bijlage, tegen de spam). */
export async function invoiceAndSend(leadId: string): Promise<boolean> {
  const lead = await assignCommissionInvoice(leadId);
  if (!lead) return false;
  const [company] = await db.select().from(companies).where(eq(companies.id, lead.companyId)).limit(1);
  const invoice = company ? commissionInvoiceFromLead(lead, company) : null;
  if (!company || !invoice) return false;
  const res = await sendCommissionInvoiceEmail({
    company,
    invoice,
    url: `${appUrl()}/dashboard/facturen/commissie/${lead.id}`,
  });
  return res.sent;
}

/** Dagelijks (cron): commissiefactuur voor elke marketplace-verhuizing van vandaag. */
export async function sendDueCommissionInvoices(): Promise<number> {
  const today = sql`(now() at time zone 'Europe/Amsterdam')::date`;
  const due = await db
    .select({ id: leads.id })
    .from(leads)
    .where(
      and(
        eq(leads.source, "markt"),
        ne(leads.status, "verloren"),
        isNull(leads.commissionInvoiceNumber),
        sql`${leads.moveDate} <= ${today}`,
      ),
    );
  let sent = 0;
  for (const { id } of due) if (await invoiceAndSend(id)) sent++;
  return sent;
}
