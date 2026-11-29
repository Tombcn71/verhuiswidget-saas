"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { invoiceAndSend } from "@/lib/commission-invoices";

/** Test/handmatig: commissiefactuur nu maken en naar de verhuizer mailen (normaal op de verhuisdag). */
export async function sendCommissionInvoiceNow(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = String(formData.get("leadId") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  await invoiceAndSend(id);
  revalidatePath("/admin/boekingen");
}
