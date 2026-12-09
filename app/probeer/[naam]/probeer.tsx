"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { SignUp } from "@clerk/nextjs";
import { upload } from "@vercel/blob/client";
import { Check, Plus, Star, Upload } from "lucide-react";
import { calculatePrice } from "@/lib/pricing";
import type { Company } from "@/lib/db";
import {
  itemKey,
  PROBEER_EXTRAS,
  PROBEER_ROOMS,
  probeerInventory,
  qtyOf,
  type ProbeerData,
} from "@/lib/probeer";
import { isValidPhone } from "@/lib/phone";
import { PriceLevel } from "@/app/dashboard/tarieven/tariff-form";
import { Logo } from "@/app/_components/logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { meldAan, saveDraft } from "./actions";

const euro = (cents: number) =>
  (cents / 100).toLocaleString("nl-NL", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const uren = (h: number) => String(Math.round(h * 2) / 2).replace(".", ",");

const NO_OPTIONS = { packing: false, assembly: false, boxes: false, storageMonths: 0 };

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
  const [activeRoom, setActiveRoom] = useState(initial.rooms[0] ?? "");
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

  const room = PROBEER_ROOMS.find((r) => r.id === activeRoom && data.rooms.includes(r.id)) ?? null;
  const toggleRoom = (id: string) => {
    if (data.rooms.includes(id)) {
      const rest = data.rooms.filter((r) => r !== id);
      patch({ rooms: rest });
      if (activeRoom === id) setActiveRoom(rest[rest.length - 1] ?? "");
    } else {
      patch({ rooms: [...data.rooms, id] });
      setActiveRoom(id);
    }
  };
  const flip = (key: string, on: number) => patch({ qty: { ...data.qty, [key]: on ? 0 : 1 } });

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
    { key: "mij", name: data.name || "Jouw bedrijf", cents: result.totalCents, rating: "4,8", count: 24, voorbeeld: false, logo: logoPreview ?? data.logoUrl },
    { key: "b", name: "Voorbeeld Transport", cents: Math.round(result.totalCents * 1.14), rating: "4,9", count: 63, voorbeeld: true },
  ].sort((a, b) => a.cents - b.cents);

  const phoneOk = isValidPhone(data.phone);

  return (
    <div className="min-h-full bg-slate-50 px-4 pb-28 pt-6">
      <style>{`@keyframes probeer-pop{from{opacity:0;transform:translate(-50%,-50%) scale(.6)}to{opacity:1;transform:translate(-50%,-50%) scale(1)}}`}</style>
      <div className="mx-auto w-full max-w-md space-y-4">
        <div className="flex items-center justify-between">
          <Logo />
          <span className="text-xs text-muted-foreground">{saved ? "Bewaard aan deze link" : " "}</span>
        </div>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Probeer moverAI</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Vul je bedrijf in, stel je prijzen in en zie wat een klant bij jou betaalt. Alles wordt vanzelf bewaard aan deze link, dus je kunt stoppen en later verder.
          </p>
        </div>

        {status === "aangemeld" && (
          <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
            Je bent aangemeld. <Link href="/inloggen" className="font-semibold underline">Log in</Link> om verder te gaan.
          </p>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Je bedrijf</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-1.5">
              <Label htmlFor="name">Bedrijfsnaam</Label>
              <Input id="name" value={data.name} onChange={(e) => patch({ name: e.target.value })} autoComplete="organization" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="plaats">Plaats</Label>
              <Input id="plaats" value={data.plaats} onChange={(e) => patch({ plaats: e.target.value })} autoComplete="address-level2" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="phone">06-nummer</Label>
              <Input id="phone" type="tel" inputMode="tel" placeholder="06 12345678" value={data.phone} onChange={(e) => patch({ phone: e.target.value })} autoComplete="tel" />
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
            </div>
          </CardContent>
        </Card>

        <PriceLevel pct={data.pct} setPct={(n) => patch({ pct: n })} prijzen={voorbeelden} />

        <Card>
          <CardHeader>
            <CardTitle>Test met een woning</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Tik de kamers aan die je hebt. Je ziet wat moverAI herkent. Tik op een label om een spul weg te halen.
            </p>
            <div className="grid grid-cols-2 gap-2">
              {PROBEER_ROOMS.map((r) => {
                const on = data.rooms.includes(r.id);
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => (on && activeRoom !== r.id ? setActiveRoom(r.id) : toggleRoom(r.id))}
                    className={`flex items-center justify-between rounded-xl border-2 px-3 py-3 text-left text-sm font-semibold ${on ? "border-emerald-600 bg-emerald-50 text-emerald-900" : "border-slate-200 bg-white text-slate-700"} ${activeRoom === r.id ? "ring-2 ring-emerald-600/30" : ""}`}
                  >
                    {r.label}
                    {on ? <Check className="size-4 text-emerald-600" /> : <Plus className="size-4 text-slate-400" />}
                  </button>
                );
              })}
            </div>

            {room && (
              <div key={room.id} className="space-y-2">
                <div className="relative overflow-hidden rounded-xl bg-slate-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={room.photo} alt={room.label} className="block w-full" />
                  {room.items.map((it, i) => {
                    if (it.x === undefined || it.y === undefined) return null;
                    const key = itemKey(room.id, it.id);
                    const q = qtyOf(data, key);
                    return (
                      <button
                        type="button"
                        key={it.id}
                        onClick={() => flip(key, q)}
                        className={`absolute whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-semibold text-white shadow ${q > 0 ? "bg-emerald-600/95" : "bg-slate-600/80 line-through"}`}
                        style={{
                          left: `${Math.min(80, Math.max(20, it.x))}%`,
                          top: `${it.y}%`,
                          opacity: 0,
                          transform: "translate(-50%,-50%)",
                          animation: `probeer-pop .4s ease-out ${0.4 + i * 0.45}s forwards`,
                        }}
                      >
                        {q > 1 ? `${q}× ` : ""}{it.name}
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap gap-2">
                  {room.items
                    .filter((it) => it.x === undefined)
                    .map((it) => {
                      const key = itemKey(room.id, it.id);
                      const q = qtyOf(data, key);
                      return (
                        <button
                          type="button"
                          key={it.id}
                          onClick={() => flip(key, q)}
                          className={`rounded-full border px-3 py-1 text-xs font-medium ${q > 0 ? "border-emerald-600 bg-emerald-50 text-emerald-900" : "border-slate-200 text-slate-400 line-through"}`}
                        >
                          {it.name}
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            {data.rooms.length > 0 && (
              <div>
                <p className="mb-2 text-sm font-semibold">Nog iets erbij?</p>
                <div className="flex flex-wrap gap-2">
                  {PROBEER_EXTRAS.map((ex) => {
                    const key = itemKey("extra", ex.id);
                    const on = (data.qty[key] ?? 0) > 0;
                    return (
                      <button
                        type="button"
                        key={ex.id}
                        onClick={() => patch({ qty: { ...data.qty, [key]: on ? 0 : 1 } })}
                        className={`rounded-full border px-3 py-1.5 text-xs font-medium ${on ? "border-emerald-600 bg-emerald-50 text-emerald-900" : "border-slate-200 bg-white text-slate-600"}`}
                      >
                        {on ? "✓ " : "+ "}{ex.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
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
                <div key={k.key} className={`flex items-center gap-3 rounded-2xl border-2 p-3 ${mij ? "border-emerald-600 bg-emerald-50/40" : "border-slate-200 opacity-70"}`}>
                  {mij && k.logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={k.logo} alt="" className="size-12 shrink-0 rounded-lg border bg-white object-contain" />
                  ) : (
                    <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-lg font-bold text-slate-500">
                      {(k.name[0] ?? "?").toUpperCase()}
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{k.name}</span>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                      <Star className="size-3.5 fill-amber-400 text-amber-400" />
                      <span className="font-semibold text-slate-900">{k.rating}</span>
                      <span>({k.count}){mij || k.voorbeeld ? " · voorbeeld" : ""}</span>
                    </span>
                  </span>
                  <span className="text-lg font-bold tabular-nums">{euro(k.cents)}</span>
                </div>
              );
            })}
          </CardContent>
        </Card>

        {!showSignUp ? (
          <div className="space-y-2">
            {error && <p className="text-center text-sm text-destructive">{error}</p>}
            <Button size="lg" className="h-12 w-full text-base" disabled={busy || !data.name.trim() || !phoneOk} onClick={aanmelden}>
              {busy ? "Even geduld…" : "Zet me op moverAI"}
            </Button>
            {(!data.name.trim() || !phoneOk) && (
              <p className="text-center text-xs text-muted-foreground">Vul eerst je bedrijfsnaam en 06-nummer in.</p>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <p className="text-center text-sm text-muted-foreground">
              Kies je wachtwoord en je kunt meteen inloggen. Je staat bij klanten zodra moverAI je heeft goedgekeurd.
            </p>
            <SignUp routing="hash" forceRedirectUrl="/dashboard" signInForceRedirectUrl="/dashboard" />
          </div>
        )}
      </div>
      <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-slate-900 px-4 py-3 text-white">
        <div className="mx-auto flex max-w-md items-center justify-between gap-3">
          {data.rooms.length === 0 ? (
            <p className="text-sm text-slate-300">Tik hierboven je eerste kamer aan</p>
          ) : (
            <>
              <span className="text-2xl font-bold tabular-nums">{euro(result.totalCents)}</span>
              {planning && (
                <span className="text-right text-xs text-slate-300">
                  {String(result.totalVolumeM3).replace(".", ",")} m³ · {uren(planning.hours)} uur
                  <br />
                  {planning.movers ?? planning.moversPerVan} man · {planning.vans} {planning.vans === 1 ? "wagen" : "wagens"}
                </span>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
