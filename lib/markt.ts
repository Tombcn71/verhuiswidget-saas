import { eq } from "drizzle-orm";
import { companies, db, type Company } from "@/lib/db";
import { DEMO_COMPANY_ID } from "@/lib/demo";

/**
 * De AI-scan op de marketplace loopt via het moverAI-demobedrijf (geen scanlimiet);
 * daarna rekent elke verhuizer de prijs met zijn eigen tarieven.
 */
export const MARKT_SCAN_COMPANY_ID = DEMO_COMPANY_ID;

/** Verhuizers in de prijsvergelijking (companies.markt = true, na goedkeuring in Admin → Verhuizers). */
export async function marktBedrijven(): Promise<Company[]> {
  return db.select().from(companies).where(eq(companies.markt, true));
}

/** Commissie van moverAI per marketplace-boeking (factuur aan de verhuizer, btw verlegd). */
export const MARKT_COMMISSIE = 0.1;
export const commissionCents = (totalCents: number) => Math.round(totalCents * MARKT_COMMISSIE);
