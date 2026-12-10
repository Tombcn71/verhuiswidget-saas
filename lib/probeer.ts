/** Gegevens voor de probeerpagina (/probeer/<naam>); client-veilig, geen DB-imports. */

export type ProbeerData = {
  name: string;
  /** Plaats van de vestiging; volgt uit postcode + huisnummer. */
  plaats: string;
  /** Het gekozen adres als tekst, bijv. "Stationsweg 12, 2515BS Den Haag". */
  adres: string;
  postcode: string;
  huisnummer: string;
  /** Uit Google, als hij zijn bedrijf heeft aangetikt. */
  placeId: string;
  website: string;
  rating: number | null;
  reviewCount: number | null;
  phone: string;
  /** Hier wil de verhuizer de boekingen ontvangen. */
  email: string;
  logoUrl: string | null;
  /** Schuif: % goedkoper (negatief) of duurder dan de gemiddelde prijs. */
  pct: number;
  /** Kamers die hij heeft aangetikt (id's uit PROBEER_ROOMS). */
  rooms: string[];
  /** Aantal per spul: "kamer:spul" of "extra:spul". Ontbreekt = standaard (1). */
  qty: Record<string, number>;
};

export const PROBEER_DEFAULTS: ProbeerData = {
  name: "",
  plaats: "",
  adres: "",
  postcode: "",
  huisnummer: "",
  placeId: "",
  website: "",
  rating: null,
  reviewCount: null,
  phone: "",
  email: "",
  logoUrl: null,
  pct: 0,
  rooms: [],
  qty: {},
};

export type ProbeerItem = {
  id: string;
  name: string;
  volumeM3: number;
  /** Plek van het groene label op de foto, in % van breedte en hoogte. */
  x?: number;
  y?: number;
};

export type ProbeerRoom = { id: string; label: string; photo: string; items: ProbeerItem[] };

const foto = (home: string, f: string) => `/voorbeeldwoningen/${home}/${f}.jpg`;

export const PROBEER_ROOMS: ProbeerRoom[] = [
  {
    id: "woonkamer",
    label: "Woonkamer",
    photo: foto("appartement", "woonkamer"),
    items: [
      { id: "bank", name: "Bank", volumeM3: 1.8, x: 24, y: 59 },
      { id: "fauteuil", name: "Fauteuil", volumeM3: 0.6, x: 41, y: 47 },
      { id: "fauteuil-2", name: "Fauteuil", volumeM3: 0.6, x: 22, y: 76 },
      { id: "salontafel", name: "Salontafel", volumeM3: 0.4, x: 51, y: 67 },
      { id: "boekenkast", name: "Boekenkast", volumeM3: 1.0, x: 84, y: 34 },
      { id: "eettafel", name: "Eettafel met stoelen", volumeM3: 1.2, x: 72, y: 50 },
      { id: "tv-meubel", name: "TV-meubel", volumeM3: 0.6, x: 86, y: 78 },
      { id: "tv", name: "Televisie", volumeM3: 0.2, x: 88, y: 62 },
      { id: "schilderij", name: "Schilderijen en lampen", volumeM3: 0.3, x: 22, y: 26 },
      { id: "dozen", name: "Dozen met boeken en decoratie (15)", volumeM3: 1.5 },
      { id: "overig", name: "Overige kleine spullen", volumeM3: 1.0 },
    ],
  },
  {
    id: "slaapkamer",
    label: "Slaapkamer",
    photo: foto("appartement", "slaapkamer"),
    items: [
      { id: "bed", name: "Tweepersoonsbed", volumeM3: 1.4, x: 46, y: 62 },
      { id: "kledingkast", name: "Kledingkast", volumeM3: 1.5, x: 40, y: 26 },
      { id: "ladekast", name: "Ladekast", volumeM3: 0.5, x: 57, y: 42 },
      { id: "nachtkastje", name: "Nachtkastje", volumeM3: 0.2, x: 80, y: 86 },
      { id: "nachtkastje-2", name: "Nachtkastje", volumeM3: 0.2, x: 22, y: 80 },
      { id: "spiegel", name: "Spiegel", volumeM3: 0.1, x: 76, y: 26 },
      { id: "dozen", name: "Dozen met kleding (10)", volumeM3: 1.2 },
      { id: "overig", name: "Overige kleine spullen", volumeM3: 0.5 },
    ],
  },
  {
    id: "slaapkamer-2",
    label: "Slaapkamer 2",
    photo: foto("appartement", "slaapkamer-2"),
    items: [
      { id: "bed", name: "Eenpersoonsbed", volumeM3: 0.9, x: 28, y: 72 },
      { id: "bureau", name: "Bureau", volumeM3: 0.7, x: 68, y: 52 },
      { id: "stoel", name: "Bureaustoel", volumeM3: 0.3, x: 52, y: 63 },
      { id: "boekenkast", name: "Boekenkast", volumeM3: 0.8, x: 64, y: 40 },
      { id: "kast", name: "Open kast", volumeM3: 0.5, x: 80, y: 57 },
      { id: "wasrek", name: "Wasrek", volumeM3: 0.2, x: 77, y: 76 },
      { id: "dozen", name: "Dozen met spullen (8)", volumeM3: 0.8 },
      { id: "overig", name: "Overige kleine spullen", volumeM3: 0.8 },
    ],
  },
  {
    id: "keuken",
    label: "Keuken",
    photo: foto("appartement", "keuken"),
    items: [
      { id: "koelkast", name: "Koelkast", volumeM3: 0.9, x: 78, y: 40 },
      { id: "tafel", name: "Ronde tafel", volumeM3: 0.5, x: 78, y: 66 },
      { id: "stoelen", name: "Stoelen", volumeM3: 0.4, x: 76, y: 88 },
      { id: "magnetron", name: "Magnetron", volumeM3: 0.1, x: 22, y: 26 },
      { id: "dozen", name: "Dozen met keukenspullen (12)", volumeM3: 1.5, x: 30, y: 52 },
      { id: "overig", name: "Kleine apparaten", volumeM3: 0.8 },
    ],
  },
  {
    id: "berging",
    label: "Berging",
    photo: foto("appartement", "berging"),
    items: [
      { id: "fiets", name: "Fiets", volumeM3: 0.8, x: 38, y: 70 },
      { id: "wasmachine", name: "Wasmachine", volumeM3: 0.6, x: 74, y: 66 },
      { id: "stelling", name: "Stelling", volumeM3: 0.8, x: 22, y: 30 },
      { id: "verf", name: "Verf en gereedschap", volumeM3: 1.0, x: 22, y: 54 },
      { id: "dozen", name: "Verhuisdozen (12)", volumeM3: 2.5, x: 68, y: 34 },
      { id: "stofzuiger", name: "Stofzuiger", volumeM3: 0.1, x: 78, y: 84 },
    ],
  },
];

/** Spullen die erbij kunnen, los van een kamer. */
export const PROBEER_EXTRAS: { id: string; name: string; volumeM3: number }[] = [
  { id: "wasmachine", name: "Wasmachine", volumeM3: 0.6 },
  { id: "bureau", name: "Bureau", volumeM3: 0.7 },
  { id: "fiets", name: "Fiets", volumeM3: 0.8 },
  { id: "piano", name: "Piano", volumeM3: 1.5 },
  { id: "dozen", name: "Verhuisdozen (10 stuks)", volumeM3: 0.9 },
  { id: "tuinset", name: "Tuinset", volumeM3: 1.2 },
];

/** Alleen 06 (ook als +316 of 00316). */
export const isMobiel = (v: string) => /^(06|\+316|00316)\d{8}$/.test(v.replace(/[\s\-().]/g, ""));
export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

export const itemKey = (roomId: string, itemId: string) => `${roomId}:${itemId}`;
export const qtyOf = (data: Pick<ProbeerData, "qty">, key: string) => Math.max(0, Math.min(20, data.qty[key] ?? 1));

/** Spullen met aantal, voor de prijsberekening. Extra's staan standaard op 0. */
export function probeerInventory(data: ProbeerData) {
  const out: { name: string; quantity: number; volumeM3: number; category: string }[] = [];
  for (const room of PROBEER_ROOMS) {
    if (!data.rooms.includes(room.id)) continue;
    for (const it of room.items) {
      const q = qtyOf(data, itemKey(room.id, it.id));
      if (q > 0) out.push({ name: it.name, quantity: q, volumeM3: it.volumeM3, category: "meubel" });
    }
  }
  for (const ex of PROBEER_EXTRAS) {
    const q = Math.max(0, Math.min(20, data.qty[itemKey("extra", ex.id)] ?? 0));
    if (q > 0) out.push({ name: ex.name, quantity: q, volumeM3: ex.volumeM3, category: "meubel" });
  }
  return out;
}

export function cleanProbeerData(raw: unknown): ProbeerData {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const qty: Record<string, number> = {};
  if (r.qty && typeof r.qty === "object") {
    for (const [k, v] of Object.entries(r.qty as Record<string, unknown>).slice(0, 200)) {
      if (/^[a-z0-9-]+:[a-z0-9-]+$/.test(k) && typeof v === "number" && Number.isFinite(v)) {
        qty[k] = Math.max(0, Math.min(20, Math.round(v)));
      }
    }
  }
  const logo = str(r.logoUrl, 500);
  return {
    name: str(r.name, 80),
    plaats: str(r.plaats, 60),
    adres: str(r.adres, 120),
    postcode: str(r.postcode, 8),
    huisnummer: str(r.huisnummer, 10),
    placeId: /^[\w-]{1,200}$/.test(str(r.placeId, 200)) ? str(r.placeId, 200) : "",
    website: str(r.website, 200),
    rating: typeof r.rating === "number" && r.rating >= 1 && r.rating <= 5 ? r.rating : null,
    reviewCount: typeof r.reviewCount === "number" && r.reviewCount >= 0 ? Math.round(r.reviewCount) : null,
    phone: str(r.phone, 20),
    email: str(r.email, 120),
    logoUrl: /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/logos\/probeer\//.test(logo) ? logo : null,
    pct: Math.max(-50, Math.min(50, Math.round(Number(r.pct) || 0))),
    rooms: Array.isArray(r.rooms) ? [...new Set(r.rooms.filter((x): x is string => PROBEER_ROOMS.some((y) => y.id === x)))] : [],
    qty,
  };
}
