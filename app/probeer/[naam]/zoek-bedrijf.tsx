"use client";

import { useRef, useState } from "react";
import { Search } from "lucide-react";
import type { BusinessDetails, BusinessSuggestion } from "@/lib/places";
import { kiesBedrijf, zoekBedrijf } from "./actions";

/** Typ de bedrijfsnaam, tik je bedrijf aan en de gegevens van Google staan ingevuld. */
export function ZoekBedrijf({ onKies }: { onKies: (placeId: string, d: BusinessDetails) => void }) {
  const [q, setQ] = useState("");
  const [list, setList] = useState<BusinessSuggestion[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef("");
  const session = useRef("");

  function type(value: string) {
    setQ(value);
    latest.current = value;
    clearTimeout(timer.current);
    if (value.trim().length < 3) return setList([]);
    session.current ||= crypto.randomUUID();
    timer.current = setTimeout(async () => {
      const res = await zoekBedrijf(value, session.current).catch(() => []);
      if (latest.current === value) setList(res);
    }, 250);
  }

  async function kies(s: BusinessSuggestion) {
    clearTimeout(timer.current);
    latest.current = "";
    setList([]);
    setQ(s.name);
    const d = await kiesBedrijf(s.placeId, session.current).catch(() => null);
    session.current = "";
    if (d) onKies(s.placeId, d);
  }

  return (
    <div className="grid gap-1.5">
      {/* Zelfde stijl als het zoekvak op de homepage. */}
      <label className="flex items-center gap-3 rounded-2xl border bg-white px-4 py-3 shadow-md focus-within:border-[#1f9d55]">
        <Search className="size-5 shrink-0 text-[#1f9d55]" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold tracking-wide text-slate-700 uppercase">Zoek je verhuisbedrijf</span>
          <input id="zoek" className="w-full bg-transparent text-lg outline-none" placeholder="Naam en plaats" value={q} onChange={(e) => type(e.target.value)} autoComplete="off" />
        </span>
      </label>
      {list.length > 0 && (
        <ul className="divide-y overflow-hidden rounded-xl border bg-white">
          {list.map((s) => (
            <li key={s.placeId}>
              <button type="button" onClick={() => void kies(s)} className="block w-full px-3 py-2.5 text-left hover:bg-slate-50">
                <span className="block text-sm font-semibold">{s.name}</span>
                <span className="block text-xs text-slate-700">{s.detail}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-slate-700">Niet gevonden? Vul het hieronder zelf in.</p>
    </div>
  );
}
