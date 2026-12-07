"use client";

import { track } from "@vercel/analytics";
import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from "react";
import type { LeadSource } from "@/lib/leads";
import { isValidPhone } from "@/lib/phone";
import {
  Bath,
  Bed,
  Briefcase,
  Building,
  Camera,
  CircleArrowLeft,
  DoorOpen,
  Home,
  ImageIcon,
  MapPin,
  Minus,
  Plus,
  Sofa,
  Sparkles,
  Table,
  Utensils,
} from "@/app/_components/icons";
import { FLOOR_TYPES, boxCount, totalVolume, type MovePlanning } from "@/lib/pricing";
import { planningRows } from "@/lib/planning";
import { ChevronRight, CircleCheck, Clock, Globe, Info, Link2, Loader2, Package, Star, Truck, Users, type LucideIcon } from "lucide-react";
import { upload } from "@vercel/blob/client";
import { useRouter } from "next/navigation";
import { Logo } from "@/app/_components/logo";
import { AddressInput, EMPTY_ADDRESS, addressText, type AddressValue } from "./address-input";
import { InAppCamera, canUseInAppCamera } from "./in-app-camera";
import { SAMPLE_HOMES, type SampleHome } from "./sample-homes";

export const ROOM_PRESETS: { label: string; Icon: typeof Sofa }[] = [
  { label: "Woonkamer", Icon: Sofa },
  { label: "Keuken", Icon: Utensils },
  { label: "Slaapkamer", Icon: Bed },
  { label: "Badkamer", Icon: Bath },
  { label: "Eetkamer", Icon: Table },
  { label: "Kantoor", Icon: Briefcase },
];

// Doosregels uit de AI-analyse (zie lib/gemini.ts): "Inhoud … (verhuisdozen)"
// direct onder de kast, en per kamer "Losse spullen (verhuisdozen)".
const BOX_LINE_RE = /verhuisdo/i;
const CONTENT_LINE_RE = /^inhoud\b/i;

type CompanyPublic = {
  id: string;
  name: string;
  logoUrl: string | null;
  primaryColor: string;
};

// Test je tarieven: de AI-analyse van een voorbeeldwoning onthouden (alleen in
// deze browser). Versie ophogen als de analyse-prompt (lib/gemini.ts) verandert.
const SAMPLE_CACHE_VERSION = 1;
const sampleCacheKey = (companyId: string, homeId: string) =>
  `moverai:sample-analysis:v${SAMPLE_CACHE_VERSION}:${companyId}:${homeId}`;

function readSampleAnalysis(companyId: string, homeId: string): unknown[] | null {
  try {
    const raw = localStorage.getItem(sampleCacheKey(companyId, homeId));
    const parsed = raw ? JSON.parse(raw) : null;
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function writeSampleAnalysis(companyId: string, homeId: string, rooms: unknown) {
  try {
    localStorage.setItem(sampleCacheKey(companyId, homeId), JSON.stringify(rooms));
  } catch {
    // opslag vol of geblokkeerd — dan analyseert de AI de volgende keer opnieuw
  }
}

/** Gegevens van een verhuisbedrijf dat de demo via een persoonlijke link opent. */
export type DemoContact = { name?: string | null; email?: string | null; phone?: string | null };

// Demo-voorbeeldadressen (PDOK-coördinaten), zodat de adresstap meteen klopt.
const DEMO_FROM: AddressValue = {
  postcode: "3511 AR",
  houseNumber: "50",
  addition: "",
  resolved: { label: "Oudegracht 50, 3511AR Utrecht", lat: 52.09503549, lon: 5.11688839 },
};
const DEMO_TO: AddressValue = {
  postcode: "1012 LG",
  houseNumber: "1",
  addition: "",
  resolved: { label: "Damrak 1, 1012LG Amsterdam", lat: 52.37714446, lon: 4.89803846 },
};

/** Voorkeursdatum in de demo: drie weken vanaf vandaag. */
function demoMoveDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 21);
  return d.toLocaleDateString("sv-SE");
}

type Photo = { id: string; file: Blob; url: string; room: string; blobUrl?: string };

type PriceLine = { label: string; amountCents: number; detail?: string };
type InventoryItem = {
  name: string;
  quantity: number;
  volumeM3: number;
  category: string;
  room?: string;
  x?: number;
  y?: number;
  needsInfo?: boolean;
};

type Result = {
  demo?: boolean;
  inventory: InventoryItem[];
  totalVolumeM3: number;
  breakdown: PriceLine[];
  subtotalCents: number;
  vatCents: number;
  totalCents: number;
  emailSent: boolean;
  /** Link "Ja, ik wil boeken" (niet bij demo/preview). */
  acceptUrl?: string | null;
  /** Wagens, ploeg en uren (verhuizen); voor het slotscherm van de demo. */
  planning?: MovePlanning;
};

/**
 * JSON van onze eigen API. Bij een time-out of serverfout stuurt Vercel een
 * HTML-pagina; dan een begrijpelijke melding i.p.v. Safari's "The string did not
 * match the expected pattern".
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function readJson(res: Response, fallback: string): Promise<any> {
  try {
    return await res.json();
  } catch {
    throw new Error(fallback);
  }
}

/** Kubieke meters met een Nederlandse komma, bijv. "30,1". */
const m3 = (value: number, decimals: number) =>
  value.toLocaleString("nl-NL", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

/** Iconen bij het planningsblok op het slotscherm van de demo (de mail gebruikt emoji). */
const PLANNING_ICON: Record<string, LucideIcon> = {
  Wagens: Truck,
  Ploeg: Users,
  Duur: Clock,
  Volume: Package,
};

// Nep-inboedel per kamer voor de testmodus (zie analyzeAndContinue).
const TEST_INBOEDEL: Record<string, InventoryItem[]> = {
  Woonkamer: [
    { name: "Driezitsbank", quantity: 1, volumeM3: 2.2, category: "meubel" },
    { name: "Salontafel", quantity: 1, volumeM3: 0.4, category: "meubel" },
    { name: "Tv-meubel", quantity: 1, volumeM3: 0.6, category: "meubel" },
    { name: "Boekenkast", quantity: 1, volumeM3: 1.2, category: "meubel" },
    { name: "Losse spullen (verhuisdozen)", quantity: 6, volumeM3: 0.06, category: "dozen" },
  ],
  Slaapkamer: [
    { name: "Tweepersoonsbed", quantity: 1, volumeM3: 2.0, category: "meubel" },
    { name: "Kledingkast", quantity: 1, volumeM3: 1.8, category: "meubel" },
    { name: "Nachtkastje", quantity: 2, volumeM3: 0.15, category: "meubel" },
    { name: "Losse spullen (verhuisdozen)", quantity: 5, volumeM3: 0.06, category: "dozen" },
  ],
  Keuken: [
    { name: "Koelkast", quantity: 1, volumeM3: 0.8, category: "apparaat" },
    { name: "Eettafel", quantity: 1, volumeM3: 1.0, category: "meubel" },
    { name: "Stoel", quantity: 4, volumeM3: 0.2, category: "meubel" },
    { name: "Losse spullen (verhuisdozen)", quantity: 8, volumeM3: 0.06, category: "dozen" },
  ],
};

const STEPS = ["Foto's", "Inventaris", "Adressen", "Opties", "Contact", "Resultaat"];
const LAST_INPUT_STEP = 4; // Contact — daarna volgt de offerte
const RESULT_STEP = 5;

const euro = new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR" });
const fmt = (cents: number) => euro.format((cents ?? 0) / 100);
// Huisstijlkleur van de verhuizer (white-label); gezet als --accent op de widget.
const ACCENT_BG = "bg-(--accent)";

async function downscale(file: Blob, maxSize = 1280, quality = 0.8): Promise<Blob> {
  if (!file.type.startsWith("image/")) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((res) =>
      canvas.toBlob(res, "image/jpeg", quality),
    );
    return blob ?? file;
  } catch {
    return file;
  }
}

export function MoveFlow({
  company,
  demo,
  showToggle,
  moveType,
  setMoveType,
  step,
  setStep,
  onBackToIntro,
  preview = false,
  appChrome = false,
  source = "onsite",
  backUrl = null,
  showName = false,
  demoContact,
  prospect,
  calendlyUrl = null,
  markt = false,
}: {
  company: CompanyPublic;
  demo: boolean;
  showToggle: boolean;
  moveType: "verhuizing" | "ontruiming";
  setMoveType: (t: "verhuizing" | "ontruiming") => void;
  step: number;
  setStep: Dispatch<SetStateAction<number>>;
  onBackToIntro?: () => void;
  preview?: boolean;
  /** Volledig-scherm app-weergave (demo, preview én de directe deel-link). */
  appChrome?: boolean;
  /** Kanaal van de lead; bij "onspot" vult de verhuizer de flow in bij de klant. */
  source?: LeadSource;
  /** Website van de verhuizer (losse pagina/Onlink): terugpijl op stap 1 en knop na de offerte. */
  backUrl?: string | null;
  /** Bedrijfsnaam bovenin (alleen de losse pagina via het linkje). */
  showName?: boolean;
  /** Demo via persoonlijke link: gegevens van het benaderde verhuisbedrijf alvast ingevuld. */
  demoContact?: DemoContact;
  /** Slug in de verkoop-CRM van moverAI; reist mee zodat "demo gedaan/boeken" bijgehouden wordt. */
  prospect?: string;
  /** Demo: "Plan een adviesgesprek" aan het eind. */
  calendlyUrl?: string | null;
  /** Marketplace: na de opties kiest de klant een verhuizer uit de lijst met prijzen. */
  markt?: boolean;
}) {
  const chrome = demo || appChrome;

  // Elke nieuwe stap begint bovenaan, niet op de scrollpositie van de vorige
  // stap (bijv. halverwege na een lange inventarislijst). In een pop-up op de
  // site van de verhuizer scrollt embed.js het venster mee.
  const stepScrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    stepScrollRef.current?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
    if (window.parent !== window) {
      window.parent.postMessage({ type: "verhuiswidget:top" }, "*");
    }
  }, [step]);
  const onspot = source === "onspot";
  const router = useRouter();
  // Demo en preview (Test je tarieven): alles alvast ingevuld, zodat de verhuizer
  // alleen op "Volgende" hoeft. In de preview gaat er toch geen mail uit.
  const prefill = demo || preview;
  // Stap 1 — contact
  // Demo: alleen ingevuld via een persoonlijke demolink (dat zijn z'n eigen gegevens);
  // anders leeg met een voorbeeld als placeholder, zodat hij niets hoeft te wissen.
  const [name, setName] = useState(
    demo ? demoContact?.name || "" : preview ? "Testklant" : "",
  );
  // Demo: het eigen e-mailadres van de verhuizer (leeg als we het niet weten), want
  // de belofte is dat beide mails meteen in zijn mailbox staan.
  const [email, setEmail] = useState(
    demo ? demoContact?.email || "" : preview ? "test@voorbeeld.nl" : "",
  );
  const [phone, setPhone] = useState(
    demo
      ? demoContact?.phone && isValidPhone(demoContact.phone) ? demoContact.phone : ""
      : preview ? "06 12345678" : "",
  );

  // Stap 2 — adressen
  // Demo/preview: voorbeeldadressen alvast gevonden, zodat de bezoeker alleen op "Volgende" hoeft.
  const [from, setFrom] = useState<AddressValue>(prefill ? DEMO_FROM : EMPTY_ADDRESS);
  const [to, setTo] = useState<AddressValue>(prefill ? DEMO_TO : EMPTY_ADDRESS);
  // Afstand ophaal → bezorg; automatisch berekend, door de klant aan te passen.
  const [distanceKm, setDistanceKm] = useState("");
  const [distanceStatus, setDistanceStatus] = useState<"idle" | "loading" | "auto" | "manual">(
    "idle",
  );
  const fromAddress = addressText(from);
  const toAddress = addressText(to);
  const [propertyType, setPropertyType] = useState<"huis" | "appartement">("huis");
  const [fromFloor, setFromFloor] = useState("");
  const [moveDate, setMoveDate] = useState(prefill ? demoMoveDate() : "");
  // Vandaag als JJJJ-MM-DD in de tijdzone van de klant: eerder kiezen kan niet.
  const todayIso = new Date().toLocaleDateString("sv-SE");
  const [roomCount, setRoomCount] = useState("1");
  const [hasElevator, setHasElevator] = useState(false);
  const [streetAccessible, setStreetAccessible] = useState(true);

  // Stap 0 — foto's
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [photoMethod, setPhotoMethod] = useState<"camera" | "gallery" | null>(null);
  const [customRooms, setCustomRooms] = useState<string[]>([]);
  const [showCustomRoom, setShowCustomRoom] = useState(false);
  const [customRoomName, setCustomRoomName] = useState("");
  const pendingRoomRef = useRef<string>("Algemeen");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Stap 1 — inventaris-review
  const [analyzing, setAnalyzing] = useState(false);
  const [roomInventory, setRoomInventory] = useState<
    { name: string; photoCount: number; items: InventoryItem[] }[] | null
  >(null);
  const [newRoomName, setNewRoomName] = useState("");
  const [newItemFor, setNewItemFor] = useState<string | null>(null);
  const [newItemName, setNewItemName] = useState("");

  // Stap 3 — opties (verhuizen)
  const [packing, setPacking] = useState(false);
  const [boxes, setBoxes] = useState(false);
  const [assembly, setAssembly] = useState(false);
  const [storageMonths, setStorageMonths] = useState("0");

  // Stap 3 — extra werkzaamheden (ontruiming)
  const [floorRemoval, setFloorRemoval] = useState(false);
  const [floorType, setFloorType] = useState("laminaat");
  const [floorRemovalM2, setFloorRemovalM2] = useState("");
  const [wallpaper, setWallpaper] = useState(false);
  const [wallpaperM2, setWallpaperM2] = useState("");
  const [holesOn, setHolesOn] = useState(false);
  const [holes, setHoles] = useState("");
  const [painting, setPainting] = useState(false);
  const [paintingM2, setPaintingM2] = useState("");
  const [curtains, setCurtains] = useState(false);

  const isClearance = moveType === "ontruiming";

  // Verzenden
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  // Marketplace: prijzen van de aangesloten verhuizers (één scan, eigen tarieven) en de keuze.
  const [verhuizers, setVerhuizers] = useState<
    {
      key: string; id: string; name: string; logoUrl: string | null; totalCents: number;
      google?: { rating: number; count: number; url: string | null; reviews: { author: string; rating: number; text: string; when: string }[] } | null;
    }[] | null
  >(null);
  const [gekozen, setGekozen] = useState<string | null>(null);
  // Marketplace, laatste stap: eerst de prijzen (lijst → detail), dan pas gegevens. Niets vooraf betalen.
  const [fase, setFase] = useState<"lijst" | "detail" | "contact">("lijst");
  const marktKeuze = markt && step === LAST_INPUT_STEP;
  // Lokaal testen zonder kosten: AI-analyse nabootsen. Alleen met NEXT_PUBLIC_TEST_ANALYSE=on, nooit live.
  const testAnalyse =
    markt && process.env.NODE_ENV === "development" && process.env.NEXT_PUBLIC_TEST_ANALYSE === "on";
  // Demo: "boeken" zonder echte lead; toont wat er in het echt gebeurt.
  const [demoBooked, setDemoBooked] = useState(false);

  const accent = company.primaryColor;
  const fillClass = ACCENT_BG;
  const fillStyle = undefined;

  useEffect(() => {
    return () => photos.forEach((p) => URL.revokeObjectURL(p.url));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Foto's bewaren in sessionStorage. Op telefoons herlaadt de browser de site
  // van de verhuizer soms terwijl de camera-app open is; dan gaan de al
  // geüploade foto's niet verloren. Alleen foto's die al in Blob staan (URL).
  const draftKey = `moverai:fotos:${company.id}`;
  const draftRestored = useRef(false);
  useEffect(() => {
    if (demo || preview) return;
    let draft: {
      photos: { id: string; room: string; blobUrl: string }[];
      customRooms: string[];
    } | null = null;
    try {
      const raw = sessionStorage.getItem(draftKey);
      draft = raw ? JSON.parse(raw) : null;
    } catch {
      // geen opslag beschikbaar (privémodus, geblokkeerd) — gewoon opnieuw beginnen
    }
    // Pas na de eerste render terugzetten (sessionStorage bestaat niet op de
    // server); daarna pas opslaan, anders overschrijft de lege start het concept.
    queueMicrotask(() => {
      if (draft?.photos.length) {
        setPhotos(draft.photos.map((p) => ({ ...p, url: p.blobUrl, file: new Blob() })));
        setCustomRooms(draft.customRooms ?? []);
        setPhotoMethod("gallery");
      }
      draftRestored.current = true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (demo || preview || !draftRestored.current) return;
    try {
      // Offerte verstuurd: concept opruimen.
      if (result) {
        sessionStorage.removeItem(draftKey);
        return;
      }
      const saved = photos
        .filter((p) => p.blobUrl)
        .map((p) => ({ id: p.id, room: p.room, blobUrl: p.blobUrl! }));
      if (saved.length) {
        sessionStorage.setItem(draftKey, JSON.stringify({ photos: saved, customRooms }));
      } else {
        sessionStorage.removeItem(draftKey);
      }
    } catch {
      // negeren
    }
  }, [photos, customRooms, result, demo, preview, draftKey]);

  const onFiles = useCallback(
    async (room: string, list: FileList | Blob[] | null) => {
      if (!list?.length) return;
      const incoming: Photo[] = [];
      for (const file of Array.from(list).slice(0, 14)) {
        const blob = await downscale(file);
        const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        const photo: Photo = { id, file: blob, url: URL.createObjectURL(blob), room };
        // Echte aanvraag: foto direct naar Vercel Blob (buiten de serverless-limiet om).
        if (!demo && !preview) {
          try {
            const res = await upload(`widget/${company.id}/${id}.jpg`, blob, {
              access: "public",
              handleUploadUrl: "/api/widget/blob-upload",
            });
            photo.blobUrl = res.url;
          } catch {
            // geen blob-token / upload mislukt — ga door zonder opgeslagen foto
          }
        }
        incoming.push(photo);
      }
      setPhotos((p) => [...p, ...incoming].slice(0, 14));
    },
    [demo, preview, company.id],
  );

  // Camera ín de widget (zie InAppCamera); valt terug op de camera-app als het
  // niet kan of de klant geen toestemming geeft.
  const [cameraRoom, setCameraRoom] = useState<string | null>(null);
  const [cameraFailed, setCameraFailed] = useState(false);

  // Marketplace: eerst de kamer kiezen, dan per kamer "Foto maken" of "Uploaden".
  const [keuzeKamer, setKeuzeKamer] = useState<string | null>(null);
  const openKamer = (room: string, methode: "camera" | "gallery") => {
    setPhotoMethod(methode);
    setKeuzeKamer(null);
    pendingRoomRef.current = room;
    setError(null);
    if (methode === "camera" && !cameraFailed && canUseInAppCamera()) {
      setCameraRoom(room);
      return;
    }
    const input = fileInputRef.current;
    if (!input) return;
    if (methode === "camera") input.setAttribute("capture", "environment");
    else input.removeAttribute("capture");
    input.click();
  };

  const openRoomPicker = (room: string) => {
    pendingRoomRef.current = room;
    setError(null);
    if (photoMethod === "camera" && chrome && !cameraFailed && canUseInAppCamera()) {
      setCameraRoom(room);
      return;
    }
    fileInputRef.current?.click();
  };

  // Preview: foto's van een voorbeeldwoning klaarzetten (zonder downscale; ze
  // staan al op formaat in public/voorbeeldwoningen).
  const [loadingSample, setLoadingSample] = useState<string | null>(null);
  const [sampleHome, setSampleHome] = useState<SampleHome | null>(null);
  const [usedSampleCache, setUsedSampleCache] = useState(false);
  const loadSampleHome = async (home: SampleHome) => {
    setLoadingSample(home.id);
    setError(null);
    try {
      const loaded = await Promise.all(
        home.photos.map(async ({ room, file }): Promise<Photo> => {
          const res = await fetch(`/voorbeeldwoningen/${home.id}/${file}.jpg`);
          if (!res.ok) throw new Error();
          const blob = await res.blob();
          const id = `${home.id}-${file}-${Date.now()}`;
          return { id, file: blob, url: URL.createObjectURL(blob), room };
        }),
      );
      const presetLabels = ROOM_PRESETS.map((r) => r.label);
      setCustomRooms([...new Set(home.photos.map((p) => p.room))].filter((r) => !presetLabels.includes(r)));
      setPhotos(loaded);
      setSampleHome(home);
      setPhotoMethod("gallery");
    } catch {
      setError("De voorbeeldfoto's konden niet worden geladen. Probeer het opnieuw.");
    } finally {
      setLoadingSample(null);
    }
  };

  const removePhoto = (id: string) => {
    setPhotos((ps) => {
      const target = ps.find((p) => p.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return ps.filter((p) => p.id !== id);
    });
  };

  // Beide adressen gevonden: rij-afstand ophalen. Lukt dat niet, dan vult de
  // klant 'm zelf in.
  const fromPoint = from.resolved;
  const toPoint = to.resolved;
  useEffect(() => {
    if (isClearance || !fromPoint || !toPoint) return;
    let cancelled = false;
    (async () => {
      setDistanceStatus("loading");
      try {
        const params = new URLSearchParams({
          from: `${fromPoint.lat},${fromPoint.lon}`,
          to: `${toPoint.lat},${toPoint.lon}`,
        });
        const res = await fetch(`/api/widget/distance?${params}`);
        const data = (await res.json()) as { km: number | null };
        if (cancelled) return;
        setDistanceKm(data.km == null ? "" : String(data.km));
        setDistanceStatus(data.km == null ? "manual" : "auto");
      } catch {
        if (!cancelled) setDistanceStatus("manual");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isClearance, fromPoint, toPoint]);

  const stepValid = useMemo(() => {
    if (step === 0) return photos.length > 0 || testAnalyse;
    if (step === 2)
      return isClearance
        ? !!from.resolved
        : !!from.resolved && !!to.resolved && Number(distanceKm) > 0;
    if (marktKeuze && fase === "lijst") return false;
    if (marktKeuze && fase === "detail") return !!gekozen;
    if (marktKeuze && fase === "contact")
      return name.trim().length > 1 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) && isValidPhone(phone);
    if (step === LAST_INPUT_STEP)
      return (
        (!markt || !!gekozen) &&
        name.trim().length > 1 &&
        /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) &&
        isValidPhone(phone)
      );
    return true;
  }, [step, name, email, phone, photos.length, isClearance, from.resolved, to.resolved, distanceKm, markt, gekozen, marktKeuze, fase, testAnalyse]);

  const flatInventory = useMemo<InventoryItem[]>(
    () =>
      (roomInventory ?? []).flatMap((r) =>
        r.items.map((it) => ({ ...it, room: r.name })),
      ),
    [roomInventory],
  );

  const boxTotal = useMemo(() => boxCount(flatInventory), [flatInventory]);

  useEffect(() => {
    if (!markt || step !== LAST_INPUT_STEP || verhuizers) return;
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/markt/prijzen", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            inventory: flatInventory,
            move: {
              fromFloor,
              hasElevator,
              streetAccessible,
              moveDate,
              distanceKm: Number(distanceKm) || 0,
              fromPoint: from.resolved ? { lat: from.resolved.lat, lon: from.resolved.lon } : null,
              toPoint: to.resolved ? { lat: to.resolved.lat, lon: to.resolved.lon } : null,
            },
            options: { packing, assembly, boxes, storageMonths: Number(storageMonths) || 0 },
          }),
        });
        const data = await res.json();
        if (!cancelled) {
          if (!res.ok) throw new Error(data.error ?? "Prijzen berekenen mislukte.");
          setVerhuizers(data.verhuizers);
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Prijzen berekenen mislukte.");
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markt, step, verhuizers]);

  // Test je tarieven: staan de foto's van de voorbeeldwoning er nog ongewijzigd?
  const sampleUntouched =
    !!sampleHome &&
    photos.length === sampleHome.photos.length &&
    photos.every((p) => p.id.startsWith(`${sampleHome.id}-`));

  async function analyzeAndContinue(fresh = false) {
    // Testmodus (marketplace, alleen lokaal): geen betaalde AI-analyse, maar een nep-inboedel.
    if (testAnalyse) {
      setAnalyzing(true);
      setError(null);
      await new Promise((r) => setTimeout(r, 1500));
      const kamers = [...new Set(photos.map((p) => p.room))];
      const rooms = (kamers.length ? kamers : ["Woonkamer", "Slaapkamer", "Keuken"]).map((naam) => ({
        name: naam,
        photoCount: Math.max(1, photos.filter((p) => p.room === naam).length),
        items: TEST_INBOEDEL[naam] ?? TEST_INBOEDEL.Woonkamer,
      }));
      setRoomInventory(rooms);
      setRoomCount(String(rooms.length));
      setAnalyzing(false);
      setStep(1);
      return;
    }
    // Voorbeeldwoning die de AI al eens analyseerde: meteen door, zodat de
    // verhuizer na het aanpassen van zijn tarieven niet opnieuw hoeft te wachten.
    if (preview && sampleHome && sampleUntouched && !fresh) {
      const cached = readSampleAnalysis(company.id, sampleHome.id);
      if (cached) {
        setRoomInventory(cached as typeof roomInventory);
        setRoomCount(String(Math.max(1, cached.length)));
        setUsedSampleCache(true);
        setStep(1);
        return;
      }
    }
    setAnalyzing(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("companyId", company.id);
      if (preview) fd.append("preview", "1");
      photos.forEach((p, i) => {
        // Blob-URL als die er is (echte aanvraag), anders het bestand (demo/preview).
        if (p.blobUrl) fd.append("photoUrls", p.blobUrl);
        else fd.append("photos", p.file, `foto-${i + 1}.jpg`);
        fd.append("photoRooms", p.room);
      });
      const res = await fetch("/api/widget/analyze", { method: "POST", body: fd });
      const data = await readJson(res, "De analyse duurde te lang of mislukte. Probeer het nog een keer.");
      // Scans van de verhuizer op: opnieuw laden toont het contactformulier.
      if (data.limitReached) return window.location.reload();
      if (!res.ok) throw new Error(data.error ?? "De analyse is mislukt.");
      setRoomInventory(data.rooms as typeof roomInventory);
      // Aantal kamers alvast invullen met de gefotografeerde kamers.
      setRoomCount(String(Math.max(1, (data.rooms as unknown[] | undefined)?.length ?? 1)));
      if (preview && sampleHome && sampleUntouched)
        writeSampleAnalysis(company.id, sampleHome.id, data.rooms);
      setUsedSampleCache(false);
      setStep(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Er ging iets mis.");
    } finally {
      setAnalyzing(false);
    }
  }

  const adjustItem = (roomName: string, index: number, delta: number) => {
    setRoomInventory((rooms) =>
      (rooms ?? []).map((r) =>
        r.name !== roomName
          ? r
          : {
              ...r,
              items: r.items
                .map((it, i) => (i === index ? { ...it, quantity: it.quantity + delta } : it))
                .filter((it) => it.quantity > 0),
            },
      ),
    );
  };

  const addItem = (roomName: string, itemName: string) => {
    const clean = itemName.trim();
    if (!clean) return;
    setRoomInventory((rooms) =>
      (rooms ?? []).map((r) =>
        r.name !== roomName
          ? r
          : {
              ...r,
              items: [...r.items, { name: clean, quantity: 1, volumeM3: 0.3, category: "overig" }],
            },
      ),
    );
  };

  const addRoom = (roomName: string) => {
    const clean = roomName.trim();
    if (!clean) return;
    setRoomInventory((rooms) => {
      const list = rooms ?? [];
      if (list.some((r) => r.name.toLowerCase() === clean.toLowerCase())) return list;
      return [...list, { name: clean, photoCount: 0, items: [] }];
    });
  };

  async function submit() {
    setSubmitting(true);
    setError(null);
    try {
      const photoRooms = (roomInventory ?? []).flatMap((r) =>
        Array.from({ length: Math.max(1, r.photoCount) }, () => r.name),
      );
      const photoUrls = photos.map((p) => p.blobUrl).filter((u): u is string => !!u);
      const details = {
        address: fromAddress,
        point: from.resolved ? { lat: from.resolved.lat, lon: from.resolved.lon } : null,
        propertyType,
        floor: Number(fromFloor) || 0,
        roomCount: Number(roomCount) || 0,
        hasElevator,
        streetAccessible,
        moveDate,
      };

      const payload = isClearance
        ? {
            companyId: company.id,
            source,
            customer: { name, email, phone },
            ...(demo ? { prospect } : {}),
            details,
            works: {
              floorRemoval: floorRemoval
                ? { type: floorType, m2: Number(floorRemovalM2) || 0 }
                : null,
              wallpaperM2: wallpaper ? Number(wallpaperM2) || 0 : 0,
              holes: holesOn ? Number(holes) || 0 : 0,
              paintingM2: painting ? Number(paintingM2) || 0 : 0,
              curtains,
              packing,
            },
            photoRooms,
            photoUrls,
            inventory: flatInventory,
          }
        : {
            companyId: (markt && verhuizers?.find((v) => v.key === gekozen)?.id) || company.id,
            source: markt ? "markt" : source,
            moveType,
            customer: { name, email, phone },
            ...(demo
              ? { prospect, ...(sampleUntouched ? { sampleHome: sampleHome!.id } : {}) }
              : {}),
            move: {
              fromAddress,
              toAddress,
              fromFloor,
              toFloor: "",
              propertyType,
              roomCount: Number(roomCount) || 0,
              hasElevator,
              streetAccessible,
              moveDate,
              distanceKm: Number(distanceKm) || 0,
              fromPoint: from.resolved ? { lat: from.resolved.lat, lon: from.resolved.lon } : null,
              toPoint: to.resolved ? { lat: to.resolved.lat, lon: to.resolved.lon } : null,
            },
            options: {
              packing,
              assembly,
              boxes,
              storageMonths: Number(storageMonths) || 0,
            },
            photoRooms,
            photoUrls,
            inventory: flatInventory,
          };

      const fd = new FormData();
      fd.append("payload", JSON.stringify(payload));
      if (preview) fd.append("preview", "1");

      const url = isClearance ? "/api/widget/clearance" : "/api/widget/submit";
      const res = await fetch(url, { method: "POST", body: fd });
      const data = await readJson(res, "Het berekenen van je offerte mislukte. Probeer het nog een keer.");
      if (data.limitReached) return window.location.reload();
      if (!res.ok) throw new Error(data.error ?? "Er ging iets mis.");

      setResult(data as Result);
      setStep(RESULT_STEP);
      if (demo && !preview) track("Demo afgerond", { via: prospect ? "CRM-link" : "website" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Er ging iets mis.");
    } finally {
      setSubmitting(false);
    }
  }

  const inputCls =
    "w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-slate-900 focus:ring-4 focus:ring-slate-900/5";

  const stepperControl = (value: string, onChange: (v: string) => void, min = 0) => {
    const n = Number(value) || 0;
    return (
      <div className="mt-2 flex items-center justify-center gap-6">
        <button
          type="button"
          onClick={() => onChange(String(Math.max(min, n - 1)))}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-300 text-slate-700 hover:bg-slate-50"
        >
          <Minus className="h-4 w-4" />
        </button>
        <span className="w-8 text-center text-xl font-bold">{n}</span>
        <button
          type="button"
          onClick={() => onChange(String(n + 1))}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-300 text-slate-700 hover:bg-slate-50"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    );
  };

  const toggleSwitch = (value: boolean, onChange: (v: boolean) => void, offLabel: string, onLabel: string) => (
    <div className="mt-2 flex items-center justify-center gap-3">
      <span className={`text-sm ${!value ? "font-semibold text-slate-900" : "text-slate-400"}`}>{offLabel}</span>
      <button
        type="button"
        onClick={() => onChange(!value)}
        aria-pressed={value}
        className={`relative h-7 w-12 shrink-0 rounded-full transition ${value ? ACCENT_BG : "bg-slate-200"}`}
      >
        <span
          className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${
            value ? "left-5.5" : "left-0.5"
          }`}
        />
      </button>
      <span className={`text-sm ${value ? "font-semibold text-slate-900" : "text-slate-400"}`}>{onLabel}</span>
    </div>
  );

  const roomPickerOpen = markt || photoMethod !== null;

  // "Plan een adviesgesprek" in de demo. Persoonlijke demolink: via /gesprek, dat de
  // klik vastlegt en de opvolgmail schrapt. Anders Calendly met naam/e-mail ingevuld.
  const meetingHref = (calendly: string) => {
    if (prospect) return `/gesprek/${encodeURIComponent(prospect)}`;
    try {
      const url = new URL(calendly);
      if (name.trim()) url.searchParams.set("name", name.trim());
      if (email.trim()) url.searchParams.set("email", email.trim());
      return url.toString();
    } catch {
      return calendly;
    }
  };

  // Voorbeeldwoningen: in Test je tarieven de enige keuze, in de demo een snelkoppeling
  // voor wie geen woning bij de hand heeft (de klant ziet ze nooit).
  const sampleHomeCards = SAMPLE_HOMES.map((home) => (
    <button
      key={home.id}
      onClick={() => void loadSampleHome(home)}
      disabled={loadingSample !== null}
      className="flex w-full items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left hover:bg-slate-50 disabled:opacity-60"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-(--accent)">
        <home.Icon className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">
          {home.title} · ca. {home.areaM2} m²
        </span>
        <span className="block text-xs text-slate-600">{home.rooms}</span>
        <span className="mt-1 block text-xs font-medium text-slate-900">
          {loadingSample === home.id ? "Foto's laden…" : `Inboedel ca. ${home.volume} m³`}
        </span>
      </span>
    </button>
  ));

  // --- Stap 0: foto's (versie voor de demo — grote koptekst, kaarten zonder achtergrond op het icoon) ---
  const fancyFotosBody = (
    <>
      <div className="text-center">
        {!roomPickerOpen && preview ? (
          <>
            <h2 className="text-3xl font-bold tracking-tight">
              Test je{" "}
              <span className="text-(--accent)">
                tarieven
              </span>
            </h2>
            <p className="mx-auto mt-1 max-w-xs text-sm text-slate-600">
              Kies een voorbeeldwoning. De AI scant de foto&apos;s en je ziet welke prijs je klant
              krijgt met jouw tarieven.
            </p>
          </>
        ) : !roomPickerOpen ? (
          <>
            <h2 className="text-3xl font-bold tracking-tight">
              <span className="text-(--accent)">
                Scan
              </span>{" "}
              {onspot ? "de woning" : `je ${isClearance ? "woning" : "ruimtes"}`}
            </h2>
            <p className="mx-auto mt-1 max-w-xs text-sm text-slate-600">
              {onspot
                ? "Loop met de klant door het huis en maak per kamer foto's. Het volume loopt direct op."
                : "Maak foto's terwijl je door je huis loopt, of kies bestaande foto's uit je gallerij."}
            </p>
          </>
        ) : sampleHome ? (
          <>
            <button
              onClick={() => {
                photos.forEach((p) => URL.revokeObjectURL(p.url));
                setPhotos([]);
                setCustomRooms([]);
                setSampleHome(null);
                setUsedSampleCache(false);
                setPhotoMethod(null);
              }}
              className="text-xs text-slate-500 hover:text-slate-700"
            >
              ‹ Andere woning
            </button>
            <h2 className="mt-2 text-3xl font-bold tracking-tight">
              <span className="text-(--accent)">
                {sampleHome.title}
              </span>{" "}
              staat klaar
            </h2>
            <p className="mx-auto mt-1 max-w-xs text-sm text-slate-600">
              {demo
                ? "De foto's staan per kamer klaar, zoals je klant ze zelf zou maken. Tik op Start AI-analyse."
                : "De foto's zijn per kamer ingevuld. Tik op Start AI-analyse en check of de prijs klopt met wat jij zou rekenen."}
            </p>
            {preview && readSampleAnalysis(company.id, sampleHome.id) && (
              <p className="mx-auto mt-2 max-w-xs text-xs text-slate-500">
                De AI heeft deze woning al eens voor je geanalyseerd, dus je hoeft niet te
                wachten.
              </p>
            )}
          </>
        ) : (
          <>
            {!markt && (
              <button
                onClick={() => setPhotoMethod(null)}
                className="text-xs text-slate-500 hover:text-slate-700"
              >
                ‹ Andere methode
              </button>
            )}
            <h2 className="mt-2 text-3xl font-bold tracking-tight">
              Welke{" "}
              <span className="text-(--accent)">
                ruimte
              </span>{" "}
              {onspot ? "eerst" : "begin je"}?
            </h2>
            <p className="mx-auto mt-1 max-w-xs text-sm text-slate-600">
              {onspot
                ? "Kamer voor kamer. Je kunt altijd terug om er een toe te voegen."
                : markt
                  ? "Tik op een ruimte en maak een paar foto's. Daarna de volgende."
                  : "Maak foto's kamer voor kamer, je kan altijd terug om meer toe te voegen."}
            </p>
          </>
        )}
      </div>

      {showToggle && !roomPickerOpen && (
        <div className="mt-6 flex justify-center">
          <div className="inline-flex rounded-full border border-slate-200 p-1 text-xs">
            {(["verhuizing", "ontruiming"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setMoveType(t)}
                className={`rounded-full px-3 py-1 capitalize ${
                  moveType === t ? `${ACCENT_BG} text-white` : "text-slate-500"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      )}

      {preview && !roomPickerOpen && <div className="mt-6 space-y-3">{sampleHomeCards}</div>}

      {/* Test je tarieven: alleen voorbeeldwoningen, geen eigen foto's (daarvoor is Scannen). */}
      <div className={preview && !roomPickerOpen ? "hidden" : "mt-6"}>
        {!roomPickerOpen ? (
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => setPhotoMethod("camera")}
              className="flex flex-col items-center gap-2 rounded-xl border-2 border-slate-900 p-5 text-center text-slate-700 transition"
            >
              <Camera className="h-10 w-10" />
              <span className="text-sm font-semibold">Camera</span>
            </button>
            <button
              onClick={() => setPhotoMethod("gallery")}
              className="flex flex-col items-center gap-2 rounded-xl border-2 border-slate-200 p-5 text-center text-slate-700 transition hover:border-slate-300"
            >
              <ImageIcon className="h-10 w-10" />
              <span className="text-sm font-semibold">Gallerij</span>
            </button>
            {demo && (
              <div className="col-span-2 mt-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-(--accent)">
                  Alleen in de demo
                </p>
                <p className="mt-1 text-sm text-slate-700">
                  Geen woning bij de hand? Kies een voorbeeldwoning. De foto&apos;s staan dan voor
                  je klaar, zoals je klant ze zelf zou maken.
                </p>
                <div className="mt-3 space-y-2">{sampleHomeCards}</div>
              </div>
            )}
          </div>
        ) : cameraRoom ? (
          <InAppCamera
            room={cameraRoom}
            count={photos.filter((p) => p.room === cameraRoom).length}
            onCapture={(blob) => void onFiles(cameraRoom, [blob])}
            onClose={() => setCameraRoom(null)}
            onUnavailable={() => {
              // Geen toestemming of geen camera. De camera-app openen mag alleen
              // direct na een tik, dus de klant tikt nog een keer op de ruimte.
              setCameraFailed(true);
              setCameraRoom(null);
              setError(
                "De camera in je browser lukt niet. Tik nog een keer op de ruimte om de camera van je telefoon te gebruiken.",
              );
            }}
          />
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              {[
                ...ROOM_PRESETS,
                ...customRooms.map((label) => ({ label, Icon: DoorOpen })),
              ].map(({ label, Icon }) => {
                const count = photos.filter((p) => p.room === label).length;
                return (
                  <button
                    key={label}
                    onClick={() => (markt ? setKeuzeKamer(label) : openRoomPicker(label))}
                    className={`relative flex flex-col items-center gap-1.5 rounded-xl border p-3 text-center hover:bg-slate-50 ${
                      markt && keuzeKamer === label ? "border-(--accent) ring-2 ring-(--accent)/20" : "border-slate-200"
                    }`}
                  >
                    {count > 0 && (
                      <span
                        className={`absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-semibold text-white ${ACCENT_BG}`}
                      >
                        {count}
                      </span>
                    )}
                    <Icon className="h-6 w-6 text-slate-500" />
                    <span className="text-xs font-medium">{label}</span>
                  </button>
                );
              })}
            </div>

            {markt && keuzeKamer && (
              <div className="rounded-2xl border border-slate-200 p-4 animate-in fade-in slide-in-from-top-1 duration-200">
                <p className="text-center text-sm font-semibold">{keuzeKamer}</p>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => openKamer(keuzeKamer, "camera")}
                    className="flex flex-col items-center gap-2 rounded-xl border border-(--accent) bg-(--accent)/10 p-4 text-(--accent)"
                  >
                    <Camera className="h-7 w-7" />
                    <span className="text-sm font-semibold">Foto maken</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openKamer(keuzeKamer, "gallery")}
                    className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 p-4 hover:bg-slate-50"
                  >
                    <ImageIcon className="h-7 w-7 text-slate-700" />
                    <span className="text-sm font-semibold">Uploaden</span>
                  </button>
                </div>
              </div>
            )}

            {showCustomRoom ? (
              <div className="flex gap-2">
                <input
                  className={inputCls}
                  value={customRoomName}
                  onChange={(e) => setCustomRoomName(e.target.value)}
                  placeholder="Naam van de ruimte…"
                />
                <button
                  onClick={() => {
                    const clean = customRoomName.trim();
                    if (clean && !customRooms.includes(clean)) setCustomRooms((r) => [...r, clean]);
                    setCustomRoomName("");
                    setShowCustomRoom(false);
                  }}
                  className="rounded-full border border-slate-300 px-4 text-sm"
                >
                  Toevoegen
                </button>
              </div>
            ) : (
              <button
                onClick={() => setShowCustomRoom(true)}
                className="text-sm font-medium text-slate-600 hover:text-slate-900"
              >
                + Aangepaste ruimte toevoegen
              </button>
            )}

            {photos.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {photos.map((p) => (
                  <div key={p.id} className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.url} alt="" className="h-16 w-16 rounded object-cover" />
                    <button
                      onClick={() => removePhoto(p.id)}
                      className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-xs text-white"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
            <p className="text-xs text-slate-500">{photos.length} / 14 foto&apos;s</p>
          </div>
        )}
      </div>
    </>
  );

  // --- Stap 0: foto's (versie voor het echte, brandbare widget — compacter, geen grote kop) ---
  const plainFotosBody = (
    <div className="space-y-4">
      {showToggle && (
        <div>
          <label className="text-sm font-medium">Wat wil je aanvragen?</label>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {(["verhuizing", "ontruiming"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setMoveType(t)}
                className={`rounded-full border px-4 py-2 text-sm capitalize ${
                  moveType === t && chrome ? `${ACCENT_BG} border-transparent text-white` : ""
                }`}
                style={{
                  borderColor: moveType === t ? (chrome ? undefined : accent) : "#cbd5e1",
                  background: moveType === t ? (chrome ? undefined : accent) : "white",
                  color: moveType === t ? (chrome ? undefined : "white") : "#0f172a",
                }}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      )}

      {photoMethod === null ? (
        <>
          <p className="text-sm text-slate-600">
            Maak foto&apos;s van alle ruimtes in huis, of kies bestaande foto&apos;s uit je
            gallerij. Zorg dat de meubels goed zichtbaar zijn — onze AI herkent hier direct je
            inboedel mee.
          </p>

          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => setPhotoMethod("camera")}
              className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 p-5 text-center hover:bg-slate-50"
            >
              <span
                className={`flex h-11 w-11 items-center justify-center rounded-full text-white ${fillClass}`}
                style={fillStyle}
              >
                <Camera className="h-5 w-5" />
              </span>
              <span className="text-sm font-semibold">Camera</span>
              <span className="text-xs text-slate-600">Maak foto&apos;s terwijl je door je huis loopt</span>
            </button>
            <button
              onClick={() => setPhotoMethod("gallery")}
              className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 p-5 text-center hover:bg-slate-50"
            >
              <span
                className={`flex h-11 w-11 items-center justify-center rounded-full text-white ${fillClass}`}
                style={fillStyle}
              >
                <ImageIcon className="h-5 w-5" />
              </span>
              <span className="text-sm font-semibold">Gallerij</span>
              <span className="text-xs text-slate-600">Upload foto&apos;s die je al hebt</span>
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium">Welke ruimte nu?</p>
            <button
              onClick={() => setPhotoMethod(null)}
              className="text-xs text-slate-500 hover:text-slate-700"
            >
              ‹ Andere methode
            </button>
          </div>
          <p className="text-xs text-slate-600">
            Leg elke ruimte apart vast. Je kunt later nog ruimtes of foto&apos;s toevoegen.
          </p>

          <div className="grid grid-cols-3 gap-2">
            {[
              ...ROOM_PRESETS,
              ...customRooms.map((label) => ({ label, Icon: DoorOpen })),
            ].map(({ label, Icon }) => {
              const count = photos.filter((p) => p.room === label).length;
              return (
                <button
                  key={label}
                  onClick={() => openRoomPicker(label)}
                  className="relative flex flex-col items-center gap-1.5 rounded-xl border border-slate-200 p-3 text-center hover:bg-slate-50"
                >
                  {count > 0 && (
                    <span
                      className={`absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-semibold text-white ${fillClass}`}
                      style={fillStyle}
                    >
                      {count}
                    </span>
                  )}
                  <Icon className="h-5 w-5 text-slate-500" />
                  <span className="text-xs font-medium">{label}</span>
                </button>
              );
            })}
          </div>

          {showCustomRoom ? (
            <div className="flex gap-2">
              <input
                className={inputCls}
                value={customRoomName}
                onChange={(e) => setCustomRoomName(e.target.value)}
                placeholder="Naam van de ruimte…"
              />
              <button
                onClick={() => {
                  const clean = customRoomName.trim();
                  if (clean && !customRooms.includes(clean)) setCustomRooms((r) => [...r, clean]);
                  setCustomRoomName("");
                  setShowCustomRoom(false);
                }}
                className="rounded-full border border-slate-300 px-4 text-sm"
              >
                Toevoegen
              </button>
            </div>
          ) : (
            <button
              onClick={() => setShowCustomRoom(true)}
              className="text-sm font-medium text-slate-600 hover:text-slate-900"
            >
              + Aangepaste ruimte toevoegen
            </button>
          )}

          {photos.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {photos.map((p) => (
                <div key={p.id} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.url} alt="" className="h-16 w-16 rounded object-cover" />
                  <button
                    onClick={() => removePhoto(p.id)}
                    className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-xs text-white"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
          <p className="text-xs text-slate-500">{photos.length} / 14 foto&apos;s</p>
        </>
      )}
    </div>
  );

  // --- Stap 1: contact ---
  const gekozenVerhuizer = verhuizers?.find((v) => v.key === gekozen) ?? null;
  const verhuizerLogo = (v: { name: string; logoUrl: string | null }, groot = false) =>
    v.logoUrl ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={v.logoUrl} alt="" className={`${groot ? "h-20 w-20" : "h-12 w-12"} shrink-0 rounded-xl object-contain`} />
    ) : (
      <span
        className={`${groot ? "h-20 w-20 text-3xl" : "h-12 w-12 text-lg"} flex shrink-0 items-center justify-center rounded-xl bg-slate-100 font-bold text-slate-600`}
      >
        {v.name.charAt(0)}
      </span>
    );

  // Google-cijfer: "4,8 ★ (127)".
  const sterren = (g: { rating: number; count: number }, groot = false) => (
    <span className={`inline-flex items-center gap-1 ${groot ? "text-sm" : "text-xs"} text-slate-600`}>
      <Star className={`${groot ? "h-4 w-4" : "h-3.5 w-3.5"} fill-amber-400 text-amber-400`} />
      <span className="font-semibold text-slate-900">{g.rating.toFixed(1).replace(".", ",")}</span>
      <span>({g.count}{groot ? " Google-reviews" : ""})</span>
    </span>
  );

  // Marketplace: korte bevestiging na het boeken, in plaats van het hele offerteoverzicht.
  const marktBevestiging = gekozenVerhuizer && (
    <div className="py-6 text-center">
      <span className={`mx-auto flex size-16 items-center justify-center rounded-full text-white ${ACCENT_BG}`}>
        <CircleCheck className="size-8" />
      </span>
      <h2 className="mt-5 text-3xl font-bold tracking-tight">
        Je verhuizing is <span className="text-(--accent)">geboekt!</span>
      </h2>
      <p className="mt-3 font-semibold">{gekozenVerhuizer.name}</p>
      <p className="text-sm text-slate-600">
        {moveDate ? new Date(moveDate).toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long" }) : "Datum in overleg"}
      </p>
      <p className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-sm">
        Totaal <strong>{fmt(gekozenVerhuizer.totalCents)}</strong>, te betalen op de verhuisdag
      </p>
      <p className="mx-auto mt-4 max-w-xs text-sm text-slate-600">
        De bevestiging staat in je mail. {gekozenVerhuizer.name} neemt contact met je op.
      </p>
      {result?.acceptUrl && (
        <a
          href={result.acceptUrl}
          target="_blank"
          rel="noopener"
          className={`mt-6 inline-block rounded-full px-6 py-3 font-semibold text-white ${ACCENT_BG}`}
        >
          Bekijk je boeking
        </a>
      )}
    </div>
  );

  const contactBody = (
    <div className="space-y-4">
      {marktKeuze && fase === "lijst" && (
        <div>
          <h2 className="text-center text-3xl font-bold tracking-tight">
            Kies je <span className="text-(--accent)">verhuizer</span>
          </h2>
          {!verhuizers ? (
            <p className="mt-4 flex items-center justify-center gap-2 text-sm text-slate-600">
              <Loader2 className="h-4 w-4 animate-spin" /> Prijzen berekenen…
            </p>
          ) : verhuizers.length === 0 ? (
            <p className="mt-4 text-center text-sm text-slate-600">Er zijn nog geen verhuizers beschikbaar. Probeer het later nog eens.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {verhuizers.map((v) => (
                <button
                  key={v.key}
                  type="button"
                  onClick={() => {
                    setGekozen(v.key);
                    setFase("detail");
                  }}
                  className="flex w-full items-center gap-4 rounded-2xl border-2 border-slate-200 p-4 text-left transition hover:border-(--accent)"
                >
                  {verhuizerLogo(v)}
                  <span className="flex-1">
                    <span className="block font-semibold">{v.name}</span>
                    {v.google && sterren(v.google)}
                  </span>
                  <span className="text-lg font-bold">{fmt(v.totalCents)}</span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {marktKeuze && fase === "detail" && gekozenVerhuizer && (
        <div>
          <div className="flex flex-col items-center text-center">
            {verhuizerLogo(gekozenVerhuizer, true)}
            <h2 className="mt-3 text-2xl font-bold tracking-tight">{gekozenVerhuizer.name}</h2>
            {gekozenVerhuizer.google && <div className="mt-1">{sterren(gekozenVerhuizer.google, true)}</div>}
            <p className="mt-2 text-4xl font-bold text-(--accent)">{fmt(gekozenVerhuizer.totalCents)}</p>
            <p className="text-sm text-slate-500">Vaste prijs, inclusief btw</p>
          </div>
          <dl className="mt-6 divide-y divide-slate-100 rounded-2xl border border-slate-200 text-sm">
            {[
              ["Inboedel", `${totalVolume(flatInventory).toFixed(1).replace(".", ",")} m³`],
              ["Van", fromAddress],
              ["Naar", toAddress],
              ["Verhuisdatum", moveDate ? new Date(moveDate).toLocaleDateString("nl-NL", { day: "numeric", month: "long", year: "numeric" }) : "In overleg"],
              ["Extra", [packing && "Inpakken", assembly && "Montage", boxes && "Dozen", Number(storageMonths) > 0 && "Opslag"].filter(Boolean).join(", ") || "Geen"],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 px-4 py-3">
                <dt className="text-slate-500">{k}</dt>
                <dd className="text-right font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          {gekozenVerhuizer.google && gekozenVerhuizer.google.reviews.length > 0 && (
            <div className="mt-4 space-y-2">
              {gekozenVerhuizer.google.reviews.map((r, i) => (
                <div key={i} className="rounded-2xl border border-slate-200 p-3 text-sm">
                  <p className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{r.author}</span>
                    <span className="flex">{Array.from({ length: 5 }, (_, n) => <Star key={n} className={`h-3.5 w-3.5 ${n < r.rating ? "fill-amber-400 text-amber-400" : "text-slate-300"}`} />)}</span>
                  </p>
                  <p className="mt-1 text-slate-600">{r.text}</p>
                  {r.when && <p className="mt-1 text-xs text-slate-400">{r.when}</p>}
                </div>
              ))}
              <p className="text-center text-xs text-slate-400">Reviews via Google</p>
            </div>
          )}
          <p className="mt-4 text-center text-sm text-slate-600">
            Je betaalt niets vooraf. Je betaalt op de verhuisdag, als alles klaar is.
          </p>
          <button type="button" onClick={() => setFase("lijst")} className="mt-4 w-full text-center text-sm text-slate-600 underline">
            Andere verhuizer kiezen
          </button>
        </div>
      )}
      {marktKeuze && fase === "contact" && gekozenVerhuizer && (
        <div>
          <h2 className="text-center text-3xl font-bold tracking-tight">
            Bijna <span className="text-(--accent)">geboekt</span>
          </h2>
          <p className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-center text-sm">
            <span className="font-semibold">{gekozenVerhuizer.name}</span> · {fmt(gekozenVerhuizer.totalCents)}
          </p>
          <div className="mt-5 space-y-4">
            <label className="block text-sm font-medium">
              Je naam
              <input autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Bijv. Jan de Vries" className={`${inputCls} mt-1.5`} />
            </label>
            <label className="block text-sm font-medium">
              E-mailadres
              <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="naam@voorbeeld.nl" className={`${inputCls} mt-1.5`} />
            </label>
            <label className="block text-sm font-medium">
              Telefoonnummer
              <input type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="06 12345678" className={`${inputCls} mt-1.5`} />
            </label>
          </div>
          <p className="mt-4 text-sm text-slate-600">
            Je betaalt nu niets. Je betaalt {gekozenVerhuizer.name} op de verhuisdag, als alles klaar is. Je boeking en factuur komen in je mail.
          </p>
        </div>
      )}
      {!markt && (
        <>
      {chrome && (
        <div className="text-center">
          <h2 className="text-3xl font-bold tracking-tight">
            {onspot ? "Gegevens van de " : "Jouw "}
            <span className="text-(--accent)">
              {onspot ? "klant" : "gegevens"}
            </span>
          </h2>
          <p className="mx-auto mt-1 max-w-xs text-sm text-slate-600">
            {onspot
              ? "De offerte komt bij je leads en wordt naar de klant gemaild."
              : demo
                ? "Vul je eigen e-mailadres in. Je krijgt meteen twee mails: de offerte zoals je klant hem krijgt, en de aanvraag zoals jij hem binnenkrijgt."
                : "Vul je naam en e-mail in — je prijsindicatie verschijnt op het scherm en komt ook in je mailbox."}
          </p>
        </div>
      )}
      <label className="block">
        <span className="text-sm font-medium">Naam *</span>
        <input
          className={inputCls}
          autoComplete="name"
          placeholder="Bijv. Jan de Vries"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label className="block">
        <span className="text-sm font-medium">E-mailadres *</span>
        <input
          className={inputCls}
          type="email"
          autoComplete="email"
          placeholder={demo ? "jij@jouwbedrijf.nl" : "naam@voorbeeld.nl"}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      <label className="block">
        <span className="text-sm font-medium">Telefoonnummer *</span>
        <input
          className={inputCls}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="06 12345678"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        {phone.trim() && !isValidPhone(phone) && (
          <span className="mt-1.5 block text-xs text-red-600">
            Controleer je nummer, bijv. 06 12345678 of +32 470 12 34 56.
          </span>
        )}
      </label>
        </>
      )}
    </div>
  );

  // --- Stap 1: inventaris-review ---
  const inventarisBody = (
    <div className="space-y-5">
      <div className="text-center">
        <h2 className="text-3xl font-bold tracking-tight">
          Check {onspot ? "de" : "je"}{" "}
          <span className="text-(--accent)">
            inboedel
          </span>
        </h2>
        <p className="mx-auto mt-1 max-w-xs text-sm text-slate-600">
          {onspot
            ? "Loop de lijst na met de klant. Pas aantallen aan of voeg toe wat de AI miste. Losse spullen tellen als verhuisdozen."
            : "Onze AI herkende dit. Pas aantallen aan of voeg ontbrekende spullen toe. Losse spullen zoals boeken, servies en kleding hoef je niet apart te noemen: die tellen we als verhuisdozen."}
        </p>
      </div>

      {/* Test je tarieven: eerdere analyse van deze voorbeeldwoning hergebruikt. */}
      {preview && usedSampleCache && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
          <p>
            Deze woning heeft de AI eerder al voor je geanalyseerd. Je test met dezelfde inboedel:
            verandert de prijs, dan komt dat door je tarieven.
          </p>
          <button
            type="button"
            onClick={() => void analyzeAndContinue(true)}
            disabled={analyzing}
            className="mt-2 font-semibold text-slate-900 underline disabled:opacity-60"
          >
            {analyzing ? "De AI analyseert opnieuw…" : "Opnieuw laten analyseren"}
          </button>
        </div>
      )}

      {/* Alleen voor de verhuizer zelf (Preview en scannen op locatie), niet voor klanten. */}
      {(preview || onspot) && (
        <div className="sticky top-0 z-10 rounded-xl border border-slate-200 bg-white/95 px-4 py-2 text-center text-sm shadow-sm backdrop-blur">
          Totaal volume: <strong>{m3(totalVolume(flatInventory), 1)} m³</strong>
          <span className="block text-xs text-slate-500">Alleen zichtbaar voor jou</span>
        </div>
      )}

      {(roomInventory ?? []).map((room) => {
        // Testmodus: altijd de voorbeeldfoto met groene labels, welke foto's er ook zijn gemaakt.
        const roomPhotos: { url: string }[] = testAnalyse
          ? [{ url: "/hand-groen.jpg" }]
          : photos.filter((p) => p.room === room.name);
        return (
        <div key={room.name} className="overflow-hidden rounded-xl border border-slate-200">
          <div className="flex items-center gap-3 p-3">
            {roomPhotos[0] && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={roomPhotos[0].url} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" />
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{room.name}</p>
              <p className="text-xs text-slate-500">
                {roomPhotos.length > 0 &&
                  `${roomPhotos.length} foto${roomPhotos.length > 1 ? "'s" : ""} · `}
                {room.items.reduce((n, it) => n + it.quantity, 0)} items
              </p>
            </div>
          </div>

          {roomPhotos[0] && (
            <div className="relative bg-slate-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={roomPhotos[0].url} alt={`Foto ${room.name}`} className="w-full object-cover" />
              {room.items
                .filter(
                  (it) =>
                    typeof it.x === "number" && typeof it.y === "number" && !BOX_LINE_RE.test(it.name),
                )
                .map((it, i) => (
                  <span
                    key={i}
                    className={`absolute -translate-x-1/2 -translate-y-full rounded-full px-2 py-0.5 text-[10px] font-semibold text-white shadow ${ACCENT_BG}`}
                    style={{ left: `${(it.x ?? 0.5) * 100}%`, top: `${(it.y ?? 0.5) * 100}%` }}
                  >
                    {it.name}
                  </span>
                ))}
            </div>
          )}

          <div className="space-y-2 p-4">
            {room.items.map((it, i) => {
              const content = CONTENT_LINE_RE.test(it.name);
              return (
              <div
                key={i}
                className={`flex items-center justify-between gap-2 ${content ? "-mt-1 pl-4" : ""}`}
              >
                <span className={content ? "text-xs text-slate-500" : "text-sm"}>
                  {content ? `↳ ${it.name}` : it.name}
                  {it.needsInfo && (
                    <span className="ml-1 text-xs text-amber-600">· check</span>
                  )}
                  {!content && BOX_LINE_RE.test(it.name) && (
                    <span className="block text-xs text-slate-500">
                      Schatting voor wat niet in een kast zit. Telt mee voor het volume;
                      verwacht je meer of minder, pas het aan.
                    </span>
                  )}
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => adjustItem(room.name, i, -1)}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300 text-slate-700 hover:bg-slate-50"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-5 text-center text-sm font-semibold">{it.quantity}</span>
                  <button
                    type="button"
                    onClick={() => adjustItem(room.name, i, 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300 text-slate-700 hover:bg-slate-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              );
            })}

            {newItemFor === room.name ? (
              <div className="flex gap-2 pt-1">
                <input
                  className={inputCls}
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  placeholder="Naam van het item…"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => {
                    addItem(room.name, newItemName);
                    setNewItemName("");
                    setNewItemFor(null);
                  }}
                  className="rounded-full border border-slate-300 px-4 text-sm"
                >
                  Toevoegen
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setNewItemFor(room.name)}
                className="pt-1 text-sm font-medium text-slate-600 hover:text-slate-900"
              >
                + Ontbrekend item toevoegen
              </button>
            )}
          </div>
        </div>
        );
      })}

      <div className="flex gap-2">
        <input
          className={inputCls}
          value={newRoomName}
          onChange={(e) => setNewRoomName(e.target.value)}
          placeholder="Kamer toevoegen (bijv. zolder)…"
        />
        <button
          type="button"
          onClick={() => {
            addRoom(newRoomName);
            setNewRoomName("");
          }}
          className="rounded-full border border-slate-300 px-4 text-sm"
        >
          Toevoegen
        </button>
      </div>
    </div>
  );

  // --- Stap 2: adressen ---
  const adressenBody = (
    <div className="space-y-5">
      {chrome && (
        <div className="text-center">
          <h2 className="text-3xl font-bold tracking-tight">
            {isClearance ? "Waar is de " : onspot ? "Waar gaat de " : "Waar ga je "}
            <span className="text-(--accent)">
              {isClearance ? "ontruiming" : onspot ? "klant" : "naartoe"}
            </span>
            {!isClearance && onspot && " naartoe"}?
          </h2>
        </div>
      )}
      <div>
        {!chrome && (
          <p className="text-sm font-semibold">
            {isClearance ? "Wat is het ontruimadres?" : "Waar ga je naartoe verhuizen?"}
          </p>
        )}
        <div className={`space-y-3 ${chrome ? "" : "mt-2"}`}>
          <AddressInput
            label={isClearance ? "Ontruimadres" : "Ophaaladres"}
            value={from}
            onChange={setFrom}
            inputCls={inputCls}
          />
          {!isClearance && (
            <AddressInput label="Bezorgadres" value={to} onChange={setTo} inputCls={inputCls} />
          )}
          {!isClearance && from.resolved && to.resolved && (
            <label className="block">
              <span className="text-xs font-medium text-slate-500">Afstand (km)</span>
              <div className="relative mt-1">
                <MapPin className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  className={`${inputCls} pl-11`}
                  value={distanceKm}
                  onChange={(e) => setDistanceKm(e.target.value.replace(/[^\d]/g, ""))}
                  inputMode="numeric"
                  placeholder={distanceStatus === "loading" ? "Afstand berekenen…" : "Vul de afstand in"}
                />
              </div>
              <span className="mt-1.5 block text-xs text-slate-500">
                {distanceStatus === "auto"
                  ? "Berekend via de route. Klopt het niet? Pas het aan."
                  : distanceStatus === "manual"
                    ? "We konden de afstand niet berekenen. Vul het aantal km in."
                    : null}
              </span>
            </label>
          )}
        </div>
      </div>

      <div>
        <p className="text-sm font-semibold">Wat voor soort woning heb je?</p>
        <div className="mt-2 grid grid-cols-2 gap-3">
          {(
            [
              { key: "appartement", label: "Appartement", Icon: Building },
              { key: "huis", label: "Huis", Icon: Home },
            ] as const
          ).map(({ key, label, Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setPropertyType(key)}
              className={`flex flex-col items-center gap-2 rounded-xl border-2 p-5 text-center text-slate-700 transition ${
                propertyType === key ? "border-slate-900" : "border-slate-200"
              }`}
            >
              <Icon className="h-8 w-8" />
              <span className="text-sm font-semibold">{label}</span>
            </button>
          ))}
        </div>
      </div>

      <label className="block">
        <span className="text-sm font-semibold">
          Wat is je voorkeursdatum?
        </span>
        <span className="mt-0.5 block text-xs text-slate-600">
          We stemmen de definitieve datum met je af.
        </span>
        <input
          className={`${inputCls} mt-2`}
          type="date"
          min={todayIso}
          value={moveDate}
          // Getypte datums in het verleden negeren (`min` houdt alleen de kalender tegen).
          onChange={(e) => setMoveDate(e.target.value && e.target.value < todayIso ? "" : e.target.value)}
        />
      </label>

      <div>
        <p className="text-sm font-semibold">Etage</p>
        {stepperControl(fromFloor, setFromFloor)}
      </div>

      <div>
        <p className="text-sm font-semibold">Hoeveel kamers heb je?</p>
        <p className="mt-1 text-xs text-slate-600">
          Een kamer is elke ruimte in je huis: keuken, woonkamer, slaapkamer, zolder… We hebben het
          aantal kamers van je foto&apos;s alvast ingevuld. Heeft je woning er meer? Pas het aan.
        </p>
        {stepperControl(roomCount, setRoomCount, 1)}
      </div>

      <div>
        <p className="text-sm font-semibold">Is er een lift?</p>
        {toggleSwitch(hasElevator, setHasElevator, "Nee", "Ja")}
      </div>

      <div>
        <p className="text-sm font-semibold">Is je woning bereikbaar vanaf de straat?</p>
        <p className="mt-1 text-xs text-slate-600">
          Staat je huis direct aan de straat of juist inpandig? Kan een verhuiswagen er parkeren,
          of is het een voetgangersgebied?
        </p>
        {toggleSwitch(streetAccessible, setStreetAccessible, "Nee", "Ja")}
      </div>
    </div>
  );

  // --- Stap 3: opties ---
  const optiesBody = (
    <div className="space-y-3">
      {chrome && (
        <div className="mb-2 text-center">
          <h2 className="text-3xl font-bold tracking-tight">
            {onspot ? "Wat" : "Nog wat"}{" "}
            <span className="text-(--accent)">
              extra&apos;s
            </span>
            ?
          </h2>
          {onspot && (
            <p className="mx-auto mt-1 max-w-xs text-sm text-slate-600">
              Lift, inpakken, (de)montage: wat heeft de klant nodig?
            </p>
          )}
        </div>
      )}

      {isClearance ? (
        <>
          {/* Vloer verwijderen — met vloertype */}
          <div className="rounded-lg border border-slate-200 p-3">
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={floorRemoval}
                onChange={(e) => setFloorRemoval(e.target.checked)}
              />
              <span className="text-sm font-medium">Vloer verwijderen</span>
            </label>
            {floorRemoval && (
              <div className="mt-3 space-y-2">
                <label className="block">
                  <span className="text-xs font-medium text-slate-500">Type vloer</span>
                  <select
                    className={`${inputCls} mt-1`}
                    value={floorType}
                    onChange={(e) => setFloorType(e.target.value)}
                  >
                    {FLOOR_TYPES.map((f) => (
                      <option key={f.key} value={f.key}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-slate-500">Oppervlak</span>
                  <div className="flex items-center gap-2">
                    <input
                      className="w-20 rounded-lg border border-slate-300 px-3 py-2 text-right text-sm outline-none focus:border-slate-900"
                      inputMode="numeric"
                      value={floorRemovalM2}
                      onChange={(e) => setFloorRemovalM2(e.target.value.replace(/[^0-9]/g, ""))}
                      placeholder="0"
                    />
                    <span className="w-8 text-xs text-slate-600">m²</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Overige werkzaamheden */}
          {(
            [
              { label: "Behang verwijderen", unit: "m²", on: wallpaper, setOn: setWallpaper, value: wallpaperM2, set: setWallpaperM2 },
              { label: "Gaatjes stoppen", unit: "stuks", on: holesOn, setOn: setHolesOn, value: holes, set: setHoles },
              { label: "Schilderwerk", unit: "m²", on: painting, setOn: setPainting, value: paintingM2, set: setPaintingM2 },
            ] as const
          ).map(({ label, unit, on, setOn, value, set }) => (
            <div key={label} className="rounded-lg border border-slate-200 p-3">
              <label className="flex items-center gap-3">
                <input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} />
                <span className="text-sm font-medium">{label}</span>
              </label>
              {on && (
                <div className="mt-3 flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-slate-500">
                    {unit === "stuks" ? "Aantal" : "Oppervlak"}
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      className="w-20 rounded-lg border border-slate-300 px-3 py-2 text-right text-sm outline-none focus:border-slate-900"
                      inputMode="numeric"
                      value={value}
                      onChange={(e) => set(e.target.value.replace(/[^0-9]/g, ""))}
                      placeholder="0"
                    />
                    <span className="w-8 text-xs text-slate-600">{unit}</span>
                  </div>
                </div>
              )}
            </div>
          ))}

          <label className="flex items-center gap-3 rounded-lg border border-slate-200 p-3">
            <input type="checkbox" checked={curtains} onChange={(e) => setCurtains(e.target.checked)} />
            <span className="text-sm font-medium">Gordijnen verwijderen</span>
          </label>
          <label className="flex items-start gap-3 rounded-lg border border-slate-200 p-3">
            <input type="checkbox" checked={packing} onChange={(e) => setPacking(e.target.checked)} className="mt-1" />
            <span>
              <span className="block text-sm font-medium">Inpakservice</span>
              <span className="block text-xs text-slate-600">
                Wij pakken de losse spullen in met dozen en inpakmateriaal.
              </span>
            </span>
          </label>
        </>
      ) : (
        <>
          <label className="flex items-start gap-3 rounded-lg border border-slate-200 p-3">
            <input type="checkbox" checked={packing} onChange={(e) => setPacking(e.target.checked)} className="mt-1" />
            <span>
              <span className="block text-sm font-medium">Inpakservice</span>
              <span className="block text-xs text-slate-600">
                Wij pakken je spullen in met verhuisdozen en inpakmateriaal.
              </span>
            </span>
          </label>
          {boxTotal > 0 && (
            <label className="flex items-start gap-3 rounded-lg border border-slate-200 p-3">
              <input type="checkbox" checked={boxes} onChange={(e) => setBoxes(e.target.checked)} className="mt-1" />
              <span>
                <span className="block text-sm font-medium">Verhuisdozen laten bezorgen</span>
                <span className="block text-xs text-slate-600">
                  {boxTotal} dozen, geteld uit je inboedel.
                </span>
              </span>
            </label>
          )}
          <label className="flex items-start gap-3 rounded-lg border border-slate-200 p-3">
            <input type="checkbox" checked={assembly} onChange={(e) => setAssembly(e.target.checked)} className="mt-1" />
            <span>
              <span className="block text-sm font-medium">Meubelmontage en -demontage</span>
              <span className="block text-xs text-slate-600">
                Bedden, kasten en tafels worden uit elkaar gehaald en weer opgebouwd.
              </span>
            </span>
          </label>
          <div className="rounded-lg border border-slate-200 p-3">
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={Number(storageMonths) > 0}
                onChange={(e) => setStorageMonths(e.target.checked ? "1" : "0")}
                className="mt-1"
              />
              <span>
                <span className="block text-sm font-medium">Tijdelijke opslag</span>
                <span className="block text-xs text-slate-600">
                  Wij slaan je spullen tijdelijk voor je op.
                </span>
              </span>
            </label>
            {Number(storageMonths) > 0 && (
              <div className="mt-3 border-t border-slate-100 pt-3 text-center">
                <span className="text-xs font-medium text-slate-500">Hoeveel maanden?</span>
                {stepperControl(storageMonths, setStorageMonths, 1)}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );

  // --- Stap 4: resultaat ---
  const resultaatBody = result && (
    <div className="space-y-5">
      <div className={`rounded-2xl p-5 text-white ${fillClass}`} style={fillStyle}>
        <p className="text-sm opacity-90">Je offerte-indicatie</p>
        <p className="mt-1 text-3xl font-bold tabular-nums">{fmt(result.totalCents)}</p>
        <p className="mt-1 text-sm opacity-90">incl. btw · {m3(result.totalVolumeM3, 1)} m³ inboedel</p>
      </div>

      {demo && (
        <div className="rounded-xl bg-slate-50 px-4 py-3">
          <p className="flex gap-2 text-xs text-slate-600">
            <Info className="mt-px size-4 shrink-0 text-slate-400" />
            <span>
              Dit zijn voorbeeldtarieven van een gemiddelde verhuizer. In moverAI rekent alles met
              jouw eigen tarieven.
            </span>
          </p>
        </div>
      )}

      <div>
        <h3 className="mb-2 text-sm font-semibold">Prijsopbouw</h3>
        <ul className="divide-y divide-slate-100 text-sm">
          {result.breakdown.map((l, i) => (
            <li key={i} className="flex items-start justify-between gap-4 py-2">
              <span className="min-w-0 text-slate-700">
                {l.label}
                {/* Uitleg alleen voor de verhuizer (demo / Test je tarieven / zelf scannen). */}
                {l.detail && (demo || preview || onspot) && (
                  <span className="mt-0.5 block text-xs leading-snug text-slate-500">{l.detail}</span>
                )}
              </span>
              <span className="shrink-0 tabular-nums text-slate-900">{fmt(l.amountCents)}</span>
            </li>
          ))}
          <li className="flex justify-between gap-4 py-2 text-slate-600">
            <span>Btw</span>
            <span className="tabular-nums">{fmt(result.vatCents)}</span>
          </li>
        </ul>
        <div className="mt-1 flex justify-between gap-4 border-t-2 border-slate-900 pt-2 text-base font-bold">
          <span>Totaal</span>
          <span className="tabular-nums">{fmt(result.totalCents)}</span>
        </div>
      </div>

      {result.acceptUrl && (
        // Boeken op het warmste moment: direct na de prijs. Opent de bevestigingspagina
        // in een nieuw tabblad (de widget kan in een pop-up/iframe draaien).
        <div className="rounded-xl border border-slate-200 p-4 text-center">
          <p className="text-sm font-semibold">
            {onspot ? "Gaat de klant akkoord?" : "Klopt het en wil je doorgaan?"}
          </p>
          <a
            href={result.acceptUrl}
            target="_blank"
            rel="noopener"
            className={`mt-3 inline-block rounded-full px-6 py-3 text-sm font-semibold text-white shadow-md ${ACCENT_BG}`}
          >
            {onspot ? "Boeking vastleggen" : `Ja, ik wil deze ${isClearance ? "ontruiming" : "verhuizing"} boeken`}
          </a>
          <p className="mt-2 text-xs text-slate-600">
            {company.name} bevestigt daarna de details.
          </p>
        </div>
      )}

      {demo && !result.acceptUrl && (
        // Demo (bezoeker = verhuizer): de knop doet alsof, en legt daarna uit
        // wat er bij een echte klant gebeurt.
        <div className="rounded-xl border border-slate-200 p-4 text-center">
          {!demoBooked ? (
            <>
              <p className="text-sm font-semibold">Klopt het en wil je doorgaan?</p>
              <button
                type="button"
                onClick={() => {
                  setDemoBooked(true);
                  // Persoonlijke demolink: 🔥 in de verkoop-CRM van moverAI.
                  if (prospect) {
                    void fetch("/api/widget/demo-event", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ prospect }),
                    }).catch(() => {});
                  }
                }}
                className={`mt-3 inline-block rounded-full px-6 py-3 text-sm font-semibold text-white shadow-md ${ACCENT_BG}`}
              >
                Ja, ik wil deze {isClearance ? "ontruiming" : "verhuizing"} boeken
              </button>
              <p className="mt-2 text-xs text-slate-600">Probeer het: dit is wat je klant ziet.</p>
            </>
          ) : (
            // Slotscherm: wat de verhuizer zelf krijgt, en hoe hij het inzet.
            <div className="text-left">
              <p className="flex items-center justify-center gap-1.5 text-sm font-semibold">
                <CircleCheck className="size-4 text-emerald-600" /> Boeking ontvangen (demo)
              </p>

              {result.planning && (
                <div className="mt-4 rounded-xl bg-slate-50 p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Dit krijg jij als verhuizer
                  </p>
                  <p className="mt-1 text-sm text-slate-700">
                    Meteen een mail met de aanvraag, en wat je moet inplannen:
                  </p>
                  <ul className="mt-3 space-y-2 text-sm">
                    {planningRows(result.planning, result.totalVolumeM3).map((r) => {
                      const Icon = PLANNING_ICON[r.label] ?? Package;
                      return (
                        <li key={r.label} className="flex items-start gap-2.5">
                          <Icon className="mt-0.5 size-4 shrink-0 text-(--accent)" />
                          <span className="w-14 shrink-0 text-slate-500">{r.label}</span>
                          <span className="font-semibold text-slate-900">{r.value}</span>
                        </li>
                      );
                    })}
                  </ul>
                  <p className="mt-3 text-xs text-slate-600">
                    Plus de foto&apos;s, de inventarislijst en de prijsopbouw. Boekt de klant? Dan
                    krijg je direct een melding en bel jij alleen nog om de datum vast te zetten.
                  </p>
                </div>
              )}

              <p className="mt-5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Zo zet jij het in
              </p>
              <ul className="mt-2 space-y-2.5 text-sm text-slate-700">
                {(
                  [
                    [Link2, "Via een linkje", "stuur het via WhatsApp aan wie belt of appt"],
                    [Globe, "Op je website", "de widget met jouw naam en kleuren"],
                    [MapPin, "Zelf op locatie", "sta je toch bij een klant? Scan ter plekke met je telefoon"],
                  ] as const
                ).map(([Icon, title, text]) => (
                  <li key={title} className="flex items-start gap-2.5">
                    <Icon className="mt-0.5 size-4 shrink-0 text-(--accent)" />
                    <span>
                      <strong>{title}:</strong> {text}
                    </span>
                  </li>
                ))}
              </ul>

            </div>
          )}
        </div>
      )}

      <div>
        <h3 className="mb-1 text-sm font-semibold">Herkende inboedel</h3>
        <ul className="text-sm text-slate-600">
          {result.inventory.map((it, i) => (
            <li key={i} className="flex justify-between border-b border-slate-100 py-1">
              <span>
                {it.quantity}× {it.name}
              </span>
              <span>{m3(it.volumeM3 * it.quantity, 2)} m³</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center">
        <p className="flex items-center justify-center gap-1.5 text-sm font-semibold">
          {!preview && <CircleCheck className="size-4 text-emerald-600" />}
          {preview
            ? "Dit was een test"
            : onspot
              ? "Opgeslagen bij je leads"
              : demo && result.emailSent
                ? "Check je mailbox"
                : "Je offerte is verzonden"}
        </p>
        <p className="mt-1 text-xs text-slate-600">
          {preview
            ? "Er is niets opgeslagen of verstuurd. Klopt de prijs niet? Pas je tarieven aan en test opnieuw."
            : demo && result.emailSent
              ? `Er staan twee mails in ${email}: de offerte zoals je klant hem krijgt, en de aanvraag zoals jij hem binnenkrijgt. Zo krijg jij straks elke aanvraag binnen, met foto's en inventarislijst.`
            : onspot
            ? result.emailSent
              ? `De offerte is gemaild naar ${email}.`
              : "De offerte kon niet gemaild worden; stuur 'm vanuit je leads."
            : result.emailSent
              ? `De offerte staat nu in je mailbox (${email}). ${company.name} neemt binnenkort contact met je op.`
              : `Je aanvraag is ontvangen. ${company.name} neemt binnenkort contact met je op.`}
        </p>
        {/* Einde van de demo: pas hier de vervolgstap, als hij alles heeft gezien. */}
        {demo && (
          <div className="mt-4 border-t border-slate-200 pt-4">
            <p className="text-sm font-semibold">Benieuwd hoe dit werkt met jouw tarieven?</p>
            {calendlyUrl && (
              <a
                href={meetingHref(calendlyUrl)}
                target="_blank"
                rel="noopener"
                className={`mt-3 block rounded-full px-6 py-3 text-center text-sm font-semibold text-white shadow-md ${ACCENT_BG}`}
              >
                Plan een vrijblijvend adviesgesprek
              </a>
            )}
            {calendlyUrl && (
              <p className="mt-2 text-xs text-slate-500">15 minuten, ook &apos;s avonds mogelijk.</p>
            )}
            <a
              href="/kies-plan?plan=pro"
              target="_top"
              className="mt-3 inline-block text-xs text-slate-600 underline hover:text-slate-900"
            >
              of probeer het zelf, 14 dagen gratis
            </a>
          </div>
        )}
        {backUrl && !onspot && (
          <a
            href={backUrl}
            className="mt-4 inline-block rounded-full border border-slate-300 bg-white px-5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Terug naar de website van {company.name}
          </a>
        )}
      </div>
    </div>
  );

  const hiddenFileInput = (
    <input
      ref={fileInputRef}
      type="file"
      accept="image/*"
      capture={photoMethod === "camera" ? "environment" : undefined}
      multiple
      className="hidden"
      onChange={(e) => {
        void onFiles(pendingRoomRef.current, e.target.files);
        e.target.value = "";
      }}
    />
  );

  const nextLabel =
    step === 0
      ? "Start AI-analyse"
      : step === 1
        ? "Bevestigen"
        : marktKeuze && fase === "detail"
          ? "Boeken"
          : marktKeuze && fase === "contact"
            ? "Bevestig boeking"
            : step === LAST_INPUT_STEP
          ? onspot
            ? "Offerte maken"
            : "Ontvang je offerte"
          : "Volgende";

  // Terug: in de marketplace-keuze eerst een fase terug (gegevens → detail → lijst).
  const terug = () => {
    const vorige = { detail: "lijst", contact: "detail" } as const;
    if (marktKeuze && fase !== "lijst") return setFase(vorige[fase]);
    setStep((s) => Math.max(0, s - 1));
  };

  const onNext = () => {
    if (step === 0) return void analyzeAndContinue();
    if (marktKeuze && fase === "detail") return setFase("contact");
    if (step === LAST_INPUT_STEP) return void submit();
    setStep((s) => s + 1);
  };

  if (chrome) {
    if (analyzing) {
      return (
        <div className="flex h-dvh flex-col items-center justify-center gap-4 bg-white px-5 text-center text-slate-900">
          <div
            className={`flex h-14 w-14 items-center justify-center rounded-2xl text-white ${ACCENT_BG} animate-pulse`}
          >
            <ImageIcon className="h-7 w-7" />
          </div>
          <p className="text-lg font-semibold">AI analyseert je foto&apos;s…</p>
          <p className="max-w-xs text-sm text-slate-600">
            We herkennen je meubels en stellen een inventarislijst samen. Dit duurt ongeveer een
            halve minuut, bij een groot huis iets langer.
          </p>
        </div>
      );
    }

    return (
      <div className="flex h-dvh flex-col bg-white px-5 py-4 text-slate-900">
        {hiddenFileInput}

        {/* Topbalk */}
        <div className="flex items-center justify-between">
          <button
            onClick={
              step > 0
                ? terug
                : (onBackToIntro ??
                  (() =>
                    backUrl
                      ? window.location.assign(backUrl)
                      : onspot
                        ? router.push("/dashboard")
                        : window.history.back()))
            }
            aria-label="Terug"
            className="text-slate-700 hover:text-slate-900"
          >
            <CircleArrowLeft className="h-9 w-9" />
          </button>
          {/* White-label: in de pop-up en bij zelf scannen niets (de klant zit al op hun site);
              via het linkje de naam van de verhuizer. Alleen de demo toont moverAI. */}
          {demo ? (
            <Logo className="text-base" />
          ) : showName ? (
            <span className="max-w-48 truncate text-base font-bold tracking-tight">{company.name}</span>
          ) : null}
          <span className="h-9 w-9" />
        </div>

        {/* Stapteller */}
        {step < RESULT_STEP && (
          <div className="mt-5 flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Stap {step + 1} van {STEPS.length - 1}
            </span>
            <div className="flex gap-1.5">
              {STEPS.slice(0, STEPS.length - 1).map((label, i) => (
                <span
                  key={label}
                  className={`h-2 w-2 rounded-full ${i <= step ? ACCENT_BG : ""}`}
                  style={{ background: i <= step ? undefined : "#e2e8f0" }}
                />
              ))}
            </div>
          </div>
        )}

        <div ref={stepScrollRef} className="flex-1 overflow-y-auto pb-4 pt-16">
          {step === 0 && fancyFotosBody}
          {step === 1 && inventarisBody}
          {step === 2 && adressenBody}
          {step === 3 && optiesBody}
          {step === LAST_INPUT_STEP && contactBody}
          {step === RESULT_STEP && (markt ? marktBevestiging : resultaatBody)}
        </div>

        {error && (
          <p className="mb-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
        )}

        {step < RESULT_STEP && !(marktKeuze && fase === "lijst") && (
          <button
            onClick={onNext}
            disabled={!stepValid || submitting}
            className={`flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white shadow-md disabled:opacity-40 ${ACCENT_BG} ${
              submitting ? "animate-pulse" : ""
            }`}
          >
            {step === 0 && !submitting && <Sparkles className="h-4 w-4" />}
            {submitting ? "Offerte wordt berekend…" : nextLabel}
          </button>
        )}
      </div>
    );
  }

  if (analyzing) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-center">
        <div className={`flex h-12 w-12 items-center justify-center rounded-xl text-white ${fillClass} animate-pulse`} style={fillStyle}>
          <ImageIcon className="h-6 w-6" />
        </div>
        <p className="text-sm font-semibold">AI analyseert je foto&apos;s…</p>
        <p className="max-w-xs text-xs text-slate-600">
          Dit duurt ongeveer een halve minuut, bij een groot huis iets langer.
        </p>
      </div>
    );
  }

  return (
    <div>
      {/* Voortgang */}
      {step < RESULT_STEP && (
        <div className="mb-6 flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">
            Stap {step + 1} van {STEPS.length - 1}
          </span>
          <div className="flex gap-1.5">
            {STEPS.slice(0, STEPS.length - 1).map((label, i) => (
              <span
                key={label}
                className="h-2 w-2 rounded-full"
                style={{ background: i <= step ? accent : "#e2e8f0" }}
              />
            ))}
          </div>
        </div>
      )}

      {step === 0 && (
        <>
          {hiddenFileInput}
          {plainFotosBody}
        </>
      )}
      {step === 1 && inventarisBody}
      {step === 2 && adressenBody}
      {step === 3 && optiesBody}
      {step === LAST_INPUT_STEP && contactBody}
      {step === RESULT_STEP && (markt ? marktBevestiging : resultaatBody)}

      {error && (
        <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}

      {/* Navigatie */}
      {step < RESULT_STEP && !(marktKeuze && fase === "lijst") && (
        <div className="mt-6 flex items-center justify-between">
          <button
            onClick={terug}
            disabled={step === 0 || submitting}
            className="text-sm text-slate-600 disabled:opacity-0"
          >
            ← Vorige
          </button>
          <button
            onClick={onNext}
            disabled={!stepValid || submitting}
            className={`flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50 ${fillClass} ${
              submitting ? "animate-pulse" : ""
            }`}
            style={fillStyle}
          >
            {step === 0 && !submitting && <Sparkles className="h-4 w-4" />}
            {submitting ? "Offerte wordt berekend…" : nextLabel}
          </button>
        </div>
      )}
    </div>
  );
}
