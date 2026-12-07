"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { companies, db } from "@/lib/db";
import { requireAdminCompany } from "@/lib/current-company";

/** Bewaart het geüploade logo (of haalt het weg). Alleen bestanden uit de eigen logomap. */
export async function saveLogoAction(url: string | null): Promise<void> {
  const company = await requireAdminCompany();
  if (url) {
    const u = new URL(url);
    if (!u.hostname.endsWith(".public.blob.vercel-storage.com") || !u.pathname.startsWith(`/logos/${company.id}/`)) {
      throw new Error("Ongeldig logo");
    }
  }
  await db.update(companies).set({ logoUrl: url }).where(eq(companies.id, company.id));
  revalidatePath("/dashboard/instellingen");
}
