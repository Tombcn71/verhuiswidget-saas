import type { Metadata } from "next";
import { DemoSpeler } from "@/app/bedrijven/demo-speler";

export const metadata: Metadata = {
  alternates: { canonical: "/demo" },
  title: { absolute: "moverAI: bekijk de demo" },
  description: "Bekijk in 40 seconden hoe een klant bij jou boekt via moverAI.",
  openGraph: {
    title: "Klussen in plaats van leads",
    images: [{ url: "/demo/moverai-demo-og.jpg", width: 1200, height: 630 }],
    description: "Bekijk in 40 seconden hoe een klant bij jou boekt via moverAI.",
  },
};

/** Losse demolink om te delen: de video meteen schermvullend. Het kruisje gaat naar /bedrijven. */
export default function DemoPage() {
  return (
    <div className="min-h-dvh bg-black">
      <DemoSpeler calendlyUrl={process.env.CALENDLY_URL ?? null} from="demo-link" startOpen sluitNaar="/bedrijven" />
    </div>
  );
}
