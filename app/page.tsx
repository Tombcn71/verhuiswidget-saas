import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Rocket } from "lucide-react";
import { auth } from "@clerk/nextjs/server";
import { SignOutButton } from "@clerk/nextjs";
import handImage from "@/public/hand-groen.jpg";
import stelSleutel from "@/public/stel-sleutel.jpg";
import stelDozen from "@/public/stel-dozen.jpg";
import stelBanner from "@/public/stel-banner.jpg";
import tomImage from "@/public/tom.jpg";
import { AgendaKnop, AgendaScherm } from "@/app/bedrijven/demo-speler";
import { LogoMark } from "@/app/_components/logo";
import { CardStack } from "./nieuw/card-stack";
import { TextSlider } from "./nieuw/text-slider";

// Homepage voor klanten (marketplace). De pagina voor bedrijven staat op /bedrijven.
export const metadata: Metadata = {
  alternates: { canonical: "/" },
  title: { absolute: "moverAI: de nieuwe manier van verhuizen" },
  description: "Een paar foto's, meteen je prijs, en je boekt direct.",
};

// Frisgroen voor de klantensite; de software voor verhuizers blijft blauw.
const GROEN = "text-[#1f9d55]";

const RESULTATEN = [
  "Direct minder CO₂-uitstoot door minder taxatieritten",
  "Geen dagen wachten, maar binnen 5 minuten boeken",
  "Minder kosten voor verhuizers, dus een eerlijkere prijs voor jou",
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
              <p className="ai-glans relative mb-5 inline-flex items-center gap-2 overflow-hidden rounded-xl bg-[#1f9d55] px-5 py-2.5 text-sm font-semibold text-white sm:text-base">
                <Rocket className="size-4 shrink-0 sm:size-5" aria-hidden="true" />
                Binnenkort in Den Haag en Rotterdam
              </p>
              <h1 className="text-5xl font-bold tracking-tight sm:text-6xl">
                De nieuwe manier van <span className={GROEN}>verhuizen.</span>
              </h1>
              <p className="mt-5 text-lg text-muted-foreground">
                Niet wachten op offertes, geen huisbezoek meer nodig.
                <br />
                Een paar foto&apos;s, meteen je prijs, en je boekt direct.
              </p>

              <p className="mt-8 text-lg font-medium">
                Ben je verhuizer?{" "}
                <Link href="/bedrijven" className={`font-semibold underline ${GROEN}`}>
                  Doe vanaf de start mee
                </Link>
              </p>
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
          {/* Brede foto met tekst, daaronder de missie en de oprichter. */}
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
                  Minder onnodige ritten voor verhuizers, minder uitstoot voor het milieu en een eerlijkere prijs voor jou.
                </p>
              </div>
            </div>

            <article className="mx-auto mt-14 max-w-2xl space-y-5 text-lg text-muted-foreground">
              <p className={`text-xs font-semibold tracking-[0.2em] uppercase ${GROEN}`}>Onze missie</p>
              <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                Tienduizenden onnodige autoritten schrappen.
              </h2>
              <p>
                Elk jaar verhuizen ruim 1,75 miljoen Nederlanders (CBS), waaronder circa 200.000 huishoudens met een
                verhuisbedrijf. Vaak rijden verhuizers eerst langs om de inboedel op te nemen — wie drie offertes vraagt,
                laat drie busjes voorrijden terwijl er maar één de klus krijgt. Dat levert tienduizenden onnodige ritten
                en tonnen vermijdbare CO₂-uitstoot op, nog vóór de eerste verhuisdoos wordt getild.
              </p>
              <p>
                Met moverAI is dat vooraf rijden verleden tijd. Je maakt een paar foto&apos;s, de AI berekent het volume
                in m³ en koppelt direct prijzen van verhuizers.
              </p>
              <ul className="space-y-3 text-foreground">
                {RESULTATEN.map((r) => (
                  <li key={r} className="flex gap-3">
                    <span className={GROEN}>→</span>
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
              <p>
                Verduurzamen begint niet pas bij de elektrische verhuiswagen, maar bij het schrappen van ritten die
                helemaal niet gereden hoeven te worden.
              </p>
              <p>
                Ben je verhuizer en wil je aanvragen zonder vooraf op pad te hoeven?{" "}
                <Link href="/bedrijven" className={`font-semibold underline ${GROEN}`}>
                  Bekijk de pagina voor bedrijven
                </Link>
                .
              </p>
            </article>

            <figure className="mx-auto mt-12 flex max-w-3xl flex-col items-center gap-6 border-t pt-10 text-center sm:flex-row sm:gap-6 sm:text-left">
              <Image src={tomImage} alt="Tom, oprichter van moverAI" sizes="7rem" className="size-28 shrink-0 rounded-full object-cover shadow-lg" />
              <div className="sm:pt-8">
                <blockquote className="text-lg leading-relaxed">
                  &ldquo;Ik ben Tom, oprichter van moverAI. Verduurzamen begint bij het schrappen van ritten die helemaal
                  niet gereden hoeven te worden.&rdquo;
                </blockquote>
                <AgendaKnop
                  from="home tom"
                  className="mt-4 rounded-full bg-[#1f9d55] px-6 py-3 font-semibold text-white shadow-sm transition hover:bg-[#17803f]"
                >
                  Plan een adviesgesprek
                </AgendaKnop>
              </div>
            </figure>
          </div>
        </section>
      </main>

      <AgendaScherm calendlyUrl={process.env.CALENDLY_URL ?? null} from="home agenda" />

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
