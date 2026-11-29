"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { requireAdmin } from "@/lib/admin";
import { companies, db } from "@/lib/db";

/** Verhuizer in of uit de prijsvergelijking van de marketplace. */
export async function setMarkt(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = String(formData.get("companyId") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  await db.update(companies).set({ markt: formData.get("markt") === "1" }).where(eq(companies.id, id));
  revalidatePath("/admin/verhuizers");
}
