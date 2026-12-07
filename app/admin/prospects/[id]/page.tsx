import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { STAGES, demoLinkFor, getProspect } from "@/lib/prospects";
import { formatDateTime } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { deleteAction, updateAction } from "../../actions";
import { StageBadge } from "../../stage-badge";
import { WhatsappMessages } from "./whatsapp-card";

/** Openingsbericht voor WhatsApp. Zonder contactnaam begint het met "Hoi,". */
const whatsappOpening = (naam: string | null) =>
  `Hoi${naam?.trim() ? ` ${naam.trim()}` : ""}, ik zag jullie op Google voor verhuizingen in regio Den Haag/Rotterdam. Ik run moverAI: klanten maken een paar foto's van hun inboedel, onze AI berekent direct de m³ en prijs, en ze boeken meteen een verhuizer. Geen huisbezoeken of offerte-gedoe dus. Zoek voor komende maand nog 3 betrouwbare teams in regio 070/010 om klussen aan door te zetten. Kost niks om erop te staan. Mag ik je een korte demo sturen?`;

function Field({ label, name, defaultValue }: { label: string; name: string; defaultValue?: string | null }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} defaultValue={defaultValue ?? ""} />
    </div>
  );
}

export default async function ProspectPage({ params }: PageProps<"/admin/prospects/[id]">) {
  const { id } = await params;
  const p = await getProspect(id);
  if (!p) notFound();
  // Nummer bekend: WhatsApp direct openen; "ja" = alleen een chat op hun website.
  const waNumber = p.whatsapp && /^\d{8,}$/.test(p.whatsapp) ? p.whatsapp : null;

  const messages = [
    { title: "1. Opening", text: whatsappOpening(p.contactName), kind: "opening" as const },
    { title: "2. Bij ja", text: `Top! Hier is hij: ${demoLinkFor(p)}`, kind: "demo" as const },
    p.demoOpenedAt
      ? { title: "3. Gekeken, geen reactie", text: "Hoi, wat vond je ervan? Zal ik je er even over bellen?" }
      : { title: "3. Nog niet gekeken", text: "Hoi, is het nog gelukt om de demo te bekijken?" },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Button asChild variant="ghost" size="sm" className="-ml-2 text-muted-foreground">
        <Link href="/admin">
          <ArrowLeft /> Terug
        </Link>
      </Button>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{p.companyName}</h1>
        <StageBadge stage={p.stage} />
      </div>
      <p className="text-sm text-muted-foreground">
        {p.demoOpenedAt ? `👀 Demolink geopend: ${formatDateTime(p.demoOpenedAt)}` : "Demolink nog niet geopend."}
        {p.rating != null && ` · ${p.rating.toLocaleString("nl-NL")}★ (${p.reviewCount ?? 0} reviews)`}
        {p.placeId && (
          <>
            {" · "}
            <a
              href={`https://www.google.com/maps/place/?q=place_id:${p.placeId}`}
              target="_blank"
              rel="noopener"
              className="text-primary underline"
            >
              Google Maps
            </a>
          </>
        )}
      </p>

      <Card>
        <CardHeader>
          <CardTitle>WhatsApp</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <WhatsappMessages id={p.id} waNumber={waNumber} messages={messages} replied={!!p.whatsappRepliedAt} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Gegevens</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={updateAction} className="grid gap-4 sm:grid-cols-2">
            <input type="hidden" name="id" value={p.id} />
            <div className="grid gap-1.5">
              <Label htmlFor="stage">Status</Label>
              <select id="stage" name="stage" defaultValue={p.stage} className="h-9 rounded-md border bg-background px-3 text-sm">
                {STAGES.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <Field label="Bedrijfsnaam" name="companyName" defaultValue={p.companyName} />
            <Field label="06-nummer (WhatsApp)" name="whatsapp" defaultValue={p.whatsapp} />
            <Field label="Voornaam contactpersoon" name="contactName" defaultValue={p.contactName} />
            <Field label="Plaats" name="city" defaultValue={p.city} />
            <div className="grid gap-1.5 sm:col-span-2">
              <Label htmlFor="notes">Notities</Label>
              <Textarea id="notes" name="notes" rows={4} defaultValue={p.notes ?? ""} />
            </div>
            <Button type="submit" className="sm:col-span-2">
              Opslaan
            </Button>
          </form>
        </CardContent>
      </Card>

      <form action={deleteAction}>
        <input type="hidden" name="id" value={p.id} />
        <Button type="submit" variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive">
          Verwijderen
        </Button>
      </form>
    </div>
  );
}
