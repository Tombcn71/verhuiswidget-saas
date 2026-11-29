import type { Metadata } from "next";
import { OrganizationProfile } from "@clerk/nextjs";
import { requireCompany } from "@/lib/current-company";
import { PageHeader } from "../page-header";

export const metadata: Metadata = { title: "Team" };

/** Collega's uitnodigen en beheren (Clerk-organisatie). */
export default async function TeamPage() {
  await requireCompany();
  return (
    <>
      <PageHeader
        title="Team"
        description="Nodig collega's uit en beheer wie toegang heeft. Admins beheren tarieven en bedrijfsgegevens; leden zien de boekingen."
      />
      <OrganizationProfile
        routing="hash"
        appearance={{
          elements: {
            rootBox: "w-full",
            cardBox: "w-full max-w-none rounded-xl border shadow-none",
          },
        }}
      />
    </>
  );
}
