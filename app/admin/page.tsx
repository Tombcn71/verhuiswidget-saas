import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { MAX_REVIEWS, listProspects } from "@/lib/prospects";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { createAction } from "./actions";
import { FetchForm } from "./fetch-form";
import { StageBadge } from "./stage-badge";
import { WaButton } from "./wa-button";
import { whatsappOpening } from "./opening";

// Ophalen via Google bekijkt soms ook websites.
export const maxDuration = 300;

const WA_DAILY = 20;
const nlDay = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Amsterdam" });

export default async function CrmPage() {
  const all = await listProspects();
  const today = nlDay(new Date());
  const appedToday = all.filter((p) => p.whatsappSentAt && nlDay(p.whatsappSentAt) === today).length;
  // Afgevallen onderaan.
  const list = [...all].sort((a, b) => Number(a.stage === "afgevallen") - Number(b.stage === "afgevallen"));

  // Warm: reageerde, opende de demo of staat op "Gesprek".
  const warm = all.filter(
    (p) => !["klant", "afgevallen"].includes(p.stage) && (p.nextAction || p.whatsappRepliedAt || p.demoOpenedAt || p.stage === "gesprek"),
  );

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Verhuizers werven</h1>
        <p className="flex items-center gap-2 text-sm font-medium">
          <MessageCircle className="size-4 text-emerald-600" /> Vandaag geappt: {appedToday} / {WA_DAILY}
        </p>
      </div>

      {warm.length > 0 && (
        <Card className="border-amber-300 bg-amber-50/60 dark:bg-amber-500/10">
          <CardHeader>
            <CardTitle>Opvolgen ({warm.length})</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2">
            {warm.map((p) => (
              <Link key={p.id} href={`/admin/prospects/${p.id}`} className="rounded-lg border bg-background p-3 text-sm hover:border-primary">
                <span className="font-medium">{p.companyName}</span>
                <span className="block text-muted-foreground">
                  {p.demoOpenedAt ? "Demo geopend" : p.whatsappRepliedAt ? "Heeft gereageerd" : p.stage === "gesprek" ? "Gesprek" : "Opvolgen"}
                </span>
                {p.notes && <span className="mt-1 line-clamp-2 block">{p.notes}</span>}
              </Link>
            ))}
          </CardContent>
        </Card>
      )}

      <Card className="py-0">
        <CardContent className="divide-y px-0">
          {list.length === 0 && (
            <p className="py-10 text-center text-sm text-muted-foreground">Nog geen bedrijven.</p>
          )}
          {list.map((p) => (
            <div key={p.id} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/50">
              <Link href={`/admin/prospects/${p.id}`} className="min-w-0 flex-1">
                <span className="block truncate font-medium">{p.companyName}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {[p.city, p.reviewCount != null && `${p.reviewCount} reviews`].filter(Boolean).join(" · ")}
                </span>
              </Link>
              {(p.website || p.placeId) && (
                <a
                  href={p.website ?? `https://www.google.com/maps/place/?q=place_id:${p.placeId}`}
                  target="_blank"
                  rel="noopener"
                  className="shrink-0 text-sm text-primary underline"
                >
                  {p.website ? "Website" : "Google"}
                </a>
              )}
              <StageBadge stage={p.stage} />
              {p.stage === "nieuw" && p.whatsapp && /^\d{8,}$/.test(p.whatsapp) && (
                <WaButton id={p.id} number={p.whatsapp} text={whatsappOpening(p.contactName)} />
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Ophalen via Google</CardTitle>
          <CardDescription>
            Regio Den Haag en Rotterdam, hooguit {MAX_REVIEWS} reviews en bereikbaar via WhatsApp.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FetchForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Zelf toevoegen</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={createAction} className="grid gap-3 sm:grid-cols-2">
            <Input name="companyName" placeholder="Bedrijfsnaam *" required className="sm:col-span-2" />
            <Input name="whatsapp" placeholder="06-nummer" inputMode="tel" />
            <Input name="city" placeholder="Plaats" />
            <Input name="contactName" placeholder="Voornaam contactpersoon" />
            <Input name="notes" placeholder="Notitie, bijv. via Werkspot" />
            <Button type="submit" className="sm:col-span-2">
              Toevoegen
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
