import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { companies, db, leads } from "@/lib/db";
import { commissionCents } from "@/lib/markt";
import { formatDate, formatEuroCents } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { sendCommissionInvoiceNow } from "./actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata: Metadata = { title: "Boekingen" };
export const dynamic = "force-dynamic";

type Status = "gepland" | "gedaan" | "geannuleerd";

function statusOf(status: string, moveDate: string | null, today: string): Status {
  if (status === "verloren") return "geannuleerd";
  if (status === "gewonnen" || (moveDate && moveDate < today)) return "gedaan";
  return "gepland";
}

const BADGE: Record<Status, string> = {
  gepland: "bg-brand-50 text-brand-700 border-brand-100",
  gedaan: "bg-slate-100 text-slate-700 border-slate-200",
  geannuleerd: "bg-red-50 text-red-700 border-red-100",
};

/** Alle marketplace-boekingen van alle verhuizers, met de commissie van moverAI. */
export default async function AdminBookingsPage() {
  const rows = await db
    .select({ lead: leads, companyName: companies.name })
    .from(leads)
    .innerJoin(companies, eq(leads.companyId, companies.id))
    .where(eq(leads.source, "markt"))
    .orderBy(desc(leads.createdAt))
    .limit(500);

  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Amsterdam" });
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const items = rows.map(({ lead, companyName }) => ({
    lead,
    companyName,
    status: statusOf(lead.status, lead.moveDate, today),
    commission: commissionCents(lead.totalCents),
  }));
  const thisMonth = items.filter((i) => i.lead.createdAt >= monthStart && i.status !== "geannuleerd");
  const sum = (list: typeof items, f: (i: (typeof items)[number]) => number) => list.reduce((s, i) => s + f(i), 0);

  const kpis = [
    { label: "Boekingen deze maand", value: String(thisMonth.length) },
    { label: "Omzet verhuizers deze maand", value: formatEuroCents(sum(thisMonth, (i) => i.lead.totalCents)) },
    { label: "Commissie deze maand", value: formatEuroCents(sum(thisMonth, (i) => i.commission)) },
    { label: "Gepland", value: String(items.filter((i) => i.status === "gepland").length) },
  ];

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Boekingen</h1>
        <p className="mt-1 text-sm text-muted-foreground">Alle boekingen via de marketplace, met jouw commissie (10%).</p>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {kpis.map((k) => (
          <Card key={k.label} className="gap-2">
            <CardHeader>
              <CardTitle className="text-sm font-medium text-muted-foreground">{k.label}</CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-semibold tabular-nums">{k.value}</CardContent>
          </Card>
        ))}
      </div>

      <Card className="py-0">
        <CardContent className="px-0">
          {items.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">Nog geen boekingen.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-6">Verhuisdatum</TableHead>
                  <TableHead>Klant</TableHead>
                  <TableHead>Verhuizer</TableHead>
                  <TableHead className="text-right">Bedrag</TableHead>
                  <TableHead className="text-right">Commissie</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="pr-6">Factuur aan verhuizer</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map(({ lead, companyName, status, commission }) => (
                  <TableRow key={lead.id}>
                    <TableCell className="pl-6">
                      {lead.moveDate ? formatDate(lead.moveDate) : "In overleg"}
                      <span className="block text-xs text-muted-foreground">geboekt {formatDate(lead.createdAt)}</span>
                    </TableCell>
                    <TableCell>
                      <span className="font-medium">{lead.customerName}</span>
                      <a href={`mailto:${lead.customerEmail}`} className="block text-xs text-muted-foreground">
                        {lead.customerEmail}
                      </a>
                    </TableCell>
                    <TableCell>{companyName}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatEuroCents(lead.totalCents)}</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {status === "geannuleerd" ? "—" : formatEuroCents(commission)}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={BADGE[status]}>
                        {status}
                      </Badge>
                    </TableCell>
                    <TableCell className="pr-6">
                      {lead.commissionInvoiceNumber ? (
                        <a href={`/admin/boekingen/${lead.id}/factuur`} className="text-primary underline">
                          {lead.commissionInvoiceNumber}
                        </a>
                      ) : status === "geannuleerd" ? (
                        "—"
                      ) : (
                        <form action={sendCommissionInvoiceNow} className="flex items-center gap-2">
                          <input type="hidden" name="leadId" value={lead.id} />
                          <span className="text-xs text-muted-foreground">op verhuisdag</span>
                          <Button type="submit" size="sm" variant="outline">
                            Nu versturen
                          </Button>
                        </form>
                      )}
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
