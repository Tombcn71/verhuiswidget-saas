import type { Metadata } from "next";
import { requireAdminCompany } from "@/lib/current-company";
import { PageHeader } from "../page-header";
import { SettingsForm } from "./settings-form";
import { LogoUpload } from "./logo-upload";

export const metadata: Metadata = { title: "Bedrijf" };

export default async function SettingsPage() {
  const company = await requireAdminCompany();

  return (
    <>
      <PageHeader
        title="Bedrijf"
        description="Deze gegevens komen op je factuur. Prijzen stel je in bij Tarieven."
      />
      <LogoUpload companyId={company.id} logoUrl={company.logoUrl} />
      <SettingsForm company={company} />
    </>
  );
}
