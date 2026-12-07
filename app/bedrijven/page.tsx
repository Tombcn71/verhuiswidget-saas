import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BadgeEuro, Check, Clock, Keyboard, Monitor } from "lucide-react";
import { PlanDemoButton } from "@/app/_components/plan-demo-button";
import { LogoMark } from "@/app/_components/logo";
import { DemoSpeler } from "./demo-speler";

// Pagina voor bedrijven: klussen via de marketplace. De software staat op /software.
export const metadata: Metadata = {
  alternates: { canonical: "/bedrijven" },
  title: { absolute: "moverAI voor verhuizers: klussen in plaats van leads" },
  description: "Klanten boeken direct bij jou. Je betaalt alleen 10% over geboekte klussen.",
  openGraph: {
    title: "Klussen in plaats van leads",
    description: "Bekijk in 45 seconden hoe een klant bij jou boekt via moverAI.",
  },
};

const GROEN = "text-[#1f9d55]";

const STAPPEN = [
  { Icon: Clock, title: "Geen voorinspecties meer", text: "Dat scheelt personeelsuren en brandstof. Je mensen blijven aan het werk, in plaats van naar klanten te rijden die misschien niet boeken." },
  { Icon: BadgeEuro, title: "Niet meer betalen voor leads", text: "Nu betaal je offerteplatforms voor elke lead, ook als de klant voor een ander kiest. Bij ons betaal je alleen voor klussen die geboekt zijn." },
  { Icon: Keyboard, title: "Minder typewerk", text: "Geen meubels tellen of offertes uitwerken. Je prijs staat er meteen, en de factuur aan de klant maken wij automatisch." },
];

const PUNTEN = [
  "Je bepaalt zelf je tarieven",
  "Geen voorinspectie nodig",
  "Maximaal 5 verhuizers per stad",
  "Start in Den Haag en Rotterdam",
];

export default function ZakelijkPage() {
  return (
    <div className="flex min-h-full flex-col">
      <header className="border-b">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-1.5 text-lg font-bold tracking-tight">
            <LogoMark className={`mt-[-0.12em] h-[1.3em] w-[1.3em] shrink-0 ${GROEN}`} />
            <span>
              mover<span className={GROEN}>AI</span>
            </span>
          </Link>
          <nav className="flex items-center gap-2">
            <Link href="/inloggen" className="px-3 py-2 text-sm font-medium hover:text-[#1f9d55]">
              Inloggen
            </Link>
            <PlanDemoButton
              href={process.env.CALENDLY_URL ?? null}
              from="bedrijven header"
              className="rounded-xl bg-[#1f9d55] px-4 py-2 text-sm hover:bg-[#17803f]"
            >
              <span className="sm:hidden">Adviesgesprek</span>
              <span className="hidden sm:inline">Vrijblijvend adviesgesprek</span>
            </PlanDemoButton>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="bg-linear-to-b from-[#ecf8f1] to-background">
          <div className="mx-auto w-full max-w-3xl px-6 py-16 text-center sm:py-24">
            <p className="text-xs font-semibold tracking-[0.2em] text-[#1f9d55] uppercase">Voor verhuizers</p>
            <h1 className="mt-3 text-5xl font-bold tracking-tight sm:text-6xl">
              Klussen in plaats van <span className={GROEN}>leads.</span>
            </h1>
            <p className="mt-5 text-lg text-muted-foreground">
              Klanten boeken direct bij jou. Jij betaalt alleen 10% over geboekte klussen.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <DemoSpeler calendlyUrl={process.env.CALENDLY_URL ?? null} from="bedrijven kop" />
              <PlanDemoButton
                href={process.env.CALENDLY_URL ?? null}
                from="bedrijven knop"
                className="inline-flex h-14 items-center rounded-xl bg-[#1f9d55] px-6 text-lg hover:bg-[#17803f]"
              >
                Vrijblijvend adviesgesprek
              </PlanDemoButton>
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-6 py-16">
          <h2 className="text-center text-3xl font-bold tracking-tight">Zo werkt het</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {STAPPEN.map((s) => (
              <div key={s.title} className="rounded-2xl border bg-background p-6">
                <div className="flex items-center gap-3">
                  <span className="inline-flex rounded-xl bg-[#ecf8f1] p-2.5 text-[#1f9d55]">
                    <s.Icon className="size-5" />
                  </span>
                  <h3 className="text-lg font-bold">{s.title}</h3>
                </div>
                <p className="mt-3 text-muted-foreground">{s.text}</p>
              </div>
            ))}
          </div>

          <ul className="mx-auto mt-10 grid max-w-2xl gap-3 sm:grid-cols-2">
            {PUNTEN.map((p) => (
              <li key={p} className="flex items-center gap-2">
                <Check className="size-5 shrink-0 text-[#1f9d55]" /> {p}
              </li>
            ))}
          </ul>
        </section>

        <section className="mx-auto w-full max-w-6xl px-6 pb-16">
          <Link
            href="/software"
            className="flex flex-col gap-4 rounded-2xl border bg-slate-50 p-6 transition hover:border-[#1f9d55] sm:flex-row sm:items-center"
          >
            <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-white text-slate-700 ring-1 ring-border">
              <Monitor className="size-5" />
            </span>
            <span className="flex-1">
              <span className="block text-lg font-bold">Liever software voor je eigen website?</span>
              <span className="block text-muted-foreground">Je eigen klanten krijgen meteen een prijs, met jouw naam en tarieven.</span>
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-[#1f9d55]">
              Bekijk de software <ArrowRight className="size-4" />
            </span>
          </Link>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto w-full max-w-6xl px-6 py-8 text-sm text-muted-foreground">
          © {new Date().getFullYear()} moverAI
        </div>
      </footer>
    </div>
  );
}
