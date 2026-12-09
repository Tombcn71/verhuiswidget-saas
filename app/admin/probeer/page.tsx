import type { Metadata } from "next";
import { desc } from "drizzle-orm";
import { db, onboardings } from "@/lib/db";
import { appUrl } from "@/lib/app-url";
import { formatDateTime } from "@/lib/format";
import { cleanProbeerData } from "@/lib/probeer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { CopyBlock } from "@/app/_components/copy-block";
import { maakProbeerLink } from "./actions";

export const metadata: Metadata = { title: "Probeerlinks" };
export const dynamic = "force-dynamic";

/** Links naar /probeer/<naam>: wie er mee bezig is en wie zich heeft aangemeld. */
export default async function AdminProbeerPage() {
  const rows = await db.select().from(onboardings).orderBy(desc(onboardings.updatedAt)).limit(300);
  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Probeerlinks</h1>
        <p className="mt-1 text-sm text-muted-foreground">Vul een bedrijfsnaam in, kopieer de link en stuur hem door.</p>
      </div>
      <form action={maakProbeerLink} className="mb-6 flex gap-2">
        <Input name="name" placeholder="Bedrijfsnaam, bijvoorbeeld Jansen Verhuizingen" required maxLength={80} />
        <Button type="submit">Maak link</Button>
      </form>
      <Card className="py-0">
        <CardContent className="divide-y px-0">
          {rows.length === 0 && <p className="py-12 text-center text-sm text-muted-foreground">Nog geen links.</p>}
          {rows.map((r) => {
            const d = cleanProbeerData(r.data);
            return (
              <div key={r.slug} className="space-y-2 px-6 py-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{d.name || r.slug}</span>
                  {d.plaats && <span className="text-sm text-muted-foreground">{d.plaats}</span>}
                  {r.status === "aangemeld" ? (
                    <Badge className="bg-brand-50 text-brand-700">Aangemeld</Badge>
                  ) : (
                    <Badge variant="outline">Bezig · {d.rooms.length} van 5 kamers</Badge>
                  )}
                  <span className="ml-auto text-xs text-muted-foreground">{formatDateTime(r.updatedAt)}</span>
                </div>
                <CopyBlock code={`${appUrl()}/probeer/${r.slug}`} />
              </div>
            );
          })}
        </CardContent>
      </Card>
    </>
  );
}
