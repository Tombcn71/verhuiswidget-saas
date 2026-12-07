import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { adminState, db, prospects, type NewProspect, type Prospect } from "@/lib/db";
import { REGIO_PLAATSEN, ZOEKTERMEN, searchMovers } from "@/lib/places";
import { scanWebsites } from "@/lib/website-email";
import { appUrl } from "@/lib/app-url";
import { slugify } from "@/lib/slug";

/** Fases bij het werven van verhuizers voor de marketplace, in volgorde. */
export const STAGES = [
  { key: "nieuw", label: "Nieuw" },
  { key: "gebeld", label: "Geappt" },
  { key: "demo_gestuurd", label: "Demo gestuurd" },
  { key: "demo_gedaan", label: "Gekeken" },
  { key: "gesprek", label: "Gesprek" },
  { key: "klant", label: "Doet mee" },
  { key: "afgevallen", label: "Afgevallen" },
] as const;

export type StageKey = (typeof STAGES)[number]["key"];

export function isStage(value: unknown): value is StageKey {
  return STAGES.some((s) => s.key === value);
}

export function stageLabel(key: string): string {
  return STAGES.find((s) => s.key === key)?.label ?? key;
}

async function uniqueSlug(name: string): Promise<string> {
  const base = slugify(name);
  const taken = await db
    .select({ slug: prospects.slug })
    .from(prospects)
    .where(sql`${prospects.slug} = ${base} or ${prospects.slug} like ${base + "-%"}`);
  const set = new Set(taken.map((t) => t.slug));
  if (!set.has(base)) return base;
  for (let i = 2; ; i++) if (!set.has(`${base}-${i}`)) return `${base}-${i}`;
}

export function demoLinkFor(p: Pick<Prospect, "slug">): string {
  return `${appUrl()}/demo/${p.slug}`;
}

export type NewRow = Pick<NewProspect, "companyName" | "contactName" | "city" | "notes" | "whatsapp">;

/** Telefoonnummer zonder opmaak, om dubbelen te herkennen ("06-123 45678" = "0612345678"). */
const phoneKey = (p: string | null | undefined) => (p ?? "").replace(/\D/g, "").replace(/^31/, "0");
const nameKey = (n: string) => n.trim().toLowerCase().replace(/\s+/g, " ");

export async function createProspect(row: NewRow & Pick<NewProspect, "email">): Promise<Prospect> {
  const [p] = await db
    .insert(prospects)
    .values({ ...row, slug: await uniqueSlug(row.companyName) })
    .returning();
  return p;
}

export async function listProspects(): Promise<Prospect[]> {
  return db
    .select()
    .from(prospects)
    .orderBy(asc(prospects.nextActionOn), desc(prospects.updatedAt), asc(prospects.companyName));
}

export async function getProspect(id: string): Promise<Prospect | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [p] = await db.select().from(prospects).where(eq(prospects.id, id)).limit(1);
  return p ?? null;
}

/**
 * Demo via de website (zonder persoonlijke demolink): het bedrijf terugvinden op
 * e-mailadres, of nieuw in de CRM zetten. Geeft de slug, voor dezelfde opvolging
 * als een demo vanuit de CRM.
 */
export async function prospectForWebsiteDemo(input: {
  name: string;
  email: string;
  phone?: string | null;
}): Promise<string> {
  const [found] = await db
    .select({ slug: prospects.slug })
    .from(prospects)
    .where(sql`lower(${prospects.email}) = ${input.email.trim().toLowerCase()}`)
    .limit(1);
  if (found) return found.slug;
  const p = await createProspect({
    companyName: input.name,
    contactName: input.name,
    email: input.email.trim(),
    notes: "Demo gedaan via de website.",
  });
  if (input.phone) await updateProspect(p.id, { mobile: input.phone });
  return p.slug;
}

export async function getProspectBySlug(slug: string): Promise<Prospect | null> {
  const [p] = await db.select().from(prospects).where(eq(prospects.slug, slug)).limit(1);
  return p ?? null;
}

export async function updateProspect(id: string, values: Partial<NewProspect>): Promise<void> {
  await db
    .update(prospects)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(prospects.id, id));
}

export async function deleteProspect(id: string): Promise<void> {
  await db.delete(prospects).where(eq(prospects.id, id));
}

// --- Automatisch bijgehouden via de demolink --------------------------------

/** Fases die automatisch vooruit mogen; latere fases (proef, klant) blijven staan. */
const BEFORE_DEMO: StageKey[] = ["nieuw", "gebeld", "demo_gestuurd"];

export async function markDemoSent(id: string): Promise<void> {
  await db
    .update(prospects)
    .set({ demoSentAt: new Date(), updatedAt: new Date() })
    .where(eq(prospects.id, id));
  await db
    .update(prospects)
    .set({ stage: "demo_gestuurd" })
    .where(and(eq(prospects.id, id), inArray(prospects.stage, ["nieuw", "gebeld"])));
}

export type WhatsappVariant = "A" | "B";

/**
 * WhatsApp vanuit het CRM. "opening" = openingsbericht A of B gestuurd (fase
 * Benaderd), "replied" = hij heeft geantwoord, "demo" = vervolg gestuurd (demolink
 * of rekenhulp; telt ook als antwoord). Alleen de eerste keer telt.
 */
export async function markWhatsapp(
  id: string,
  kind: "opening" | "replied" | "demo",
  variant?: WhatsappVariant,
): Promise<void> {
  const now = new Date();
  const first = async (values: Partial<NewProspect>, col: Parameters<typeof isNull>[0]) =>
    db
      .update(prospects)
      .set({ ...values, updatedAt: now })
      .where(and(eq(prospects.id, id), isNull(col)));
  if (kind === "opening") {
    await first({ whatsappSentAt: now, whatsappVariant: variant ?? null }, prospects.whatsappSentAt);
    await db
      .update(prospects)
      .set({ stage: "gebeld" })
      .where(and(eq(prospects.id, id), eq(prospects.stage, "nieuw")));
    return;
  }
  await first({ whatsappRepliedAt: now }, prospects.whatsappRepliedAt);
  if (kind === "demo") {
    await first({ whatsappDemoAt: now }, prospects.whatsappDemoAt);
    await db
      .update(prospects)
      .set({ stage: "demo_gestuurd" })
      .where(and(eq(prospects.id, id), inArray(prospects.stage, ["nieuw", "gebeld"])));
  }
}

/** Eerste keer dat de demolink geopend wordt: fase → "Gekeken". */
export async function markDemoOpened(slug: string): Promise<void> {
  await db
    .update(prospects)
    .set({ demoOpenedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(prospects.slug, slug), isNull(prospects.demoOpenedAt)));
  await db
    .update(prospects)
    .set({ stage: "demo_gedaan" })
    .where(and(eq(prospects.slug, slug), inArray(prospects.stage, BEFORE_DEMO)));
}

/** Demo afgerond (offerte aangevraagd): fase → "Demo gedaan". */
export async function markDemoCompleted(slug: string): Promise<void> {
  await db
    .update(prospects)
    .set({ demoCompletedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(prospects.slug, slug), isNull(prospects.demoCompletedAt)));
  await db
    .update(prospects)
    .set({ stage: "demo_gedaan" })
    .where(and(eq(prospects.slug, slug), inArray(prospects.stage, BEFORE_DEMO)));
}

/** Klikte op "Ja, ik wil boeken" in de demo: warmste signaal. */
export async function markDemoBooked(slug: string): Promise<void> {
  await db
    .update(prospects)
    .set({ demoBookedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(prospects.slug, slug), isNull(prospects.demoBookedAt)));
}

// --- Kleine verhuisbedrijven ophalen via Google Places ----------------------

/** Meer reviews dan dit = waarschijnlijk geen klein of beginnend bedrijf. */
export const MAX_REVIEWS = 25;

const CURSOR_KEY = "places_cursor_verhuizers"; // nieuwe zoektermen: weer vooraan beginnen
const GEEN_VERHUIZER = /taxi|limousine|tours?\b|shuttle|minibus|man met (de )?bus|koerier/i;
const SEARCHES = ZOEKTERMEN.flatMap((term) => REGIO_PLAATSEN.map((city) => ({ term, city })));

/** "06 12345678" of "+31 6 …" → "31612345678"; een vast nummer → null. */
function mobileNumber(phone: string | null | undefined): string | null {
  const d = phoneKey(phone);
  return /^06\d{8}$/.test(d) ? `31${d.slice(1)}` : null;
}

/**
 * Haalt `count` kleine verhuisbedrijven op: hooguit MAX_REVIEWS reviews en bereikbaar
 * via WhatsApp (06-nummer bij Google, of WhatsApp op hun website). De app onthoudt
 * bij welke zoekopdracht hij was.
 */
export async function fetchNewProspects(count: number): Promise<{ added: number; done: boolean }> {
  const [row] = await db.select().from(adminState).where(eq(adminState.key, CURSOR_KEY)).limit(1);
  let index = (row?.value as { index?: number } | undefined)?.index ?? 0;

  const existing = await db
    .select({ placeId: prospects.placeId, name: prospects.companyName, phone: prospects.phone, slug: prospects.slug })
    .from(prospects);
  const placeIds = new Set(existing.map((e) => e.placeId));
  const names = new Set(existing.map((e) => nameKey(e.name)));
  const phones = new Set(existing.map((e) => phoneKey(e.phone)).filter(Boolean));
  const slugs = new Set(existing.map((e) => e.slug));
  const toInsert: NewProspect[] = [];

  // Max. 10 zoekopdrachten per klik: houdt de kosten voorspelbaar.
  for (let calls = 0; calls < 10 && toInsert.length < count && index < SEARCHES.length; calls++) {
    const { term, city } = SEARCHES[index];
    const { places } = await searchMovers(term, city);
    const small = places.filter(
      (p) =>
        (p.reviewCount ?? 0) <= MAX_REVIEWS &&
        !GEEN_VERHUIZER.test(p.name) &&
        /verhui|mov(er|ing)/i.test(p.name) &&
        !placeIds.has(p.placeId) &&
        !names.has(nameKey(p.name)) &&
        !(p.phone && phones.has(phoneKey(p.phone))),
    );
    const scans = await scanWebsites(small.map((p) => (mobileNumber(p.phone) ? null : p.website)), 10);

    let allUsed = true;
    for (const [i, p] of small.entries()) {
      const whatsapp = mobileNumber(p.phone) ?? scans[i].whatsapp;
      if (!whatsapp || !/^\d{8,}$/.test(whatsapp)) continue;
      if (toInsert.length >= count) {
        allUsed = false;
        break;
      }
      placeIds.add(p.placeId);
      names.add(nameKey(p.name));
      if (p.phone) phones.add(phoneKey(p.phone));
      const base = slugify(p.name);
      let slug = base;
      for (let n = 2; slugs.has(slug); n++) slug = `${base}-${n}`;
      slugs.add(slug);
      toInsert.push({
        slug,
        companyName: p.name,
        phone: p.phone,
        whatsapp,
        website: p.website,
        city: p.city ?? city,
        address: p.address,
        placeId: p.placeId,
        rating: p.rating,
        reviewCount: p.reviewCount,
      });
    }
    // Niet alles gebruikt: deze zoekopdracht de volgende keer opnieuw.
    if (allUsed) index++;
  }

  if (toInsert.length) await db.insert(prospects).values(toInsert);
  await db
    .insert(adminState)
    .values({ key: CURSOR_KEY, value: { index } })
    .onConflictDoUpdate({ target: adminState.key, set: { value: { index }, updatedAt: new Date() } });
  return { added: toInsert.length, done: index >= SEARCHES.length };
}
