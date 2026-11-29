import type { Metadata } from "next";
import Link from "next/link";
import { SignUp } from "@clerk/nextjs";
import { Logo } from "@/app/_components/logo";
import { AUTH_BG, GreenTheme } from "@/app/_components/green-theme";
import { PLANS, normalizePlan } from "@/lib/plans";

export const metadata: Metadata = { title: "Account aanmaken" };

export default async function SignUpPage({
  params,
  searchParams,
}: PageProps<"/registreren/[[...rest]]">) {
  const [{ rest }, query] = await Promise.all([params, searchParams]);

  // Marketplace: verhuizers melden zich direct aan (zonder plankeuze) en worden
  // daarna door moverAI goedgekeurd. Met `?plan=` (softwareversie) blijft de plankeuze werken.
  void rest;
  const plan = typeof query.plan === "string" ? PLANS[normalizePlan(query.plan)] : null;
  const redirectUrl = plan ? `/kies-plan?plan=${plan.id}` : "/dashboard";

  return (
    <div className={`flex min-h-full flex-col items-center justify-center px-6 py-16 ${AUTH_BG}`}>
      <GreenTheme />
      <Link href="/" className="mb-8">
        <Logo />
      </Link>
      {plan && (
        <p className="mb-6 text-center text-sm text-muted-foreground">
          Je start met <strong>{plan.label}</strong>: 14 dagen gratis, geen betaalgegevens
          nodig.
        </p>
      )}
      <SignUp
        path="/registreren"
        signInUrl="/inloggen"
        forceRedirectUrl={redirectUrl}
        signInForceRedirectUrl={redirectUrl}
      />
    </div>
  );
}
