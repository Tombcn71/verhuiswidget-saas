import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { SignOutButton } from "@clerk/nextjs";
import { Camera, CalendarCheck, Clock } from "lucide-react";
import handImage from "@/public/hand-groen.jpg";
import stelSleutel from "@/public/stel-sleutel.jpg";
import stelDozen from "@/public/stel-dozen.jpg";
import stelBanner from "@/public/stel-banner.jpg";
import { LogoMark } from "@/app/_components/logo";
import { CardStack } from "./nieuw/card-stack";
import { TextSlider } from "./nieuw/text-slider";
import { RouteForm } from "./nieuw/route-form";

// Homepage voor klanten (marketplace). De pagina voor bedrijven staat op /bedrijven.
export const metadata: Metadata = {
  alternates: { canonical: "/" },
  title: { absolute: "moverAI: de nieuwe manier van verhuizen" },
  description: "Een paar foto's, meteen je prijs, en je boekt direct.",
};

// Frisgroen voor de klantensite; de software voor verhuizers blijft blauw.
const GROEN = "text-[#1f9d55]";

const PUNTEN = [
  { Icon: Clock, title: "Geen dagen wachten", text: "Normaal wacht je dagen op offertes, de een na de ander. Hier zie je meteen je prijs." },
  { Icon: Camera, title: "Een paar foto's", text: "Geen voorinspectie en geen afspraken. Je maakt zelf een paar foto's." },
  { Icon: CalendarCheck, title: "Meteen boeken", text: "Vergelijk verhuizers en boek direct." },
];

export default async function HomePage() {
  const { userId } = await auth();
  const signedIn = !!userId;

  return (
    <div className="flex min-h-full flex-col">
      <header className="border-b">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-6">
          <span className="flex items-center gap-1.5 text-lg font-bold tracking-tight">
            <LogoMark className={`mt-[-0.12em] h-[1.3em] w-[1.3em] shrink-0 ${GROEN}`} />
            <span>
              mover<span className={GROEN}>AI</span>
            </span>
          </span>
          <nav className="flex items-center gap-1 sm:gap-2">
            {signedIn ? (
              <>
                <Link href="/dashboard" className="px-2 py-2 text-sm font-medium hover:text-[#1f9d55]">
                  Dashboard
                </Link>
                <SignOutButton redirectUrl="/">
                  <button
                    type="button"
                    className="rounded-full border border-slate-300 px-4 py-2 text-sm font-medium hover:border-[#1f9d55] hover:text-[#1f9d55]"
                  >
                    Uitloggen
                  </button>
                </SignOutButton>
              </>
            ) : (
              <Link
                href="/bedrijven"
                className="rounded-xl bg-[#1f9d55] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#17803f]"
              >
                Voor bedrijven
              </Link>
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="bg-linear-to-b from-[#ecf8f1] to-background">
          <div className="mx-auto grid w-full max-w-6xl grid-cols-[minmax(0,1fr)] items-center gap-12 px-6 py-12 sm:py-20 lg:grid-cols-2 lg:gap-16">
            <div>
              <h1 className="text-5xl font-bold tracking-tight sm:text-6xl">
                De nieuwe manier van <span className={GROEN}>verhuizen.</span>
              </h1>
              <p className="mt-5 text-lg text-muted-foreground">
                Niet wachten op offertes, geen huisbezoek meer nodig.
                <br />
                Een paar foto&apos;s, meteen je prijs, en je boekt direct.
              </p>

              <RouteForm />
            </div>

            <CardStack
              cards={[
                {
                  src: handImage,
                  alt: "Telefoon maakt een foto van een woonkamer; moverAI herkent de meubels.",
                },
                { src: stelSleutel, alt: "Blij stel met de sleutel van hun nieuwe huis." },
                { src: stelDozen, alt: "Stel ontspannen tussen de verhuisdozen." },
              ]}
            />
          </div>
        </section>

        <section className="border-t">
          <div className="mx-auto w-full max-w-4xl px-6 pt-14">
            <TextSlider
              slides={[
                { top: "Maak een paar foto's;", accent: "de AI analyseert je inboedel en berekent meteen je prijs." },
                { top: "Je verhuizing geregeld in minuten,", accent: "in plaats van dagen." },
                { top: "Geen huisbezoek vooraf meer nodig:", accent: "dat scheelt een rit én CO₂-uitstoot." },
              ]}
            />
          </div>
          {/* Brede foto met tekst, daaronder de drie voordelen als kaarten. */}
          <div className="mx-auto w-full max-w-6xl px-6 pt-14 pb-16">
            <div className="relative overflow-hidden rounded-3xl">
              <Image
                src={stelBanner}
                alt="Stel tussen de verhuisdozen in hun nieuwe huis."
                placeholder="blur"
                sizes="(min-width: 1152px) 72rem, 100vw"
                className="h-[26rem] w-full object-cover sm:h-[30rem]"
              />
              <div className="absolute inset-0 bg-linear-to-r from-slate-900/80 via-slate-900/45 to-transparent" />
              <div className="absolute inset-0 flex max-w-lg flex-col justify-center p-8 text-white sm:p-12">
                <p className="text-xs font-semibold tracking-[0.2em] uppercase text-white/80">Waarom moverAI</p>
                <h2 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">Verhuizen, opnieuw uitgevonden.</h2>
                <p className="mt-4 text-lg text-white/90">
                  Geen eindeloze telefoontjes, niemand die eerst komt kijken en geen offertes waar je dagen op wacht. Een paar foto&apos;s en je verhuizing is geregeld.
                </p>
              </div>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              {PUNTEN.map((p) => (
                <div key={p.title} className="rounded-2xl border bg-background p-6">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex rounded-xl bg-[#ecf8f1] p-2.5 text-[#1f9d55]">
                      <p.Icon className="size-5" />
                    </span>
                    <h3 className="text-lg font-bold">{p.title}</h3>
                  </div>
                  <p className="mt-3 text-muted-foreground">{p.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-6 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} moverAI · De nieuwe manier van verhuizen</p>
          <nav className="flex flex-wrap gap-x-5 gap-y-2">
            <Link href="/bedrijven" className="hover:text-foreground">
              Voor bedrijven
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
