"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUp, Sparkles } from "lucide-react";
import { Assistent } from "./assistent";

const STEDEN = ["Amsterdam", "Rotterdam", "Den Haag", "Utrecht", "Eindhoven", "Groningen", "Tilburg", "Almere", "Breda", "Nijmegen", "Haarlem", "Arnhem"];

const VRAGEN = ["Moet er iemand komen kijken?", "Wat zit er in de prijs?", "Kan ik ook dozen bestellen?", "Hoe betaal ik?"];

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

/** Van → Naar met getypte voorbeeldsteden, en daaronder een vraagvakje voor de AI-assistent. */
export function RouteForm() {
  const [chatOpen, setChatOpen] = useState(false);
  const [vraag, setVraag] = useState("");
  const [startVraag, setStartVraag] = useState("");
  const openChat = (v: string) => {
    setStartVraag(v.trim());
    setVraag("");
    setChatOpen(true);
  };
  const vanVoorbeeld = useTyped(STEDEN, 2, 2);
  const naarVoorbeeld = useTyped(STEDEN, 1, 2);

  // Op desktop begint het pijl-knopje van de assistent precies waar "Bereken je prijs" begint.
  const rootRef = useRef<HTMLDivElement>(null);
  const grootRef = useRef<HTMLButtonElement>(null);
  const vraagRef = useRef<HTMLFormElement>(null);
  const knopRef = useRef<HTMLButtonElement>(null);
  const [vraagBreedte, setVraagBreedte] = useState<number | null>(null);
  useEffect(() => {
    const meet = () => {
      const root = rootRef.current, groot = grootRef.current, form = vraagRef.current, knop = knopRef.current;
      if (!root || !groot || !form || !knop) return;
      if (!window.matchMedia("(min-width: 640px)").matches) return setVraagBreedte(null);
      const staart = form.getBoundingClientRect().right - knop.getBoundingClientRect().left;
      setVraagBreedte(groot.getBoundingClientRect().left - root.getBoundingClientRect().left + staart);
    };
    meet();
    const ro = new ResizeObserver(meet);
    if (rootRef.current) ro.observe(rootRef.current);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={rootRef} className="mt-8">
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
          ref={grootRef}
          type="submit"
          className="inline-flex h-14 items-center justify-center gap-2 rounded-xl bg-[#1f9d55] px-6 text-lg font-semibold text-white transition hover:bg-[#17803f]"
        >
          Bereken je prijs <ArrowRight className="size-5" />
        </button>
      </form>

      {/* Vraagvakje voor de AI-assistent; nog niet aangesloten. */}
      <form
        ref={vraagRef}
        onSubmit={(e) => {
          e.preventDefault();
          openChat(vraag);
        }}
        style={vraagBreedte ? { minWidth: vraagBreedte } : undefined}
        className="mt-3 flex items-center gap-2 rounded-2xl border border-[#1f9d55]/40 bg-white py-2 pr-2 pl-4 sm:w-fit"
      >
        <Sparkles className="size-5 shrink-0 text-[#1f9d55]" />
        <input
          aria-label="Vraag het onze AI-assistent"
          value={vraag}
          onChange={(e) => setVraag(e.target.value)}
          placeholder="Stel je vraag aan onze slimme assistent"
          size={34}
          className="min-w-0 flex-1 bg-transparent text-sm outline-none sm:text-base"
        />
        <button
          ref={knopRef}
          type="submit"
          aria-label="Vraag versturen"
          className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#1f9d55] text-white hover:bg-[#17803f]"
        >
          <ArrowUp className="size-4" />
        </button>
      </form>
      <div className="mt-2 flex flex-wrap gap-2">
        {VRAGEN.slice(0, 3).map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => openChat(v)}
            className="rounded-full border px-3 py-1 text-xs text-muted-foreground hover:border-[#1f9d55] hover:text-foreground"
          >
            {v}
          </button>
        ))}
      </div>
      <Assistent open={chatOpen} startVraag={startVraag} onClose={() => setChatOpen(false)} />
    </div>
  );
}
