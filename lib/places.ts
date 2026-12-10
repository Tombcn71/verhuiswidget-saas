/**
 * Google Places API (New): verhuisbedrijven zoeken per plaats, voor de
 * verkoop-CRM van moverAI. Sleutel: GOOGLE_PLACES_API_KEY.
 */

export type PlaceResult = {
  placeId: string;
  name: string;
  address: string | null;
  city: string | null;
  phone: string | null;
  website: string | null;
  rating: number | null;
  reviewCount: number | null;
};

const ENDPOINT = "https://places.googleapis.com/v1/places:searchText";
// Alleen de velden die we gebruiken (bepaalt ook de prijs per zoekopdracht).
const FIELD_MASK = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.addressComponents",
  "places.nationalPhoneNumber",
  "places.websiteUri",
  "places.rating",
  "places.userRatingCount",
  "places.businessStatus",
  "nextPageToken",
].join(",");

export class PlacesConfigError extends Error {}

type ApiPlace = {
  id: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  addressComponents?: { longText?: string; types?: string[] }[];
  nationalPhoneNumber?: string;
  websiteUri?: string;
  rating?: number;
  userRatingCount?: number;
  businessStatus?: string;
};

/** Eén pagina (max. 20) resultaten voor "<term> in <plaats>". */
export async function searchMovers(
  term: string,
  city: string,
  pageToken?: string | null,
): Promise<{ places: PlaceResult[]; nextPageToken: string | null }> {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) throw new PlacesConfigError("GOOGLE_PLACES_API_KEY ontbreekt.");

  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": key,
      "X-Goog-FieldMask": FIELD_MASK,
    },
    body: JSON.stringify({
      textQuery: `${term} in ${city}`,
      languageCode: "nl",
      regionCode: "NL",
      pageSize: 20,
      ...(pageToken ? { pageToken } : {}),
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Google Places gaf ${res.status}: ${detail.slice(0, 200)}`);
  }
  const data = (await res.json()) as { places?: ApiPlace[]; nextPageToken?: string };

  const places = (data.places ?? [])
    // Gesloten bedrijven overslaan.
    .filter((p) => p.businessStatus !== "CLOSED_PERMANENTLY")
    .map((p) => ({
      placeId: p.id,
      name: p.displayName?.text?.trim() || "Onbekend",
      address: p.formattedAddress ?? null,
      city: p.addressComponents?.find((c) => c.types?.includes("locality"))?.longText ?? null,
      phone: p.nationalPhoneNumber ?? null,
      website: p.websiteUri ?? null,
      rating: p.rating ?? null,
      reviewCount: p.userRatingCount ?? null,
    }));
  return { places, nextPageToken: data.nextPageToken ?? null };
}

/** Zoektermen en plaatsen voor kleine, beginnende verhuizers in de startregio. */
export const ZOEKTERMEN = [
  "verhuisbedrijf", "verhuisservice", "verhuizers", "studentenverhuizing",
];
export const REGIO_PLAATSEN = [
  "Den Haag", "Rotterdam", "Delft", "Schiedam", "Zoetermeer", "Rijswijk", "Capelle aan den IJssel",
];

// ---------- Google-reviews voor de marketplace ----------

export type GoogleReviews = {
  rating: number;
  count: number;
  url: string | null;
  reviews: { author: string; rating: number; text: string; when: string }[];
};

/** Zoek een bedrijf op naam (en plaats) om het Google-profiel te koppelen. Max. 5 resultaten. */
export async function findBusiness(query: string): Promise<PlaceResult[]> {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) throw new PlacesConfigError("GOOGLE_PLACES_API_KEY ontbreekt.");
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": FIELD_MASK },
    body: JSON.stringify({ textQuery: query, languageCode: "nl", regionCode: "NL", pageSize: 5 }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Google Places gaf ${res.status}`);
  const data = (await res.json()) as { places?: ApiPlace[] };
  return (data.places ?? []).slice(0, 5).map((p) => ({
    placeId: p.id,
    name: p.displayName?.text ?? "",
    address: p.formattedAddress ?? null,
    city: null,
    phone: p.nationalPhoneNumber ?? null,
    website: p.websiteUri ?? null,
    rating: p.rating ?? null,
    reviewCount: p.userRatingCount ?? null,
  }));
}

/**
 * Cijfer, aantal en de nieuwste reviews van een Google-profiel. Wordt hooguit eens per dag
 * opnieuw opgehaald (Next-cache), zodat het weinig kost. Geeft null bij een fout.
 */
export async function placeReviews(placeId: string): Promise<GoogleReviews | null> {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key || !/^[\w-]+$/.test(placeId)) return null;
  try {
    const res = await fetch(`https://places.googleapis.com/v1/places/${placeId}?languageCode=nl`, {
      headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": "rating,userRatingCount,reviews,googleMapsUri" },
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const d = (await res.json()) as {
      rating?: number;
      userRatingCount?: number;
      googleMapsUri?: string;
      reviews?: {
        rating?: number;
        publishTime?: string;
        relativePublishTimeDescription?: string;
        text?: { text?: string };
        originalText?: { text?: string };
        authorAttribution?: { displayName?: string };
      }[];
    };
    if (!d.rating || !d.userRatingCount) return null;
    const reviews = (d.reviews ?? [])
      .filter((r) => (r.text?.text || r.originalText?.text) && r.rating)
      .sort((a, b) => (b.publishTime ?? "").localeCompare(a.publishTime ?? ""))
      .slice(0, 3)
      .map((r) => ({
        author: r.authorAttribution?.displayName ?? "Google-gebruiker",
        rating: r.rating ?? 5,
        text: (r.text?.text || r.originalText?.text || "").slice(0, 280),
        when: r.relativePublishTimeDescription ?? "",
      }));
    return { rating: d.rating, count: d.userRatingCount, url: d.googleMapsUri ?? null, reviews };
  } catch {
    return null;
  }
}

// ---------- Zoeken terwijl je typt (probeerpagina) ----------

export type BusinessSuggestion = { placeId: string; name: string; detail: string };

/** Live suggesties (Autocomplete). Leeg bij een fout: de verhuizer kan dan gewoon zelf invullen. */
export async function suggestBusinesses(input: string, sessionToken: string): Promise<BusinessSuggestion[]> {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) return [];
  try {
    const res = await fetch("https://places.googleapis.com/v1/places:autocomplete", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key },
      body: JSON.stringify({ input, sessionToken, languageCode: "nl", includedRegionCodes: ["nl"] }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      suggestions?: {
        placePrediction?: {
          placeId: string;
          structuredFormat?: { mainText?: { text?: string }; secondaryText?: { text?: string } };
        };
      }[];
    };
    return (data.suggestions ?? []).flatMap((s) => {
      const p = s.placePrediction;
      const name = p?.structuredFormat?.mainText?.text;
      return p && name ? [{ placeId: p.placeId, name, detail: p.structuredFormat?.secondaryText?.text ?? "" }] : [];
    });
  } catch {
    return [];
  }
}

export type BusinessDetails = {
  name: string;
  /** Straat, huisnummer, postcode en plaats als één regel. */
  adres: string;
  postcode: string;
  huisnummer: string;
  plaats: string;
  phone: string;
  website: string;
  rating: number | null;
  reviewCount: number | null;
};

export async function businessDetails(placeId: string, sessionToken: string): Promise<BusinessDetails | null> {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key || !/^[\w-]+$/.test(placeId) || !/^[\w-]*$/.test(sessionToken)) return null;
  try {
    const res = await fetch(
      `https://places.googleapis.com/v1/places/${placeId}?languageCode=nl&sessionToken=${sessionToken}`,
      {
        headers: {
          "X-Goog-Api-Key": key,
          "X-Goog-FieldMask": "displayName,addressComponents,nationalPhoneNumber,websiteUri,rating,userRatingCount",
        },
        signal: AbortSignal.timeout(6000),
      },
    );
    if (!res.ok) return null;
    const p = (await res.json()) as ApiPlace;
    const part = (type: string) => p.addressComponents?.find((c) => c.types?.includes(type))?.longText ?? "";
    return {
      name: p.displayName?.text?.trim() ?? "",
      adres: part("route")
        ? `${part("route")} ${part("street_number")}, ${part("postal_code")} ${part("locality")}`
        : "",
      postcode: part("postal_code"),
      huisnummer: part("street_number"),
      plaats: part("locality"),
      phone: p.nationalPhoneNumber ?? "",
      website: p.websiteUri ?? "",
      rating: p.rating ?? null,
      reviewCount: p.userRatingCount ?? null,
    };
  } catch {
    return null;
  }
}
