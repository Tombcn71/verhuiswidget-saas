import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { MAX_REVIEWS, listProspects } from "@/lib/prospects";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { createAction } from "./actions";
import { FetchForm } from "./fetch-form";
import { StageBadge } from "./stage-badge";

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

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Verhuizers werven</h1>
        <p className="flex items-center gap-2 text-sm font-medium">
          <MessageCircle className="size-4 text-emerald-600" /> Vandaag geappt: {appedToday} / {WA_DAILY}
        </p>
      </div>

      <Card className="py-0">
        <CardContent className="divide-y px-0">
          {list.length === 0 && (
            <p className="py-10 text-center text-sm text-muted-foreground">Nog geen bedrijven.</p>
          )}
          {list.map((p) => (
            <Link
              key={p.id}
              href={`/admin/prospects/${p.id}`}
              className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-muted/50"
            >
              <span className="min-w-0">
                <span className="block truncate font-medium">{p.companyName}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {[p.city, p.reviewCount != null && `${p.reviewCount} reviews`].filter(Boolean).join(" · ")}
                </span>
              </span>
              <StageBadge stage={p.stage} />
            </Link>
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
