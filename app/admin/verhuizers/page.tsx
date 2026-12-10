import type { Metadata } from "next";
import { desc, ne } from "drizzle-orm";
import { companies, db } from "@/lib/db";
import { DEMO_COMPANY_ID } from "@/lib/demo";
import { formatDate } from "@/lib/format";
import { profileGaps } from "@/lib/profile-check";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { setMarkt } from "./actions";

export const metadata: Metadata = { title: "Verhuizers" };
export const dynamic = "force-dynamic";

/** Aangemelde bedrijven; moverAI bepaalt wie in de prijsvergelijking staat. */
export default async function AdminMoversPage() {
  const rows = await db
    .select()
    .from(companies)
    .where(ne(companies.id, DEMO_COMPANY_ID))
    .orderBy(desc(companies.markt), desc(companies.createdAt))
    .limit(500);
  const live = rows.filter((c) => c.markt).length;

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Verhuizers</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {live} in de vergelijking. Nieuwe aanmeldingen staan er pas in als jij ze goedkeurt.
        </p>
      </div>
      <Card className="py-0">
        <CardContent className="px-0">
          {rows.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">Nog geen aanmeldingen.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-6">Bedrijf</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead className="hidden md:table-cell">Vestiging</TableHead>
                  <TableHead className="hidden sm:table-cell">Aangemeld</TableHead>
                  <TableHead className="pr-6 text-right">Vergelijking</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="pl-6 font-medium">
                      {c.name}
                      {profileGaps(c).length > 0 ? (
                        <span className="mt-0.5 block text-xs font-normal text-amber-700">
                          Ontbreekt: {profileGaps(c).map((g) => g.label.replace(/ \(.*\)/, "")).join(", ")}
                        </span>
                      ) : (
                        <span className="mt-0.5 block text-xs font-normal text-brand-700">Alles ingevuld</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <a href={`mailto:${c.email}`} className="text-primary underline">
                        {c.email}
                      </a>
                      {c.phone && (
                        <a href={`tel:${c.phone}`} className="block text-xs text-muted-foreground">
                          {c.phone}
                        </a>
                      )}
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground md:table-cell">{c.baseAddress || "—"}</TableCell>
                    <TableCell className="hidden text-muted-foreground sm:table-cell">{formatDate(c.createdAt)}</TableCell>
                    <TableCell className="pr-6">
                      <form action={setMarkt} className="flex items-center justify-end gap-2">
                        <input type="hidden" name="companyId" value={c.id} />
                        {c.markt ? (
                          <>
                            <Badge variant="outline" className="border-brand-100 bg-brand-50 text-brand-700">
                              Erin
                            </Badge>
                            <Button type="submit" name="markt" value="0" size="sm" variant="outline">
                              Uit vergelijking
                            </Button>
                          </>
                        ) : (
                          <Button type="submit" name="markt" value="1" size="sm">
                            Goedkeuren
                          </Button>
                        )}
                      </form>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  );
}
