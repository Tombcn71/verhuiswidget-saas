"use client";

import { createContext, useActionState, useContext, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { calculatePrice } from "@/lib/pricing";
import { updateTariffs, type TariffFormState } from "./actions";
import type { Company } from "@/lib/db";
import { CLEARANCE_TARIFF_DEFAULTS } from "@/lib/db/schema";
import type { ServiceType } from "@/lib/companies";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: TariffFormState = { status: "idle" };

/** Factor van de schuif, zodat elk veld kan tonen wat de klant er echt voor betaalt. */
const FactorContext = createContext(1);

const euro0 = (cents: number) =>
  (cents / 100).toLocaleString("nl-NL", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

/**
 * Schuif "goedkoper of duurder": al je prijzen gaan in één keer mee. Daaronder live wat een
 * klant bij jou betaalt; verandert direct mee met de schuif én met elk veld bij "Zelf invullen".
 */
export function PriceLevel({
  pct,
  setPct,
  prijzen,
}: {
  pct: number;
  setPct: (n: number) => void;
  prijzen: (Voorbeeld & { totalCents: number })[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Prijsniveau</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">
          We hebben de gemiddelde verhuisprijzen in Nederland al voor je ingevuld. Wil je onder of boven het gemiddelde zitten? Zet de schuif en al je prijzen gaan in één keer mee. Reken je één onderdeel anders, bijvoorbeeld je uurtarief? Pas het hieronder aan bij &ldquo;Jouw prijzen per onderdeel&rdquo;.
        </p>
        <p className="text-3xl font-bold">
          {pct === 0 ? "Gemiddelde prijs in Nederland" : pct < 0 ? `${-pct}% onder het gemiddelde` : `${pct}% boven het gemiddelde`}
        </p>
        <input
          type="range"
          min={-50}
          max={50}
          step={1}
          value={pct}
          aria-label="Onder of boven de gemiddelde prijs, in procenten"
          onChange={(e) => setPct(Number(e.target.value))}
          className="w-full accent-[var(--primary)]"
        />
        <div className="flex justify-between text-sm text-muted-foreground">
          <span>50% eronder</span>
          <span>gemiddeld</span>
          <span>50% erboven</span>
        </div>
        {prijzen.length > 0 && (
          <div className="rounded-xl border">
            <p className="px-4 pt-3 text-base font-semibold">Dit betaalt een klant bij jou</p>
            <div className="divide-y">
              {prijzen.map((v) => (
                <div key={v.title} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
                  <span>
                    <span className="block text-base font-semibold">{v.title}</span>
                    <span className="mt-0.5 block text-sm text-foreground/80">
                      {v.areaM2} m<sup className="relative -top-[0.1em] text-[0.8em] font-semibold">2</sup> woning ·{" "}
                      {String(v.m3).replace(".", ",")} m<sup className="relative -top-[0.1em] text-[0.8em] font-semibold">3</sup> inboedel
                    </span>
                  </span>
                  <span className="text-lg font-bold tabular-nums">{euro0(v.totalCents)}</span>
                </div>
              ))}
            </div>
            <p className="px-4 py-2 text-xs text-muted-foreground">
              Verandert direct mee als je schuift of iets aanpast. Inclusief btw, bij 15 km en zonder extra opties.
            </p>
          </div>
        )}
        <input type="hidden" name="priceFactor" value={(1 + pct / 100).toFixed(2)} />
        <Button type="button" variant="outline" size="sm" disabled={pct === 0} onClick={() => setPct(0)}>
          Terug naar 100%
        </Button>
      </CardContent>
    </Card>
  );
}

const money = (cents: number) => (cents / 100).toFixed(2);

function Field({
  label,
  name,
  defaultValue,
  unit = "€",
  suffix,
  error,
  hint,
}: {
  label: string;
  name: string;
  defaultValue: string;
  unit?: "€" | "%" | "none";
  suffix?: string;
  error?: string;
  hint?: string;
}) {
  const factor = useContext(FactorContext);
  const [val, setVal] = useState(defaultValue);
  const bedrag = Number(val.replace(",", "."));
  const metSchuif =
    unit === "€" && factor !== 1 && bedrag > 0
      ? (bedrag * factor).toLocaleString("nl-NL", { style: "currency", currency: "EUR" })
      : null;
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={name}>
        {label}
        {metSchuif && <span className="ml-auto text-xs font-normal text-muted-foreground">met schuif: {metSchuif}</span>}
      </Label>
      <div className="relative">
        {unit === "€" && (
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground">
            €
          </span>
        )}
        <Input
          id={name}
          name={name}
          defaultValue={defaultValue}
          onChange={(e) => setVal(e.target.value)}
          inputMode="decimal"
          aria-invalid={!!error}
          className={cn(unit === "€" && "pl-7", (unit === "%" || suffix) && "pr-12", "tabular-nums")}
        />
        {(unit === "%" || suffix) && (
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">
            {unit === "%" ? "%" : suffix}
          </span>
        )}
      </div>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-5 sm:grid-cols-2">{children}</CardContent>
    </Card>
  );
}

type PricingMode = "uur" | "m3";

const selectCls =
  "h-9 rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50";

/** Klein getalveld zonder label, voor in een zin ("30 m³ in 4 uur met 3 man"). */
function Mini({
  name,
  defaultValue,
  error,
  width = "w-20",
}: {
  name: string;
  defaultValue: string;
  error?: string;
  width?: string;
}) {
  return (
    <Input
      id={name}
      name={name}
      defaultValue={defaultValue}
      inputMode="decimal"
      aria-invalid={!!error}
      className={cn(width, "inline-flex tabular-nums")}
    />
  );
}

/** Uurtarief, wagen, ploeg, tempo, reistijd, minimum en afronding — zoals een verhuizer rekent. */
function WorkTariffs({ company, errors }: { company: Company; errors: Record<string, string> }) {
  const err = (...names: string[]) =>
    names.map((n) => errors[n]).find(Boolean) ?? null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Arbeid</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            label="Uurtarief per verhuizer"
            name="hourlyRatePerMover"
            defaultValue={money(company.hourlyRatePerMoverCents)}
            error={errors.hourlyRatePerMover}
          />
          <div className="grid gap-1.5">
            <Label htmlFor="vanRate">Verhuiswagen</Label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground">
                  €
                </span>
                <Input
                  id="vanRate"
                  name="vanRate"
                  defaultValue={money(company.vanRateCents)}
                  inputMode="decimal"
                  aria-invalid={!!errors.vanRate}
                  className="pl-7 tabular-nums"
                />
              </div>
              <select name="vanRateUnit" defaultValue={company.vanRateUnit} className={selectCls}>
                <option value="uur">per uur</option>
                <option value="dag">per dag</option>
                <option value="rit">per rit</option>
              </select>
            </div>
            <p className="text-xs text-muted-foreground">
              Laat op €0 als de wagen al in je uurtarief zit.
            </p>
          </div>
        </div>

        <div className="grid gap-2">
          <Label>Ploeg</Label>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            tot <Mini name="crewTwoMaxM3" defaultValue={String(company.crewTwoMaxM3)} error={errors.crewTwoMaxM3} /> m³
            → 2 man
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            tot <Mini name="crewThreeMaxM3" defaultValue={String(company.crewThreeMaxM3)} error={errors.crewThreeMaxM3} /> m³
            → 3 man
          </div>
          <p className="text-sm">daarboven → 4 man</p>
          {err("crewTwoMaxM3", "crewThreeMaxM3") && (
            <p className="text-xs text-destructive">{err("crewTwoMaxM3", "crewThreeMaxM3")}</p>
          )}
        </div>

        <div className="grid gap-2">
          <Label>Tempo</Label>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Mini name="tempoM3" defaultValue={String(Number(company.tempoM3))} error={errors.tempoM3} /> m³ in
            <Mini name="tempoHours" defaultValue={String(Number(company.tempoHours))} error={errors.tempoHours} /> uur
            werk met
            <Mini name="tempoMovers" width="w-16" defaultValue={String(company.tempoMovers)} error={errors.tempoMovers} /> man
          </div>
          <p className="text-xs text-muted-foreground">
            Inladen en uitladen samen, zonder rijden. Hiermee rekent de app de uren uit.
          </p>
          {err("tempoM3", "tempoHours", "tempoMovers") && (
            <p className="text-xs text-destructive">{err("tempoM3", "tempoHours", "tempoMovers")}</p>
          )}
        </div>

        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-medium">Reistijd telt mee in de uren</legend>
          {(
            [
              ["rit", "Alleen de rit van ophaal- naar bezorgadres"],
              ["loods", "Vanaf je loods en terug (vestigingsadres bij Bedrijf)"],
              ["geen", "Niet, ik reken alleen de kilometers"],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="travelMode"
                value={value}
                defaultChecked={company.travelMode === value}
                className="accent-primary"
              />
              {label}
            </label>
          ))}
        </fieldset>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            label="Minimaal aantal uren"
            name="minHours"
            unit="none"
            suffix="uur"
            defaultValue={String(Number(company.minHours))}
            error={errors.minHours}
          />
          <div className="grid gap-1.5">
            <Label htmlFor="roundingMinutes">Afronden op</Label>
            <select
              id="roundingMinutes"
              name="roundingMinutes"
              defaultValue={String(company.roundingMinutes)}
              className={selectCls}
            >
              <option value="15">kwartier</option>
              <option value="30">half uur</option>
              <option value="60">heel uur</option>
            </select>
          </div>
          <Field
            label="Extra tijd per verdieping zonder lift"
            name="stairMinutesPerFloor"
            unit="none"
            suffix="min"
            defaultValue={String(company.stairMinutesPerFloor)}
            hint="Per verdieping, bij ophalen én afleveren."
            error={errors.stairMinutesPerFloor}
          />
        </div>
      </CardContent>
    </Card>
  );
}

function BaseTariffs({
  company,
  errors,
  withMoveExtras,
  mode,
  setMode,
}: {
  company: Company;
  errors: Record<string, string>;
  withMoveExtras: boolean;
  mode: PricingMode;
  setMode: (m: PricingMode) => void;
}) {
  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Hoe reken jij?</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <input type="hidden" name="pricingMode" value={mode} />
          <div
            role="radiogroup"
            aria-label="Rekenmethode"
            className="inline-flex items-center rounded-full border border-border bg-background p-1 text-sm font-medium shadow-sm"
          >
            {(
              [
                { key: "uur", label: "Per uur" },
                { key: "m3", label: "Per m³" },
              ] as const
            ).map((o) => (
              <button
                key={o.key}
                type="button"
                role="radio"
                aria-checked={mode === o.key}
                onClick={() => setMode(o.key)}
                className={cn(
                  "rounded-full px-4 py-1.5 transition",
                  mode === o.key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {o.label}
              </button>
            ))}
          </div>
          <p className="text-sm text-muted-foreground">
            {mode === "uur"
              ? "De app rekent uit hoeveel verhuizers en uren de inboedel uit de scan kost, tegen jouw uurtarief."
              : "De app rekent het volume uit de scan × jouw prijs per m³. Mankracht zit daarin."}
          </p>
        </CardContent>
      </Card>

      <Group title="Basis">
        <Field label="Voorrijkosten / basistarief" name="baseFee" defaultValue={money(company.baseFeeCents)} error={errors.baseFee} />
        {/* Verborgen i.p.v. weggelaten, zodat de waarde bewaard blijft bij wisselen. */}
        <div className={cn(mode !== "m3" && "hidden")}>
          <Field
            label="Prijs per m³ inboedel"
            name="pricePerM3"
            defaultValue={money(company.pricePerM3Cents)}
            hint="Alles inbegrepen: mankracht, laden en lossen."
            error={errors.pricePerM3}
          />
        </div>
        <Field
          label="Prijs per km"
          name="pricePerKm"
          defaultValue={money(company.pricePerKmCents)}
          error={errors.pricePerKm}
          hint="Voor de rit van ophaal- naar bezorgadres, en voor aan- en afrijden vanaf je vestigingsadres (in te stellen bij Bedrijf)."
        />
        <Field
          label="Laadvermogen wagen"
          name="truckCapacityM3"
          unit="none"
          suffix="m³"
          defaultValue={String(company.truckCapacityM3)}
          hint="Hoeveel m³ past er in je verhuiswagen? Een gewone bakwagen is 30 tot 50 m³. Hiermee rekent de app uit hoeveel ritten nodig zijn."
          error={errors.truckCapacityM3}
        />
        <Field label="Minimumprijs" name="minPrice" defaultValue={money(company.minPriceCents)} error={errors.minPrice} />
      </Group>

      <div className={cn(mode !== "uur" && "hidden")}>
        <WorkTariffs company={company} errors={errors} />
      </div>

      <Group title="Toeslagen">
        <Field
          label="Toeslag per verdieping"
          name="moveFloorSurcharge"
          defaultValue={money(company.moveFloorSurchargeCents)}
          hint={
            mode === "uur"
              ? "Optioneel vast bedrag. Trappen tellen al mee als extra tijd (zie Arbeid)."
              : "Vast bedrag per verdieping zonder lift."
          }
          error={errors.moveFloorSurcharge}
        />
        <Field label="Verhuislift" name="liftFee" defaultValue={money(company.liftFeeCents)} hint="Ook automatisch bij etage 3+ zonder lift." error={errors.liftFee} />
        <Field label="Toeslag piano" name="pianoFee" defaultValue={money(company.pianoFeeCents)} hint="Per piano of vleugel." error={errors.pianoFee} />
        <Field label="Slechte bereikbaarheid" name="truckAccess" defaultValue={money(company.truckAccessSurchargeCents)} hint="Wagen kan niet voor de deur." error={errors.truckAccess} />
        <Field label="Spoedtoeslag" name="rushSurcharge" defaultValue={money(company.rushSurchargeCents)} hint="Voorkeursdatum binnen 48 uur." error={errors.rushSurcharge} />
        <Field
          label="Zaterdagtoeslag"
          name="saturdaySurchargePct"
          unit="%"
          defaultValue={String(company.saturdaySurchargePct)}
          hint={mode === "uur" ? "Over de mankracht." : "Over de inboedel."}
          error={errors.saturdaySurchargePct}
        />
        <Field
          label="Zondagtoeslag"
          name="sundaySurchargePct"
          unit="%"
          defaultValue={String(company.sundaySurchargePct)}
          hint={mode === "uur" ? "Over de mankracht." : "Over de inboedel."}
          error={errors.sundaySurchargePct}
        />
      </Group>

      <Group title="Extra opties">
        <Field label="Inpakservice" name="packingFee" defaultValue={money(company.packingFeeCents)} error={errors.packingFee} />
        {withMoveExtras && (
          <>
            <Field label="Meubelmontage en -demontage" name="assemblyFee" defaultValue={money(company.assemblyFeeCents)} error={errors.assemblyFee} />
            <Field
              label="Verhuisdoos (per stuk)"
              name="boxPrice"
              defaultValue={money(company.boxPriceCents)}
              hint="Je klant kan dozen laten bezorgen; het aantal komt uit de scan. €0 = niet aanbieden."
              error={errors.boxPrice}
            />
            <Field label="Opslag per maand" name="storagePerMonth" defaultValue={money(company.storagePerMonthCents)} error={errors.storagePerMonth} />
          </>
        )}
        {/* verborgen velden zodat de niet-getoonde tarieven niet op 0 worden gezet */}
        {!withMoveExtras && (
          <>
            <input type="hidden" name="assemblyFee" value={money(company.assemblyFeeCents)} />
            <input type="hidden" name="boxPrice" value={money(company.boxPriceCents)} />
            <input type="hidden" name="storagePerMonth" value={money(company.storagePerMonthCents)} />
          </>
        )}
      </Group>
    </>
  );
}

function MoveTariffs({
  company,
  errors,
  mode,
  setMode,
}: {
  company: Company;
  errors: Record<string, string>;
  mode: PricingMode;
  setMode: (m: PricingMode) => void;
}) {
  return (
    <div className="space-y-8">
      <BaseTariffs company={company} errors={errors} withMoveExtras mode={mode} setMode={setMode} />
    </div>
  );
}

const FLOOR_FIELDS = [
  { name: "clFloorLaminaat", label: "Laminaat (niet gelijmd)", key: "floorLaminaatCents" },
  { name: "clFloorTapijt", label: "Tapijt / vloerbedekking", key: "floorTapijtCents" },
  { name: "clFloorPvcClick", label: "PVC click", key: "floorPvcClickCents" },
  { name: "clFloorKurk", label: "Kurkvloer", key: "floorKurkCents" },
  { name: "clFloorPvcGelijmd", label: "PVC gelijmd", key: "floorPvcGelijmdCents" },
  { name: "clFloorParketGelijmd", label: "Parket gelijmd", key: "floorParketGelijmdCents" },
  { name: "clFloorTegelvloer", label: "Tegelvloer", key: "floorTegelvloerCents" },
] as const;

function ClearanceExtras({
  company,
  errors,
}: {
  company: Company;
  errors: Record<string, string>;
}) {
  const t = { ...CLEARANCE_TARIFF_DEFAULTS, ...(company.ontruimenTariffs ?? {}) };
  return (
    <>
      <Field label="Behang verwijderen (per m²)" name="clWallpaper" defaultValue={money(t.wallpaperPerM2Cents)} error={errors.clWallpaper} />
      <Field label="Gaatjes stoppen (per stuk)" name="clHoles" defaultValue={money(t.holesPerUnitCents)} error={errors.clHoles} />
      <Field label="Schilderwerk (per m²)" name="clPaint" defaultValue={money(t.paintPerM2Cents)} error={errors.clPaint} />
      <Field label="Gordijnen verwijderen (vast)" name="clCurtains" defaultValue={money(t.curtainsCents)} error={errors.clCurtains} />
      <Field label="Afvoer & transport (per rit)" name="clHaul" defaultValue={money(t.haulPerTripCents)} hint="Rit naar de milieustraat incl. stortkosten. Aantal ritten = volume ÷ laadvermogen wagen." error={errors.clHaul} />
      {FLOOR_FIELDS.map((f) => (
        <Field
          key={f.name}
          label={`Vloer: ${f.label} (per m²)`}
          name={f.name}
          defaultValue={money(t[f.key])}
          error={errors[f.name]}
        />
      ))}
    </>
  );
}

function ClearanceTariffsFields({
  company,
  errors,
  mode,
  setMode,
}: {
  company: Company;
  errors: Record<string, string>;
  mode: PricingMode;
  setMode: (m: PricingMode) => void;
}) {
  return (
    <div className="space-y-4">
      <BaseTariffs company={company} errors={errors} withMoveExtras={false} mode={mode} setMode={setMode} />
      <Group title="Extra werkzaamheden">
        <ClearanceExtras company={company} errors={errors} />
      </Group>
    </div>
  );
}

export type Voorbeeld = { title: string; areaM2: number; m3: number };

/** Leest de (nog niet opgeslagen) tarieven uit het formulier; lege of ongeldige velden: huidige waarde. */
function tariffsFromForm(company: Company, fd: FormData): Company {
  const num = (name: string, fallback: number) => {
    const v = Number(String(fd.get(name) ?? "").replace(",", "."));
    return fd.get(name) === null || String(fd.get(name)).trim() === "" || !Number.isFinite(v) ? fallback : v;
  };
  const cents = (name: string, fallback: number) => Math.round(num(name, fallback / 100) * 100);
  const str = (name: string, fallback: string) => (fd.get(name) as string | null) || fallback;
  return {
    ...company,
    pricingMode: str("pricingMode", company.pricingMode) as Company["pricingMode"],
    baseFeeCents: cents("baseFee", company.baseFeeCents),
    pricePerM3Cents: cents("pricePerM3", company.pricePerM3Cents),
    pricePerKmCents: cents("pricePerKm", company.pricePerKmCents),
    hourlyRatePerMoverCents: cents("hourlyRatePerMover", company.hourlyRatePerMoverCents),
    vanRateCents: cents("vanRate", company.vanRateCents),
    vanRateUnit: str("vanRateUnit", company.vanRateUnit) as Company["vanRateUnit"],
    travelMode: str("travelMode", company.travelMode) as Company["travelMode"],
    tempoM3: String(num("tempoM3", Number(company.tempoM3))),
    tempoHours: String(num("tempoHours", Number(company.tempoHours))),
    tempoMovers: Math.round(num("tempoMovers", company.tempoMovers)),
    crewTwoMaxM3: Math.round(num("crewTwoMaxM3", company.crewTwoMaxM3)),
    crewThreeMaxM3: Math.round(num("crewThreeMaxM3", company.crewThreeMaxM3)),
    minHours: String(num("minHours", Number(company.minHours))),
    roundingMinutes: Math.round(num("roundingMinutes", company.roundingMinutes)),
    stairMinutesPerFloor: Math.round(num("stairMinutesPerFloor", company.stairMinutesPerFloor)),
    truckCapacityM3: Math.round(num("truckCapacityM3", company.truckCapacityM3)),
    saturdaySurchargePct: Math.round(num("saturdaySurchargePct", company.saturdaySurchargePct)),
    sundaySurchargePct: Math.round(num("sundaySurchargePct", company.sundaySurchargePct)),
    minPriceCents: cents("minPrice", company.minPriceCents),
    moveFloorSurchargeCents: cents("moveFloorSurcharge", company.moveFloorSurchargeCents),
    liftFeeCents: cents("liftFee", company.liftFeeCents),
    truckAccessSurchargeCents: cents("truckAccess", company.truckAccessSurchargeCents),
    pianoFeeCents: cents("pianoFee", company.pianoFeeCents),
    rushSurchargeCents: cents("rushSurcharge", company.rushSurchargeCents),
    packingFeeCents: cents("packingFee", company.packingFeeCents),
    assemblyFeeCents: cents("assemblyFee", company.assemblyFeeCents),
    boxPriceCents: cents("boxPrice", company.boxPriceCents),
    storagePerMonthCents: cents("storagePerMonth", company.storagePerMonthCents),
  };
}

export function TariffForm({
  company,
  serviceType,
  voorbeelden = [],
}: {
  company: Company;
  serviceType: ServiceType;
  voorbeelden?: Voorbeeld[];
}) {
  const [state, formAction, pending] = useActionState(updateTariffs, initialState);
  const e = state.errors ?? {};
  const combi = serviceType === "beide";
  const [mode, setMode] = useState<PricingMode>(company.pricingMode === "m3" ? "m3" : "uur");
  const [pct, setPct] = useState(Math.round(((Number(company.priceFactor) || 1) - 1) * 100));
  const [open, setOpen] = useState(false);
  // Tarieven zoals ze nu in het formulier staan (nog niet opgeslagen), voor de live prijzen.
  const [live, setLive] = useState<Company>(company);
  const factor = 1 + pct / 100;
  const prijzen = voorbeelden.map((v) => ({
    ...v,
    totalCents: calculatePrice(
      { ...live, priceFactor: factor.toFixed(2) },
      {
        inventory: [{ name: "Inboedel", quantity: 1, volumeM3: v.m3, category: "meubel" }],
        distanceKm: 15,
        options: { packing: false, assembly: false, boxes: false, storageMonths: 0 },
      },
    ).totalCents,
  }));

  return (
    <FactorContext.Provider value={factor}>
    <form
      action={formAction}
      onChange={(ev) => setLive(tariffsFromForm(company, new FormData(ev.currentTarget)))}
      className="space-y-4"
    >
      <PriceLevel pct={pct} setPct={setPct} prijzen={prijzen} />

      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-3 px-1 text-left text-lg font-bold transition hover:text-primary"
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
          {open ? <Minus className="size-5" /> : <Plus className="size-5" />}
        </span>
        Jouw prijzen per onderdeel aanpassen
      </button>
      {open && (
        <p className="-mt-2 px-1 text-xs text-muted-foreground">
          Alles staat al ingevuld. Pas alleen aan wat je anders rekent; de schuif telt er gewoon bij op.
        </p>
      )}

      {/* Verborgen i.p.v. weggelaten: alle velden gaan mee bij opslaan. */}
      <div className={cn("space-y-4", !open && "hidden")}>
        {combi ? (
          <div className="space-y-4">
            <BaseTariffs company={company} errors={e} withMoveExtras mode={mode} setMode={setMode} />
            <Group title="Ontruiming — extra werkzaamheden">
              <ClearanceExtras company={company} errors={e} />
            </Group>
          </div>
        ) : serviceType === "ontruimen" ? (
          <ClearanceTariffsFields company={company} errors={e} mode={mode} setMode={setMode} />
        ) : (
          <MoveTariffs company={company} errors={e} mode={mode} setMode={setMode} />
        )}
      </div>

      {/* Opslaan zwevend rechtsonder (waar de WhatsApp-knop stond), altijd in beeld. */}
      <div className="fixed right-5 bottom-5 z-40 flex flex-col items-end gap-2 print:hidden">
        {state.status === "success" && (
          <span className="rounded-lg bg-background px-3 py-1.5 text-sm font-medium text-emerald-600 shadow-md">{state.message}</span>
        )}
        {state.status === "error" && (
          <span className="rounded-lg bg-background px-3 py-1.5 text-sm font-medium text-destructive shadow-md">{state.message}</span>
        )}
        <Button type="submit" size="lg" disabled={pending} className="h-12 rounded-full px-6 text-base shadow-lg">
          {pending ? "Opslaan…" : "Tarieven opslaan"}
        </Button>
      </div>
      <div className="h-16" aria-hidden />
    </form>
    </FactorContext.Provider>
  );
}
