import { DEMO_COMPANY_ID } from "@/lib/demo";

/**
 * Verhuizers op de marketplace (comma-gescheiden bedrijfs-ID's in MARKT_BEDRIJVEN).
 * Nog niemand ingesteld: de demo-verhuizer, zodat de flow lokaal te testen is.
 */
export function marktBedrijfIds(): string[] {
  const ids = (process.env.MARKT_BEDRIJVEN ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return ids.length > 0 ? ids : [DEMO_COMPANY_ID];
}
