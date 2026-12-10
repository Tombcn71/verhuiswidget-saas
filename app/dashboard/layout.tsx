import { OrganizationSwitcher, UserButton } from "@clerk/nextjs";
import { isOrgAdmin, requireCompany } from "@/lib/current-company";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Separator } from "@/components/ui/separator";
import { AppSidebar } from "./app-sidebar";
import { GreenTheme } from "@/app/_components/green-theme";
import { ThemeToggle } from "@/components/theme";
import { profileGaps } from "@/lib/profile-check";

/** Dashboard van de verhuizer (marketplace): geen abonnement, proef of scanlimiet. */
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const company = await requireCompany();
  const admin = await isOrgAdmin();

  return (
    <TooltipProvider>
      {/* Marketplace-groen (zoals de homepage) voor het hele dashboard, ook pop-ups en het mobiele menu. */}
      <GreenTheme />
      <SidebarProvider>
        <AppSidebar admin={admin} inMarkt={company.markt} />
        <SidebarInset className="bg-muted/40">
          <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-background px-4">
            <SidebarTrigger className="-ml-1" />
            <Separator orientation="vertical" className="mr-1 h-4!" />
            <div className="ml-auto flex items-center gap-3">
              <OrganizationSwitcher
                hidePersonal
                skipInvitationScreen
                afterSelectOrganizationUrl="/dashboard"
                afterCreateOrganizationUrl="/dashboard"
                organizationProfileMode="navigation"
                organizationProfileUrl="/dashboard/team"
              />
              <ThemeToggle />
              <UserButton />
            </div>
          </header>

          <main className="mx-auto w-full max-w-6xl flex-1 p-4 md:p-8">
            {!company.markt && (
              <div className="mb-6 rounded-lg border border-brand-100 bg-brand-50 px-4 py-3 text-sm text-brand-700">
                {profileGaps(company).length > 0
                  ? "Je aanmelding wordt bekeken. We nemen contact met je op. Vul alvast je tarieven en bedrijfsgegevens in."
                  : "Alles is ingevuld. Je aanmelding wordt bekeken, we nemen contact met je op."}
              </div>
            )}
            {children}
          </main>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}
