"use server";

import { cookies } from "next/headers";
import { isValidPhone } from "@/lib/phone";
import { cleanProbeerData } from "@/lib/probeer";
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
  if (!data.plaats) return { ok: false, error: "Vul je vestigingsplaats in." };
  if (!isValidPhone(data.phone)) return { ok: false, error: "Vul een geldig telefoonnummer in." };
  await saveProbeer(slug, data);
  (await cookies()).set(PROBEER_COOKIE, slug, { httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 14, path: "/" });
  return { ok: true };
}
