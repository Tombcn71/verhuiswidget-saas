"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { PROBEER_DEFAULTS } from "@/lib/probeer";
import { saveProbeer } from "@/lib/probeer-db";
import { slugify } from "@/lib/slug";

/** Nieuwe probeerlink voor een bedrijf: de naam staat alvast ingevuld, de link staat meteen in de lijst. */
export async function maakProbeerLink(formData: FormData): Promise<void> {
  await requireAdmin();
  const name = String(formData.get("name") ?? "").trim().slice(0, 80);
  if (!name) return;
  await saveProbeer(slugify(name), { ...PROBEER_DEFAULTS, name });
  revalidatePath("/admin/probeer");
}
