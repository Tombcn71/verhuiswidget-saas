"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { SignUp } from "@clerk/nextjs";
import { upload } from "@vercel/blob/client";
import { Mail, Star, Upload } from "lucide-react";
import { calculatePrice } from "@/lib/pricing";
import type { Company } from "@/lib/db";
import {
  PROBEER_ROOMS,
  isEmail,
  isMobiel,
  probeerInventory,
  type ProbeerData,
} from "@/lib/probeer";
import { PriceLevel } from "@/app/dashboard/tarieven/tariff-form";
import { KamerTest } from "@/app/_components/kamer-test";
import { Logo } from "@/app/_components/logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { meldAan, saveDraft } from "./actions";
import { ZoekBedrijf } from "./zoek-bedrijf";

const euro = (cents: number) =>
  (cents / 100).toLocaleString("nl-NL", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
// Voorbeelddatum in de mail: een echte datum, de eerste zaterdag over drie weken.
const voorbeeldDatum = (() => {
  const d = new Date();
  d.setDate(d.getDate() + 21);
  d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7));
  return d.toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
})();
const uren = (h: number) => String(Math.round(h * 2) / 2).replace(".", ",");

const NO_OPTIONS = { packing: false, assembly: false, boxes: false, storageMonths: 0 };

// Eigen groene schuif: de standaardschuif is in sommige browsers grijs of zwart.
const SCHUIF_CSS = `
.probeer input::placeholder{color:#a8b3c2;opacity:1}
.probeer input[type=range]{-webkit-appearance:none;appearance:none;height:8px;border-radius:99px;background:linear-gradient(to right,#1f9d55 var(--fill),#e2e8f0 var(--fill))}
.probeer input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:26px;height:26px;border-radius:99px;background:#1f9d55;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35)}
.probeer input[type=range]::-moz-range-thumb{width:20px;height:20px;border-radius:99px;background:#1f9d55;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35)}
`;

export function Probeer({
  slug,
  initial,
  status,
  tariffs,
}: {
  slug: string;
  initial: ProbeerData;
  status: string;
  tariffs: Company;
}) {
  const [data, setData] = useState<ProbeerData>(initial);
  const [saved, setSaved] = useState(false);
  const [showSignUp, setShowSignUp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);
  // Direct tonen wat hij kiest, ook terwijl het uploaden nog bezig is.
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const first = useRef(true);

  const patch = (p: Partial<ProbeerData>) => setData((d) => ({ ...d, ...p }));

  // Alles wordt na een korte pauze bewaard aan de link.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setSaved(false);
    const t = setTimeout(() => {
      saveDraft(slug, data).then(() => setSaved(true), () => {});
    }, 800);
    return () => clearTimeout(t);
  }, [data, slug]);

  const factor = 1 + data.pct / 100;
  const base = useMemo(() => ({ ...tariffs, priceFactor: factor.toFixed(2) }), [tariffs, factor]);

  const result = useMemo(
    () =>
      calculatePrice(base, {
        inventory: probeerInventory(data),
        distanceKm: 15,
        options: NO_OPTIONS,
      }),
    [base, data],
  );
  const planning = result.planning;

  const voorbeelden = [
    { title: "Appartement", areaM2: 75, m3: 30 },
    { title: "Eengezinswoning", areaM2: 120, m3: 55 },
  ].map((v) => ({
    ...v,
    totalCents: calculatePrice(base, {
      inventory: [{ name: "Inboedel", quantity: 1, volumeM3: v.m3, category: "meubel" }],
      distanceKm: 15,
      options: NO_OPTIONS,
    }).totalCents,
  }));


  async function chooseLogo(file: File) {
    setLogoBusy(true);
    setError(null);
    setLogoPreview(URL.createObjectURL(file));
    try {
      const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
      const blob = await upload(`logos/probeer/${slug}/logo.${ext}`, file, {
        access: "public",
        handleUploadUrl: "/api/probeer/logo-upload",
      });
      patch({ logoUrl: blob.url });
    } catch {
      setLogoPreview(null);
      setError("Uploaden mislukt. Gebruik een PNG, JPG of WebP van maximaal 30 MB.");
    }
    setLogoBusy(false);
  }

  async function aanmelden() {
    setBusy(true);
    setError(null);
    const res = await meldAan(slug, data).catch(() => ({ ok: false, error: "Er ging iets mis. Probeer het nog eens." }));
    setBusy(false);
    if (res.ok) setShowSignUp(true);
    else setError(res.error ?? "Er ging iets mis.");
  }

  const kaartjes = [
    { key: "a", name: "Voorbeeld Verhuizingen", cents: Math.round(result.totalCents * 0.92), rating: "4,6", count: 41, voorbeeld: true },
    { key: "mij", name: data.name || "Jouw bedrijf", cents: result.totalCents, rating: data.rating ? data.rating.toFixed(1).replace(".", ",") : "4,8", count: data.rating ? (data.reviewCount ?? 0) : 24, voorbeeld: !data.rating, logo: logoPreview ?? data.logoUrl },
    { key: "b", name: "Voorbeeld Transport", cents: Math.round(result.totalCents * 1.14), rating: "4,9", count: 63, voorbeeld: true },
  ].sort((a, b) => a.cents - b.cents);

  const phoneOk = isMobiel(data.phone);
  // Alles is verplicht; onder de knop staat wat nog ontbreekt.
  const nogNodig = [
    !data.name.trim() && "bedrijfsnaam",
    !/^\s*[1-9]\d{3}\s?[a-z]{2}\s*$/i.test(data.postcode) && "postcode",
    !data.huisnummer.trim() && "huisnummer",
    !phoneOk && "06-nummer",
    !isEmail(data.email) && "e-mailadres",
  ].filter(Boolean);
  const missing = PROBEER_ROOMS.length - data.rooms.length;

  // Groen randje om het eerstvolgende veld dat nog moet; ingevulde velden krijgen een zacht groen randje.
  const klaar = {
    name: !!data.name.trim(),
    postcode: /^\s*[1-9]\d{3}\s?[a-z]{2}\s*$/i.test(data.postcode),
    huisnummer: !!data.huisnummer.trim(),
    phone: phoneOk,
    email: isEmail(data.email),
  };
  const volgende = (Object.keys(klaar) as (keyof typeof klaar)[]).find((k) => !klaar[k]);
  const rand = (k: keyof typeof klaar) =>
    k === volgende ? "border-2 border-[#1f9d55] ring-4 ring-[#1f9d55]/20" : klaar[k] ? "border-[#1f9d55]/60 bg-[#f6fcf9]" : "";

  return (
    <div className="probeer min-h-full bg-linear-to-b from-[#ecf8f1] to-white to-[40rem] px-4 pb-12 pt-6" style={{ "--muted-foreground": "#334155", "--fill": `${50 + data.pct}%` } as React.CSSProperties}>
      <style>{SCHUIF_CSS}</style>
      <style>{`@keyframes probeer-pop{from{opacity:0;transform:translate(-50%,-50%) scale(.6)}to{opacity:1;transform:translate(-50%,-50%) scale(1)}}`}</style>
      <div className="mx-auto w-full max-w-md space-y-4">
        <div className="flex items-center justify-between">
          <Logo />
          <span className="text-xs text-slate-700">{saved ? "Bewaard aan deze link" : " "}</span>
        </div>
        <div className="py-4">
          <h1 className="text-5xl font-bold tracking-tight">
            Probeer <span className="text-[#1f9d55]">moverAI.</span>
          </h1>
          <p className="mt-4 text-lg text-muted-foreground">
            Zet je bedrijf in 2 minuten op moverAI. Je KvK-nummer en IBAN vul je later veilig in je eigen dashboard in.
          </p>
        </div>

        {status === "aangemeld" && (
          <p className="rounded-xl border border-[#d3efdf] bg-[#ecf8f1] p-3 text-sm text-[#17803f]">
            Je bent aangemeld. <Link href="/inloggen" className="font-semibold underline">Log in</Link> om verder te gaan.
          </p>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Je bedrijf</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <ZoekBedrijf
              onKies={(placeId, g) =>
                patch({
                  placeId,
                  name: g.name,
                  postcode: g.postcode,
                  huisnummer: g.huisnummer,
                  plaats: g.plaats,
                  website: g.website,
                  rating: g.rating,
                  reviewCount: g.reviewCount,
                  // Alleen een mobiel nummer overnemen; een vast nummer vult hij zelf aan met zijn 06.
                  ...(/^(06|\+316)/.test(g.phone.replace(/[\s-]/g, "")) ? { phone: g.phone } : {}),
                })
              }
            />
            <div className="grid gap-1.5">
              <Label htmlFor="name">Bedrijfsnaam</Label>
              <Input className={rand("name")} id="name" value={data.name} onChange={(e) => patch({ name: e.target.value })} autoComplete="organization" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="postcode">Postcode vestiging</Label>
                <Input className={rand("postcode")} id="postcode" placeholder="Bijv. 2511 AB" value={data.postcode} onChange={(e) => patch({ postcode: e.target.value })} autoComplete="postal-code" />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="huisnummer">Huisnummer</Label>
                <Input className={rand("huisnummer")} id="huisnummer" value={data.huisnummer} onChange={(e) => patch({ huisnummer: e.target.value })} />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="phone">06-nummer</Label>
              <Input className={rand("phone")} id="phone" type="tel" inputMode="tel" placeholder="Bijv. 06 12345678" value={data.phone} onChange={(e) => patch({ phone: e.target.value })} autoComplete="tel" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="email">E-mailadres voor je boekingen</Label>
              <Input className={rand("email")} id="email" type="email" inputMode="email" placeholder="Bijv. info@jouwbedrijf.nl" value={data.email} onChange={(e) => patch({ email: e.target.value })} autoComplete="email" />
            </div>
            <div className="flex items-center gap-4">
              {(logoPreview ?? data.logoUrl) && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={(logoPreview ?? data.logoUrl)!} alt="Je logo" className="size-16 rounded-xl border bg-white object-contain" />
              )}
              <Button asChild variant="outline" className={logoBusy ? "pointer-events-none opacity-50" : "cursor-pointer"}>
                <label>
                  <Upload /> {logoBusy ? "Bezig met opslaan…" : logoPreview ?? data.logoUrl ? "Ander logo" : "Upload je logo"}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    disabled={logoBusy}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (f) void chooseLogo(f);
                    }}
                  />
                </label>
              </Button>
              {!data.logoUrl && <span className="text-xs text-slate-700">Mag ook later</span>}
            </div>
          </CardContent>
        </Card>

        <PriceLevel pct={data.pct} setPct={(n) => patch({ pct: n })} prijzen={voorbeelden} />

        <Card>
          <CardHeader>
            <CardTitle>Test met een voorbeeldwoning</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Dit is een voorbeeld: een appartement van 75 m². Tik de kamers aan. Zo ziet moverAI wat er verhuisd moet worden, en wat jij daarvoor rekent. Tik op een label om een spul weg te halen.
            </p>
            <KamerTest data={data} patch={patch} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Zo zien klanten jou</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {kaartjes.map((k) => {
              const mij = k.key === "mij";
              return (
                <div key={k.key} className={`flex items-center gap-3 rounded-2xl border-2 p-3 ${mij ? "border-[#1f9d55] bg-[#ecf8f1]/40" : "border-slate-200 opacity-70"}`}>
                  {mij && k.logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={k.logo} alt="" className="size-12 shrink-0 rounded-lg border bg-white object-contain" />
                  ) : (
                    <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-lg font-bold text-slate-700">
                      {(k.name[0] ?? "?").toUpperCase()}
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{k.name}</span>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-800">
                      <Star className="size-3.5 fill-amber-400 text-amber-400" />
                      <span className="font-semibold text-slate-900">{k.rating}</span>
                      <span>({k.count}){k.voorbeeld ? " · voorbeeld" : " · Google"}</span>
                    </span>
                  </span>
                  <span className="text-lg font-bold tabular-nums">{euro(k.cents)}</span>
                </div>
              );
            })}
          </CardContent>
        </Card>


        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="size-5 text-[#1f9d55]" /> Zo komt een boeking bij jou binnen
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-hidden rounded-2xl border bg-white">
                <div className="text-sm text-slate-900">
                  <div className="border-b bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700">Postvak IN · nieuw · Nu</div>
                  <div className="space-y-3 px-4 py-4">
                    <p className="text-lg font-bold">Nieuwe boeking via moverAI</p>
                    <p className="font-bold">Bel de klant direct om de afspraak te bevestigen.</p>
                    <span className="inline-block rounded-full bg-[#1f9d55] px-5 py-3 font-bold text-white">Bel 06 12345678</span>
                    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                      <dt className="text-slate-700">Klant</dt><dd>Sanne de Vries</dd>
                      <dt className="text-slate-700">Datum</dt><dd suppressHydrationWarning>{voorbeeldDatum}</dd>
                      <dt className="text-slate-700">Van</dt><dd>Utrecht</dd>
                      <dt className="text-slate-700">Naar</dt><dd>Amsterdam</dd>
                      <dt className="text-slate-700">Totaal</dt><dd><strong>{euro(result.totalCents)}</strong> incl. btw, te betalen op de verhuisdag</dd>
                    </dl>
                    {planning && (
                      <div className="rounded-lg bg-slate-100 p-3">
                        <p className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-700">Planning</p>
                        <p>
                          <strong>{planning.vans} {planning.vans === 1 ? "wagen" : "wagens"}</strong> · <strong>{planning.movers ?? planning.moversPerVan} man</strong> ·{" "}
                          <strong>{uren(planning.hours)} uur</strong> · <strong>{Math.round(result.totalVolumeM3)} m³</strong>
                        </p>
                      </div>
                    )}
                  </div>
                </div>
            </div>
          </CardContent>
        </Card>

        {!showSignUp ? (
          <div className="space-y-2">
            <p className="text-center text-sm text-slate-800">
              Gratis aanmelden, je betaalt alleen als je een klus krijgt. Wij controleren je aanmelding. Alles pas je later aan in je dashboard.
            </p>
            {error && <p className="text-center text-sm text-destructive">{error}</p>}
            <Button size="lg" className="h-12 w-full text-base" disabled={busy || nogNodig.length > 0 || missing > 0} onClick={aanmelden}>
              {busy ? "Even geduld…" : "Zet me op moverAI"}
            </Button>
            {missing > 0 && <p className="text-center text-xs text-slate-700">Tik eerst alle kamers aan.</p>}
            {nogNodig.length > 0 && <p className="text-center text-xs text-slate-700">Nog invullen: {nogNodig.join(", ")}.</p>}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <p className="text-center text-sm text-muted-foreground">
              Kies je wachtwoord en je kunt meteen inloggen. Je staat bij klanten zodra moverAI je heeft goedgekeurd.
            </p>
            <SignUp routing="hash" initialValues={{ emailAddress: data.email.trim() }} forceRedirectUrl="/dashboard" signInForceRedirectUrl="/dashboard" />
          </div>
        )}
      </div>
    </div>
  );
}
