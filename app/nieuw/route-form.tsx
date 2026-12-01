"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Sparkles } from "lucide-react";

const STEDEN = ["Amsterdam", "Rotterdam", "Den Haag", "Utrecht", "Eindhoven", "Groningen", "Tilburg", "Almere", "Breda", "Nijmegen", "Haarlem", "Arnhem"];

/** Getypte voorbeelden in een leeg veld: typen, even laten staan, wissen, volgende. */
function useTyped(lijst: string[], start: number, stapje = 1) {
  const [tekst, setTekst] = useState("");
  useEffect(() => {
    const stil = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let i = start, n = 0, wissen = false;
    let id: ReturnType<typeof setTimeout>;
    const stap = () => {
      const woord = lijst[i % lijst.length];
      if (stil) return setTekst(woord);
      if (!wissen) {
        n++;
        setTekst(woord.slice(0, n));
        if (n === woord.length) { wissen = true; id = setTimeout(stap, 1800); return; }
        id = setTimeout(stap, 80);
      } else {
        n--;
        setTekst(woord.slice(0, n));
        if (n === 0) { wissen = false; i += stapje; id = setTimeout(stap, 300); return; }
        id = setTimeout(stap, 40);
      }
    };
    id = setTimeout(stap, 400 + start * 250);
    return () => clearTimeout(id);
  }, [lijst, start, stapje]);
  return tekst;
}

/** Van → Naar met getypte voorbeeldsteden en de AI-knop "Bereken je prijs". */
export function RouteForm() {
  const vanVoorbeeld = useTyped(STEDEN, 2, 2);
  const naarVoorbeeld = useTyped(STEDEN, 1, 2);

  return (
    <div className="mt-8">
      <form
        action="/verhuizen"
        className="flex flex-col gap-2 rounded-2xl border bg-background p-2 shadow-sm sm:flex-row sm:items-center"
      >
        <label className="flex-1 px-3 py-1.5">
          <span className="block text-xs font-semibold tracking-wide text-muted-foreground uppercase">Van</span>
          <input name="van" placeholder={vanVoorbeeld} className="w-full bg-transparent text-lg outline-none" />
        </label>
        <ArrowRight aria-hidden="true" className="mx-1 hidden size-5 shrink-0 text-muted-foreground sm:block" />
        <label className="flex-1 border-t px-3 py-1.5 sm:border-t-0">
          <span className="block text-xs font-semibold tracking-wide text-muted-foreground uppercase">Naar</span>
          <input name="naar" placeholder={naarVoorbeeld} className="w-full bg-transparent text-lg outline-none" />
        </label>
        <button
          type="submit"
          className="ai-glans relative inline-flex h-14 items-center justify-center gap-2 overflow-hidden rounded-xl bg-[#1f9d55] px-6 text-lg font-semibold text-white transition hover:bg-[#17803f]"
        >
          <Sparkles className="size-5" aria-hidden="true" />
          Bereken je prijs <ArrowRight className="size-5" />
        </button>
      </form>
    </div>
  );
}
