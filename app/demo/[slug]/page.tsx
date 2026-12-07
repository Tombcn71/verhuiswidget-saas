import type { Metadata } from "next";
import { headers } from "next/headers";
import { DemoSpeler } from "@/app/bedrijven/demo-speler";
import { isAdminViewer } from "@/lib/admin";
import { getProspectBySlug } from "@/lib/prospects";
import { handleDemoOpened } from "@/lib/prospect-mails";

export const dynamic = "force-dynamic";

// Linkvoorbeelden (WhatsApp, Facebook, Slack…) en crawlers halen de pagina ook op;
// dat is niet de verhuizer zelf, dus niet als "geopend" tellen.
const PREVIEW_BOT = /whatsapp|facebookexternalhit|facebot|telegrambot|slackbot|twitterbot|linkedinbot|discordbot|skypeuripreview|bot\b|crawler|spider|preview/i;

export const metadata: Metadata = {
  title: { absolute: "moverAI: bekijk de demo" },
  description: "Bekijk hoe een klant bij jou boekt via moverAI.",
  robots: { index: false },
  openGraph: {
    title: "Klussen in plaats van leads",
    description: "Bekijk hoe een klant bij jou boekt via moverAI.",
    images: [{ url: "/demo/moverai-demo-og.jpg", width: 1200, height: 630 }],
  },
};

/**
 * Persoonlijke demolink uit het CRM: de video voor verhuizers. Openen wordt
 * bijgehouden (niet als je zelf beheerder bent).
 */
export default async function ProspectDemoPage({ params }: PageProps<"/demo/[slug]">) {
  const { slug } = await params;
  const p = await getProspectBySlug(slug);
  const ua = (await headers()).get("user-agent") ?? "";
  if (p && !PREVIEW_BOT.test(ua) && !(await isAdminViewer())) await handleDemoOpened(p.slug);

  return (
    <div className="min-h-dvh bg-black">
      <DemoSpeler calendlyUrl={process.env.CALENDLY_URL ?? null} from="crm-link" startOpen sluitNaar="/bedrijven" />
    </div>
  );
}
