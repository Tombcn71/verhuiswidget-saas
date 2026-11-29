import { randomUUID } from "node:crypto";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { appUrl } from "@/lib/app-url";
import { db, leads, type Lead, type NewLead } from "@/lib/db";

export type LeadSource = "onsite" | "onlink" | "onspot" | "markt";

export const LEAD_SOURCE_LABEL: Record<LeadSource, string> = {
  onsite: "Widget",
  onlink: "Link",
  onspot: "Zelf gescand",
  markt: "moverAI",
};

export function normalizeLeadSource(value: unknown): LeadSource {
  return value === "onlink" || value === "onspot" || value === "markt" ? value : "onsite";
}

export async function createLead(values: NewLead): Promise<Lead> {
  const [row] = await db
    .insert(leads)
    .values({ acceptToken: randomUUID(), ...values })
    .returning();
  return row;
}

/** Link waarmee de klant de offerte accepteert (zie /boeken/[leadId]). */
export function bookingUrl(lead: Pick<Lead, "id" | "acceptToken">): string | null {
  return lead.acceptToken ? `${appUrl()}/boeken/${lead.id}?t=${lead.acceptToken}` : null;
}

/** Lead via de boekingslink; null als id of sleutel niet klopt. */
export async function getLeadForBooking(leadId: string, token: string): Promise<Lead | null> {
  if (!/^[0-9a-f-]{36}$/i.test(leadId) || !token) return null;
  const [row] = await db
    .select()
    .from(leads)
    .where(and(eq(leads.id, leadId), eq(leads.acceptToken, token)))
    .limit(1);
  return row ?? null;
}

/**
 * De klant gaat akkoord met de offerte. Alleen vanuit "nieuw" of "gecontacteerd";
 * een lead die al gewonnen/verloren is blijft staan. Geeft de bijgewerkte lead
 * terug als het akkoord nieuw is, anders null.
 */
export async function acceptLead(leadId: string, token: string): Promise<Lead | null> {
  const [row] = await db
    .update(leads)
    .set({ status: "akkoord", acceptedAt: new Date() })
    .where(
      and(
        eq(leads.id, leadId),
        eq(leads.acceptToken, token),
        isNull(leads.acceptedAt),
        inArray(leads.status, ["nieuw", "gecontacteerd"]),
      ),
    )
    .returning();
  return row ?? null;
}

export async function listLeadsForCompany(
  companyId: string,
  limit = 100,
  moveType?: "verhuizing" | "ontruiming",
): Promise<Lead[]> {
  return db
    .select()
    .from(leads)
    .where(
      moveType
        ? and(eq(leads.companyId, companyId), eq(leads.moveType, moveType))
        : eq(leads.companyId, companyId),
    )
    .orderBy(desc(leads.createdAt))
    .limit(limit);
}

export async function getLeadForCompany(
  companyId: string,
  leadId: string,
): Promise<Lead | null> {
  const [row] = await db
    .select()
    .from(leads)
    .where(and(eq(leads.companyId, companyId), eq(leads.id, leadId)))
    .limit(1);
  return row ?? null;
}

export async function updateLeadStatus(
  companyId: string,
  leadId: string,
  status: string,
): Promise<void> {
  await db
    .update(leads)
    .set({ status })
    .where(and(eq(leads.companyId, companyId), eq(leads.id, leadId)));
}

export async function updateLeadNotes(
  companyId: string,
  leadId: string,
  notes: string,
): Promise<void> {
  await db
    .update(leads)
    .set({ notes: notes || null })
    .where(and(eq(leads.companyId, companyId), eq(leads.id, leadId)));
}

/**
 * Offerteaanvragen (= scans) in de huidige kalendermaand, Nederlandse tijd.
 * Telt mee voor de scan-limiet van het plan.
 */
/** Alle klantfoto's van een bedrijf in Vercel Blob (om te wissen bij opzeggen account). */
export async function listCompanyPhotoUrls(companyId: string): Promise<string[]> {
  const rows = await db
    .select({ photoUrls: leads.photoUrls })
    .from(leads)
    .where(eq(leads.companyId, companyId));
  return rows.flatMap((r) => r.photoUrls).filter((u) => u.includes(".blob.vercel-storage.com"));
}

export async function countLeadsThisMonth(companyId: string): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(leads)
    .where(
      and(
        eq(leads.companyId, companyId),
        // Aanvragen zonder scan (contactformulier als de scans op zijn) tellen niet mee.
        sql`jsonb_array_length(${leads.inventory}) > 0`,
        sql`${leads.createdAt} >= date_trunc('month', now() at time zone 'Europe/Amsterdam') at time zone 'Europe/Amsterdam'`,
      ),
    );
  return row?.count ?? 0;
}

export type LeadStats = {
  total: number;
  last30Days: number;
  pipelineValueCents: number;
  wonValueCents: number;
  verhuizingen: number;
  ontruimingen: number;
};

export async function getLeadStats(companyId: string): Promise<LeadStats> {
  const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  const [row] = await db
    .select({
      total: sql<number>`count(*)::int`,
      last30Days: sql<number>`count(*) filter (where ${leads.createdAt} >= ${cutoff})::int`,
      pipelineValueCents: sql<number>`coalesce(sum(${leads.totalCents}) filter (where ${leads.status} in ('nieuw','gecontacteerd','akkoord')), 0)::int`,
      wonValueCents: sql<number>`coalesce(sum(${leads.totalCents}) filter (where ${leads.status} = 'gewonnen'), 0)::int`,
      verhuizingen: sql<number>`count(*) filter (where ${leads.moveType} = 'verhuizing')::int`,
      ontruimingen: sql<number>`count(*) filter (where ${leads.moveType} = 'ontruiming')::int`,
    })
    .from(leads)
    .where(eq(leads.companyId, companyId));

  return (
    row ?? {
      total: 0,
      last30Days: 0,
      pipelineValueCents: 0,
      wonValueCents: 0,
      verhuizingen: 0,
      ontruimingen: 0,
    }
  );
}
