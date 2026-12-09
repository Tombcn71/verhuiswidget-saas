import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ensureDemoCompany } from "@/lib/companies";
import { loadProbeer, validProbeerSlug } from "@/lib/probeer-db";
import { GreenTheme } from "@/app/_components/green-theme";
import { Probeer } from "./probeer";

export const metadata: Metadata = {
  title: { absolute: "Probeer moverAI" },
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function ProbeerPage({ params }: { params: Promise<{ naam: string }> }) {
  const { naam } = await params;
  if (!validProbeerSlug(naam)) notFound();
  const [{ data, status }, demo] = await Promise.all([loadProbeer(naam), ensureDemoCompany()]);
  // Alleen de standaardtarieven naar de browser; geen ID's of gegevens van het demobedrijf.
  const tariffs = { ...demo, id: "", clerkOrgId: null, clerkUserId: "", email: "", stripeCustomerId: null, stripeSubscriptionId: null };
  return (
    <>
      <GreenTheme />
      <Probeer slug={naam} initial={data} status={status} tariffs={tariffs} />
    </>
  );
}
