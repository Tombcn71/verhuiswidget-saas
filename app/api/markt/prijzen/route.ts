import { z } from "zod";
import { calculatePrice, isRushDate } from "@/lib/pricing";
import { approachKm } from "@/lib/route";
import { futureDate, geoPoint, jsonResponse as json } from "@/lib/widget-request";
import { marktBedrijven } from "@/lib/markt";
import { placeReviews } from "@/lib/places";

export const runtime = "nodejs";

const schema = z.object({
  inventory: z
    .array(
      z.object({
        name: z.string().max(120),
        quantity: z.coerce.number().int().min(1).max(200),
        volumeM3: z.coerce.number().min(0).max(50),
        category: z.string().max(40).optional(),
        room: z.string().max(60).optional(),
      }),
    )
    .min(1)
    .max(300),
  move: z.object({
    fromFloor: z.string().max(40).optional().or(z.literal("")),
    hasElevator: z.boolean().default(false),
    streetAccessible: z.boolean().default(true),
    moveDate: futureDate,
    distanceKm: z.coerce.number().min(0).max(5000).default(0),
    fromPoint: geoPoint,
    toPoint: geoPoint,
  }),
  options: z.object({
    packing: z.boolean().default(false),
    assembly: z.boolean().default(false),
    boxes: z.boolean().default(false),
    storageMonths: z.coerce.number().int().min(0).max(36).default(0),
  }),
});

/**
 * Marketplace: dezelfde inboedel (één scan) doorrekenen met de tarieven van elke
 * aangesloten verhuizer. Geeft de prijzen terug, goedkoopste eerst.
 */
export async function POST(request: Request) {
  let parsed;
  try {
    parsed = schema.parse(await request.json());
  } catch {
    return json({ error: "Ongeldige aanvraag." }, 400);
  }

  const results = await Promise.all(
    (await marktBedrijven()).map(async (company) => {
      const approach = await approachKm(company, parsed.move.fromPoint, parsed.move.toPoint);
      const price = calculatePrice(company, {
        inventory: parsed.inventory.map((it) => ({ ...it, category: it.category ?? "overig" })),
        distanceKm: parsed.move.distanceKm,
        approachKm: approach,
        options: parsed.options,
        fromFloor: Number(parsed.move.fromFloor) || 0,
        hasElevator: parsed.move.hasElevator,
        streetAccessible: parsed.move.streetAccessible,
        rush: isRushDate(parsed.move.moveDate),
        moveDate: parsed.move.moveDate,
      });
      const google = company.googlePlaceId ? await placeReviews(company.googlePlaceId) : null;
      return { key: company.id, id: company.id, name: company.name, logoUrl: company.logoUrl, totalCents: price.totalCents, google };
    }),
  );

  const verhuizers = results.sort((a, b) => a.totalCents - b.totalCents);
  return json({ verhuizers });
}
