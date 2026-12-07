"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, Phone, Play, X } from "lucide-react";
import Link from "next/link";
import { track } from "@vercel/analytics";
import { LogoMark } from "@/app/_components/logo";

const VIDEO = "/demo/moverai-demo.mp4";

/**
 * "Bekijk de demo": speelt de demo schermvullend af. Na afloop: "Ik wil meer weten",
 * dat een kort gesprek met Tom laat inplannen (Calendly), zonder door te klikken.
 */
export function DemoSpeler({
  calendlyUrl,
  from,
  startOpen = false,
  sluitNaar,
}: {
  calendlyUrl: string | null;
  from: string;
  /** Losse demopagina: meteen schermvullend, met een tik om te starten (geluid op een telefoon). */
  startOpen?: boolean;
  /** Waar het kruisje heen gaat als de demo de hele pagina is. */
  sluitNaar?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(startOpen);
  const [wacht, setWacht] = useState(startOpen);
  const [slot, setSlot] = useState(false);
  const [agenda, setAgenda] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && sluit();
    document.addEventListener("keydown", esc);
    const oud = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", esc);
      document.body.style.overflow = oud;
    };
  }, [open]);

  function sluit() {
    setOpen(false);
    if (sluitNaar) router.push(sluitNaar);
  }

  function start() {
    setSlot(false);
    setAgenda(false);
    setOpen(true);
    track("Demo afspelen", { from });
  }

  return (
    <>
      {!startOpen && <button
        type="button"
        onClick={start}
        className="inline-flex h-14 items-center justify-center gap-3 rounded-xl border-2 border-[#1f9d55] bg-white px-6 text-lg font-semibold text-[#1f9d55] transition hover:bg-[#ecf8f1]"
      >
        <span className="flex size-8 items-center justify-center rounded-full bg-[#1f9d55] text-white">
          <Play className="size-4 translate-x-px fill-current" aria-hidden="true" />
        </span>
        Bekijk de demo
      </button>}

      {open && (
        <div className="fixed inset-0 z-[100] flex flex-col bg-black" role="dialog" aria-modal="true" aria-label="Demo">
          <button
            type="button"
            onClick={sluit}
            aria-label="Sluiten"
            className={`absolute top-3 right-3 z-20 flex size-10 items-center justify-center rounded-full backdrop-blur ${agenda ? "bg-slate-100 text-slate-900 hover:bg-slate-200" : "bg-white/15 text-white hover:bg-white/25"}`}
          >
            <X className="size-5" />
          </button>
          <div className="flex min-h-0 flex-1 items-center justify-center">
            <video
              ref={videoRef}
              src={VIDEO}
              poster={startOpen ? "/demo/moverai-demo-omslag.jpg" : "/demo/moverai-demo.jpg"}
              autoPlay={!startOpen}
              controls={!slot && !wacht}
              playsInline
              preload="auto"
              onTimeUpdate={(e) => {
                // De overlay komt 5 seconden voor het einde; daaronder loopt de muziek nog door.
                const v = e.currentTarget;
                if (!slot && v.duration > 6 && v.duration - v.currentTime < 5) {
                  setSlot(true);
                  track("Demo uitgekeken", { from });
                }
              }}
              onEnded={() => setSlot(true)}
              className="max-h-full max-w-full"
            />
          </div>

          {wacht && (
            <button
              type="button"
              aria-label="Bekijk de demo"
              onClick={() => {
                setWacht(false);
                videoRef.current?.play();
                track("Demo afspelen", { from });
              }}
              className="absolute inset-0 z-10 flex items-center justify-center bg-black/30"
            >
              <span className="flex size-20 items-center justify-center rounded-full bg-[#1f9d55] text-white shadow-xl">
                <Play className="size-9 translate-x-0.5 fill-current" />
              </span>
            </button>
          )}

          {slot && !agenda && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-6 bg-slate-950/80 px-6 text-center text-white backdrop-blur-sm">
              <p className="max-w-md text-3xl font-bold text-balance sm:text-4xl">
                Jij rijdt alleen nog naar <span className="text-[#4ade80]">klussen</span>, niet naar leads.
              </p>
              <button
                type="button"
                onClick={() => {
                  setAgenda(true);
                  track("Demo inplannen", { from });
                }}
                className="rounded-xl bg-[#1f9d55] px-7 py-4 text-lg font-semibold text-white transition hover:bg-[#17803f]"
              >
                Ik wil meer weten
              </button>
              <button
                type="button"
                onClick={() => {
                  setSlot(false);
                  videoRef.current?.play();
                }}
                className="text-sm text-white/70 underline"
              >
                Nog een keer kijken
              </button>
            </div>
          )}

          {/* De agenda wordt al tijdens de demo onzichtbaar geladen, zodat hij er direct staat na de klik. */}
          <div
            className={agenda ? "absolute inset-0 z-10 overflow-y-auto bg-slate-50 text-slate-900" : "pointer-events-none absolute inset-0 overflow-hidden opacity-0"}
            aria-hidden={!agenda}
          >
            <AgendaKaart calendlyUrl={calendlyUrl} from={from} />
          </div>
        </div>
      )}
    </>
  );
}

/** Foto, uitleg en agenda: het scherm na de demo en achter de knoppen voor een adviesgesprek. */
function AgendaKaart({ calendlyUrl, from }: { calendlyUrl: string | null; from: string }) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8">
      <div className="overflow-hidden rounded-2xl border-2 border-[#1f9d55]/30 bg-white shadow-lg">
        <div className="flex justify-center border-b py-6">
          <span className="flex items-center gap-1.5 text-lg font-bold tracking-tight">
            <LogoMark className="mt-[-0.12em] h-[1.3em] w-[1.3em] shrink-0 text-[#1f9d55]" />
            <span>mover<span className="text-[#1f9d55]">AI</span></span>
          </span>
        </div>
        <div className="flex flex-col items-center px-5 pt-8 pb-4 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/tom.jpg" alt="Tom" className="size-24 rounded-full object-cover ring-4 ring-[#1f9d55]/10" />
          <p className="mt-3 font-semibold text-slate-500">Tom</p>
          <p className="mt-1 text-2xl font-bold sm:text-3xl">Kennismaking van 10 minuten</p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 font-semibold text-slate-500">
            <span className="inline-flex items-center gap-2"><Clock className="size-5" aria-hidden="true" /> 10 min</span>
            <span className="inline-flex items-center gap-2"><Phone className="size-5" aria-hidden="true" /> Telefoongesprek</span>
          </div>
          <p className="mt-5 w-full max-w-md text-left text-slate-700">
            In 10 minuten vertel ik hoe je op moverAI komt, hoe je je prijzen instelt en wanneer we starten in jouw stad.
            Dit kan ook &apos;s avonds en in het weekend.
          </p>
        </div>
        {calendlyUrl ? (
          <div className="border-t px-2 pt-6">
            <p className="text-center text-xl font-bold">Kies een datum en tijd</p>
            <CalendlyInline url={calendlyUrl} from={from} />
          </div>
        ) : (
          <p className="border-t py-6 text-center">
            <Link href="/registreren" className="font-semibold text-[#1f9d55] underline">Meld je aan</Link>
          </p>
        )}
      </div>
    </div>
  );
}

const OPEN_AGENDA = "open-agenda";

/** Knop die het agendascherm van de pagina opent (zet <AgendaScherm> één keer op die pagina). */
export function AgendaKnop({ from, className, children }: { from: string; className?: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={() => {
        track("Demo inplannen", { from });
        window.dispatchEvent(new Event(OPEN_AGENDA));
      }}
      className={className}
    >
      {children}
    </button>
  );
}

/** Schermvullende agenda. Laadt meteen onzichtbaar mee, zodat hij er direct staat na de klik. */
export function AgendaScherm({ calendlyUrl, from }: { calendlyUrl: string | null; from: string }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const toon = () => setOpen(true);
    window.addEventListener(OPEN_AGENDA, toon);
    return () => window.removeEventListener(OPEN_AGENDA, toon);
  }, []);

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", esc);
    const oud = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", esc);
      document.body.style.overflow = oud;
    };
  }, [open]);

  return (
    <div
      className={open ? "fixed inset-0 z-[100] bg-slate-50 text-slate-900" : "pointer-events-none fixed inset-0 -z-10 overflow-hidden opacity-0"}
      role="dialog"
      aria-label="Adviesgesprek plannen"
      inert={!open}
    >
      <div className="h-full overflow-y-auto">
        <AgendaKaart calendlyUrl={calendlyUrl} from={from} />
      </div>
      <button
        type="button"
        onClick={() => setOpen(false)}
        aria-label="Sluiten"
        className="absolute top-3 right-3 flex size-10 items-center justify-center rounded-full bg-slate-100 text-slate-900 hover:bg-slate-200"
      >
        <X className="size-5" />
      </button>
    </div>
  );
}

/** Calendly direct in de pagina, zonder doorklikken. */
function CalendlyInline({ url, from }: { url: string; from: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    type CalendlyApi = { initInlineWidget: (o: { url?: string; parentElement: HTMLElement }) => void };
    const init = () => {
      if (!el.childElementCount) (window as unknown as { Calendly?: CalendlyApi }).Calendly?.initInlineWidget({ url: el.dataset.url, parentElement: el });
    };
    const src = "https://assets.calendly.com/assets/external/widget.js";
    if (!document.querySelector(`script[src="${src}"]`)) {
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.onload = init;
      document.body.appendChild(s);
    } else {
      init();
      document.querySelector(`script[src="${src}"]`)?.addEventListener("load", init);
    }
    const op = (e: MessageEvent) => {
      if (e.origin === "https://calendly.com" && e.data?.event === "calendly.event_scheduled") track("Gesprek gepland", { from });
    };
    window.addEventListener("message", op);
    return () => window.removeEventListener("message", op);
  }, [from]);

  const sep = url.includes("?") ? "&" : "?";
  return (
    <div
      ref={ref}
      data-url={`${url}${sep}hide_event_type_details=1&hide_gdpr_banner=1&primary_color=1f9d55`}
      style={{ minWidth: 320, height: 700 }}
      className="w-full"
    />
  );
}
