import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { OrganizationList } from "@clerk/nextjs";
import { Logo } from "@/app/_components/logo";
import { AUTH_BG, GreenTheme } from "@/app/_components/green-theme";
import { ensureLegacyOrganization } from "@/lib/companies";
import { normalizePlan } from "@/lib/plans";
import { organisatieUitProbeer } from "@/lib/probeer-db";
import { Activeer } from "./activeer";

export const metadata: Metadata = { title: "Kies je bedrijf" };

/**
 * Landt hier wie ingelogd is zonder actieve organisatie: een bestaand bedrijf
 * kiezen, of een nieuw bedrijf (organisatie) aanmaken. `?plan=` van de
 * pricing-knop reist mee naar /kies-plan.
 */
export default async function OrganizationPage({ searchParams }: PageProps<"/organisatie">) {
  const { userId } = await auth();
  if (!userId) redirect("/inloggen");

  // Oude accounts: eerst hun bestaande bedrijf in een organisatie zetten.
  await ensureLegacyOrganization(userId);

  // Van de probeerpagina: organisatie met de al ingevulde bedrijfsnaam, zonder extra scherm.
  const orgId = await organisatieUitProbeer(userId);

  const { plan } = await searchParams;
  const next =
    typeof plan === "string" ? `/kies-plan?plan=${normalizePlan(plan)}` : "/dashboard";

  return (
    <div className={`flex min-h-full flex-col items-center justify-center px-6 py-16 ${AUTH_BG}`}>
      <GreenTheme />
      <Link href="/" className="mb-8">
        <Logo />
      </Link>
      {orgId ? (
        <Activeer organizationId={orgId} />
      ) : (
        // Geen uitnodigscherm direct na aanmaken: het plan (en dus het aantal
        // gebruikers) staat pas vast als het bedrijf in de app bestaat.
        <OrganizationList
          hidePersonal
          skipInvitationScreen
          afterSelectOrganizationUrl={next}
          afterCreateOrganizationUrl={next}
        />
      )}
    </div>
  );
}
