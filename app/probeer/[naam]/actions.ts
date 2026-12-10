"use server";

import { cookies, headers } from "next/headers";
import { businessDetails, suggestBusinesses, type BusinessDetails, type BusinessSuggestion } from "@/lib/places";
import { lookupAddress } from "@/lib/geo";
import { cleanProbeerData, isEmail, isMobiel } from "@/lib/probeer";
import { PROBEER_COOKIE, saveProbeer, validProbeerSlug } from "@/lib/probeer-db";

/** Bewaart de stand aan de link (wordt automatisch aangeroepen). */
export async function saveDraft(slug: string, raw: unknown): Promise<void> {
  if (!validProbeerSlug(slug)) return;
  await saveProbeer(slug, cleanProbeerData(raw));
}

/** "Zet me op moverAI": bewaart, onthoudt de link en controleert de verplichte velden. */
export async function meldAan(slug: string, raw: unknown): Promise<{ ok: boolean; error?: string }> {
  if (!validProbeerSlug(slug)) return { ok: false, error: "Ongeldige link." };
  const data = cleanProbeerData(raw);
  if (!data.name) return { ok: false, error: "Vul je bedrijfsnaam in." };
  const adres = await lookupAddress(data.postcode, data.huisnummer);
  if (!adres) return { ok: false, error: "Dit adres bestaat niet. Controleer postcode en huisnummer." };
  data.plaats = adres.label.split(",").pop()!.trim().replace(/^\d{4}\s?[A-Z]{2}\s*/, "");
  if (!isMobiel(data.phone)) return { ok: false, error: "Vul een geldig 06-nummer in." };
  if (!isEmail(data.email)) return { ok: false, error: "Vul een geldig e-mailadres in." };
  await saveProbeer(slug, data);
  (await cookies()).set(PROBEER_COOKIE, slug, { httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 14, path: "/" });
  return { ok: true };
}

// Zonder inlog en elke zoekopdracht kost geld: hooguit 60 per minuut per bezoeker (per serverinstantie).
const hits = new Map<string, { n: number; t: number }>();
async function teVaak(): Promise<boolean> {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0] ?? "?";
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || now - h.t > 60_000) {
    hits.set(ip, { n: 1, t: now });
    return false;
  }
  return ++h.n > 60;
}

export async function zoekBedrijf(q: string, session: string): Promise<BusinessSuggestion[]> {
  const input = String(q).trim().slice(0, 80);
  if (input.length < 3 || (await teVaak())) return [];
  return suggestBusinesses(input, String(session).slice(0, 36));
}

export async function kiesBedrijf(placeId: string, session: string): Promise<BusinessDetails | null> {
  if (await teVaak()) return null;
  return businessDetails(String(placeId), String(session).slice(0, 36));
}
