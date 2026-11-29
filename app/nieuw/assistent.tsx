"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUp, Sparkles, X } from "lucide-react";

type Bericht = { van: "klant" | "assistent"; tekst: string };

const WELKOM: Bericht = {
  van: "assistent",
  tekst: "Hoi! Ik ben de assistent van moverAI. Stel gerust je vraag over je verhuizing.",
};

// Nog geen echte AI: een vast antwoord, met de weg naar de prijs.
const VOORLOPIG =
  "Goede vraag! De assistent wordt binnenkort aangesloten. Wil je meteen weten wat je verhuizing kost? Bereken dan je prijs, dat duurt maar een paar minuten.";

/**
 * Chatvenster van de assistent, als pop-up over de homepage: in het midden op desktop,
 * van onderen omhoog op een telefoon. Sluiten met het kruisje, Esc of ernaast klikken.
 */
export function Assistent({ open, startVraag, onClose }: { open: boolean; startVraag: string; onClose: () => void }) {
  const [berichten, setBerichten] = useState<Bericht[]>([WELKOM]);
  const [invoer, setInvoer] = useState("");
  const lijstRef = useRef<HTMLDivElement>(null);
  const verwerkt = useRef("");

  function stuur(tekst: string) {
    const t = tekst.trim();
    if (!t) return;
    setBerichten((b) => [...b, { van: "klant", tekst: t }, { van: "assistent", tekst: VOORLOPIG }]);
    setInvoer("");
  }

  // De vraag van de homepage meteen als eerste bericht.
  useEffect(() => {
    if (!open || !startVraag || verwerkt.current === startVraag) return;
    verwerkt.current = startVraag;
    const t = setTimeout(() => stuur(startVraag), 0);
    return () => clearTimeout(t);
  }, [open, startVraag]);

  useEffect(() => {
    lijstRef.current?.scrollTo({ top: lijstRef.current.scrollHeight, behavior: "smooth" });
  }, [berichten]);

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", esc);
      document.body.style.overflow = overflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label="moverAI-assistent">
      <button
        type="button"
        aria-label="Sluiten"
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/40 animate-in fade-in duration-200"
        style={{ backdropFilter: "blur(4px)" }}
      />
      <div className="relative flex h-[85dvh] w-full max-w-xl flex-col rounded-t-3xl bg-white text-slate-900 shadow-2xl animate-in slide-in-from-bottom-8 duration-300 sm:h-[38rem] sm:rounded-3xl">
        <div className="flex items-center gap-3 border-b px-5 py-4">
          <span className="flex size-10 items-center justify-center rounded-full bg-[#1f9d55] text-white">
            <Sparkles className="size-5" />
          </span>
          <div className="flex-1">
            <p className="font-bold">moverAI-assistent</p>
            <p className="flex items-center gap-1.5 text-xs text-slate-500">
              <span className="size-2 rounded-full bg-[#1f9d55]" /> Online
            </p>
          </div>
          <button type="button" aria-label="Sluiten" onClick={onClose} className="rounded-full p-2 hover:bg-slate-100">
            <X className="size-5" />
          </button>
        </div>

        <div ref={lijstRef} className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
          {berichten.map((b, i) => (
            <div key={i} className={b.van === "klant" ? "flex justify-end" : "flex justify-start"}>
              <p
                className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  b.van === "klant" ? "bg-slate-900 text-white" : "bg-[#ecf8f1]"
                }`}
              >
                {b.tekst}
              </p>
            </div>
          ))}
          {berichten.length > 1 && (
            <Link
              href="/verhuizen"
              className="ml-1 inline-flex items-center gap-1.5 rounded-full bg-[#1f9d55] px-4 py-2 text-sm font-semibold text-white hover:bg-[#17803f]"
            >
              Bereken je prijs <ArrowRight className="size-4" />
            </Link>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            stuur(invoer);
          }}
          className="border-t px-5 pt-3 pb-4"
        >
          <div className="flex items-center gap-2 rounded-2xl border border-[#1f9d55]/40 py-1.5 pr-1.5 pl-4">
            <input
              value={invoer}
              onChange={(e) => setInvoer(e.target.value)}
              placeholder="Stel je vraag…"
              maxLength={300}
              autoFocus
              className="flex-1 bg-transparent text-sm outline-none"
            />
            <button
              type="submit"
              aria-label="Vraag versturen"
              className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#1f9d55] text-white hover:bg-[#17803f]"
            >
              <ArrowUp className="size-4" />
            </button>
          </div>
          <p className="mt-2 text-center text-xs text-slate-500">De assistent kan fouten maken.</p>
        </form>
      </div>
    </div>
  );
}
