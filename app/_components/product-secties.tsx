import { WebsiteVisual } from "./website-visual";
import { LinkVisual } from "./link-visual";
import { SpotVisual } from "./spot-visual";

// De drie manieren om moverAI te gebruiken, als secties op de softwarepagina (zoals bij kozijnsoftware).
const SECTIES = [
  {
    id: "website",
    label: "Op je website",
    title: "Offertes via je website, ook 's avonds en in het weekend.",
    intro:
      "Een knop op je eigen site opent moverAI in jouw huisstijl. Je bezoeker maakt een paar foto's per kamer en heeft binnen een minuut jouw offerte.",
    visual: <WebsiteVisual />,
    steps: [
      "Plak één regel code in je website, of stuur hem naar je webbouwer.",
      "Je bezoeker maakt foto's per kamer. De AI telt de inboedel en de m³.",
      "Je bezoeker krijgt jouw offerte, jij de aanvraag met foto's en inventarislijst.",
    ],
  },
  {
    id: "link",
    label: "Link versturen",
    title: "Aanvraag via een platform, telefoon of WhatsApp? Stuur een linkje.",
    intro:
      "Tik het e-mailadres in of stuur het via WhatsApp. Je klant scant zijn kamers met zijn telefoon en heeft binnen een minuut jouw offerte.",
    visual: <LinkVisual />,
    steps: [
      "Aanvraag binnen via een offerteplatform, de telefoon of WhatsApp.",
      "Eén klik: het bericht met de link staat al klaar.",
      "Je klant maakt foto's en krijgt jouw offerte. Boekt hij niet, dan volgt na 2 dagen vanzelf een herinnering.",
    ],
  },
  {
    id: "locatie",
    label: "Op locatie",
    title: "Bij de klant of een groot pand? Scan ter plekke.",
    intro:
      "Open moverAI op je telefoon, fotografeer elke ruimte en zie de m³ oplopen. De offerte is klaar voordat je weer in de wagen zit.",
    visual: <SpotVisual />,
    steps: [
      "Open moverAI in de browser op je telefoon.",
      "Loop door het pand en fotografeer elke ruimte.",
      "Offerte ter plekke, met jouw tarieven en een inventarislijst voor je ploeg.",
    ],
  },
];

export function ProductSecties() {
  return (
    <>
      {SECTIES.map((s, i) => (
        <section key={s.id} id={s.id} className={`scroll-mt-20 border-t border-border py-20 ${i % 2 ? "" : "bg-muted"}`}>
          <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-6 lg:grid-cols-2">
            <div className={i % 2 ? "lg:order-2" : ""}>
              <p className="text-xs font-semibold tracking-[0.2em] text-brand-600 uppercase">{s.label}</p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight">{s.title}</h2>
              <p className="mt-4 text-lg text-muted-foreground">{s.intro}</p>
              <ol className="mt-6 space-y-3">
                {s.steps.map((t, n) => (
                  <li key={t} className="flex gap-3">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-semibold text-white">
                      {n + 1}
                    </span>
                    <span className="pt-0.5">{t}</span>
                  </li>
                ))}
              </ol>
            </div>
            <div className="min-w-0">{s.visual}</div>
          </div>
        </section>
      ))}
    </>
  );
}
