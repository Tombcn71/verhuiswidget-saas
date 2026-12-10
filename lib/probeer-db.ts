import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { clerkClient } from "@clerk/nextjs/server";
import { companies, db, onboardings, prospects, type Company } from "@/lib/db";
import { lookupAddress, normalizePostcode } from "@/lib/geo";
import { DEMO_COMPANY_ID } from "@/lib/demo";
import { cleanProbeerData, PROBEER_DEFAULTS, type ProbeerData } from "@/lib/probeer";

/** De tarieven waarmee de probeerpagina rekent (die van het demobedrijf); de verhuizer krijgt exact deze. */
const TARIFF_FIELDS = [
  "pricingMode", "baseFeeCents", "pricePerM3Cents", "pricePerKmCents", "hourlyRatePerMoverCents",
  "vanRateCents", "vanRateUnit", "travelMode", "tempoM3", "tempoHours", "tempoMovers",
  "crewTwoMaxM3", "crewThreeMaxM3", "minHours", "roundingMinutes", "stairMinutesPerFloor",
  "truckCapacityM3", "saturdaySurchargePct", "sundaySurchargePct", "minPriceCents",
  "moveFloorSurchargeCents", "liftFeeCents", "truckAccessSurchargeCents", "pianoFeeCents",
  "rushSurchargeCents", "packingFeeCents", "assemblyFeeCents", "boxPriceCents",
  "storagePerMonthCents", "vatRate",
] as const;

export const PROBEER_COOKIE = "probeer_slug";
export const validProbeerSlug = (s: string) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s) && s.length >= 2 && s.length <= 60;

export async function loadProbeer(slug: string): Promise<{ data: ProbeerData; status: string }> {
  const [row] = await db.select().from(onboardings).where(eq(onboardings.slug, slug)).limit(1);
  if (row) return { data: cleanProbeerData(row.data), status: row.status };
  // Nog niets opgeslagen: komt de link uit het CRM, dan staan naam en plaats al ingevuld.
  const [pros] = await db.select({ name: prospects.companyName, city: prospects.city }).from(prospects).where(eq(prospects.slug, slug)).limit(1);
  return {
    data: pros ? cleanProbeerData({ ...PROBEER_DEFAULTS, name: pros.name, plaats: pros.city ?? "" }) : PROBEER_DEFAULTS,
    status: "concept",
  };
}

export async function saveProbeer(slug: string, data: ProbeerData): Promise<void> {
  await db
    .insert(onboardings)
    .values({ slug, data })
    .onConflictDoUpdate({ target: onboardings.slug, set: { data, updatedAt: new Date() } });
}

/**
 * Bij het aanmaken van het bedrijf (eerste bezoek aan het dashboard): neemt de gegevens van de
 * probeerpagina over. Staat `markt` op false, dan wacht het bedrijf op goedkeuring van moverAI.
 */
export async function applyProbeer(company: Company): Promise<Company> {
  try {
    const slug = (await cookies()).get(PROBEER_COOKIE)?.value;
    if (!slug || !validProbeerSlug(slug)) return company;
    const [row] = await db.select().from(onboardings).where(eq(onboardings.slug, slug)).limit(1);
    if (!row || row.companyId) return company;
    const d = cleanProbeerData(row.data);
    const [demo] = await db.select().from(companies).where(eq(companies.id, DEMO_COMPANY_ID)).limit(1);
    const tariffs = demo ? Object.fromEntries(TARIFF_FIELDS.map((f) => [f, demo[f]])) : {};
    const adres = await lookupAddress(d.postcode, d.huisnummer);
    const [updated] = await db
      .update(companies)
      .set({
        ...tariffs,
        ...(d.name ? { name: d.name } : {}),
        phone: d.phone || company.phone,
        email: d.email || company.email,
        website: d.website || company.website,
        // Zijn Google-profiel: daaruit komen de sterren op de marketplace (jij keurt eerst goed).
        googlePlaceId: d.placeId || company.googlePlaceId,
        ...(adres
          ? {
              basePostcode: normalizePostcode(d.postcode),
              baseHouseNumber: d.huisnummer,
              baseAddress: adres.label,
              baseLat: adres.lat,
              baseLon: adres.lon,
            }
          : {}),
        logoUrl: d.logoUrl ?? company.logoUrl,
        priceFactor: (1 + d.pct / 100).toFixed(2),
        updatedAt: new Date(),
      })
      .where(eq(companies.id, company.id))
      .returning();
    await db.update(onboardings).set({ status: "aangemeld", companyId: company.id }).where(eq(onboardings.slug, slug));
    return updated ?? company;
  } catch {
    return company;
  }
}

/**
 * Komt de verhuizer van de probeerpagina en heeft hij nog geen organisatie, dan maken we die met zijn
 * bedrijfsnaam aan, zodat hij die niet nog eens hoeft in te vullen. Geeft het organisatie-ID, of null
 * (dan toont /organisatie gewoon het Clerk-scherm).
 */
export async function organisatieUitProbeer(userId: string): Promise<string | null> {
  try {
    const slug = (await cookies()).get(PROBEER_COOKIE)?.value;
    if (!slug || !validProbeerSlug(slug)) return null;
    const [row] = await db.select().from(onboardings).where(eq(onboardings.slug, slug)).limit(1);
    if (!row || row.companyId) return null;
    const { name } = cleanProbeerData(row.data);
    if (!name) return null;

    const client = await clerkClient();
    const { data } = await client.users.getOrganizationMembershipList({ userId });
    // Al lid van meer dan één: zelf laten kiezen. Precies één: die activeren (niet nog een aanmaken).
    if (data.length > 1) return null;
    if (data.length === 1) return data[0].organization.id;
    const org = await client.organizations.createOrganization({ name, createdBy: userId });
    return org.id;
  } catch (err) {
    console.error("Organisatie uit probeerpagina aanmaken mislukt", err);
    return null;
  }
}
