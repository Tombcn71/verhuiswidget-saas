import type { Metadata } from "next";
import Link from "next/link";
import { Download, Eye, FileText, Inbox, Lock } from "lucide-react";
import { requireCompany } from "@/lib/current-company";
import { LEAD_SOURCE_LABEL, listLeadsForCompany, normalizeLeadSource } from "@/lib/leads";
import { formatDate, formatEuroCents, formatDateTime } from "@/lib/format";
import { invoiceFromLead, listInvoiceLeads } from "@/lib/invoices";
import type { Company } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { isLeadLocked } from "@/lib/plans";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader } from "../page-header";
import { StatusBadge } from "../status-badge";

export const metadata: Metadata = { title: "Boekingen" };

const MAANDEN = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];

export default async function LeadsPage({
  searchParams,
}: PageProps<"/dashboard/leads">) {
  const company = await requireCompany();
  const { tab } = await searchParams;
  const facturen = tab === "facturen";

  return (
    <>
      <PageHeader
        title="Boekingen"
        description={facturen ? "De factuur van elke boeking, om te bekijken of te downloaden." : "Alle boekingen, nieuwste bovenaan."}
        action={
          // Tab via de URL (?tab=), zodat "Terug naar facturen" weer op dit tabblad uitkomt.
          <Tabs value={facturen ? "facturen" : "boekingen"}>
            <TabsList>
              <TabsTrigger value="boekingen" asChild>
                <Link href="/dashboard/leads">Boekingen</Link>
              </TabsTrigger>
              <TabsTrigger value="facturen" asChild>
                <Link href="/dashboard/leads?tab=facturen">Facturen</Link>
              </TabsTrigger>
            </TabsList>
          </Tabs>
        }
      />
      {facturen ? <InvoicesList company={company} /> : <BookingsList company={company} />}
    </>
  );
}

async function BookingsList({ company }: { company: Company }) {
  const leads = await listLeadsForCompany(company.id, 100);
  return (
    <>
      <Card className="py-0">
        <CardContent className="px-0">
          {leads.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-16 text-center text-sm text-muted-foreground">
              <Inbox className="size-8" />
              Nog geen boekingen.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-6">Klant</TableHead>
                  <TableHead className="hidden md:table-cell">Datum</TableHead>
                  <TableHead className="hidden sm:table-cell">Type</TableHead>
                  <TableHead className="hidden text-right lg:table-cell">Volume</TableHead>
                  <TableHead className="text-right">Bedrag</TableHead>
                  <TableHead className="pr-6 text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leads.map((lead) =>
                  isLeadLocked(company, lead) ? (
                    <TableRow key={lead.id} className="bg-muted/40">
                      <TableCell className="pl-6">
                        <Link
                          href="/dashboard/abonnement"
                          className="inline-flex items-center gap-1.5 font-medium text-muted-foreground hover:underline"
                        >
                          <Lock className="size-3.5" /> Nieuwe boeking
                        </Link>
                        <div className="text-xs text-muted-foreground">
                          Activeer een plan om te bekijken
                        </div>
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground md:table-cell">
                        {formatDateTime(lead.createdAt)}
                      </TableCell>
                      <TableCell className="hidden capitalize text-muted-foreground sm:table-cell">
                        {lead.moveType}
                      </TableCell>
                      <TableCell className="hidden text-right text-muted-foreground lg:table-cell">
                        —
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">—</TableCell>
                      <TableCell className="pr-6" />
                    </TableRow>
                  ) : (
                    <TableRow key={lead.id}>
                      <TableCell className="pl-6">
                        <Link
                          href={`/dashboard/leads/${lead.id}`}
                          className="font-medium hover:text-primary hover:underline"
                        >
                          {lead.customerName}
                        </Link>
                        <div className="text-xs text-muted-foreground">{lead.customerEmail}</div>
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground md:table-cell">
                        {formatDateTime(lead.createdAt)}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <span className="capitalize">{lead.moveType}</span>
                        <div className="text-xs text-muted-foreground">
                          {LEAD_SOURCE_LABEL[normalizeLeadSource(lead.source)]}
                        </div>
                      </TableCell>
                      <TableCell className="hidden text-right tabular-nums text-muted-foreground lg:table-cell">
                        {Number(lead.totalVolumeM3).toFixed(1)} m³
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {lead.totalCents > 0 ? formatEuroCents(lead.totalCents) : "Geen prijs"}
                      </TableCell>
                      <TableCell className="pr-6 text-right">
                        <StatusBadge status={lead.status} source={lead.source} />
                      </TableCell>
                    </TableRow>
                  ),
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  );
}

async function InvoicesList({ company }: { company: Company }) {
  const leads = await listInvoiceLeads(company.id);
  const rows = leads.flatMap((lead) => {
    const inv = invoiceFromLead(lead);
    return inv ? [{ id: lead.id, inv }] : [];
  });

  // Periodes voor "Alles downloaden": per maand en per jaar waarin facturen zijn.
  const maanden = new Map<string, string>();
  const jaren = new Set<string>();
  for (const { inv } of rows) {
    const d = new Date(inv.date);
    const jaar = String(d.getFullYear());
    maanden.set(`${jaar}-${String(d.getMonth() + 1).padStart(2, "0")}`, `${MAANDEN[d.getMonth()]} ${jaar}`);
    jaren.add(jaar);
  }

  if (rows.length === 0) {
    return (
      <Card className="py-0">
        <CardContent className="flex flex-col items-center gap-2 py-16 text-center text-sm text-muted-foreground">
          <FileText className="size-8" />
          Nog geen facturen. Bij elke boeking via moverAI komt hier de factuur.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <form action="/dashboard/facturen/zip" className="flex flex-wrap items-center gap-2">
        <select
          name="periode"
          aria-label="Periode"
          className="h-9 rounded-md border bg-background px-3 text-sm"
          defaultValue={maanden.keys().next().value}
        >
          {[...maanden].map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
          {[...jaren].map((jaar) => (
            <option key={jaar} value={jaar}>
              Heel {jaar}
            </option>
          ))}
        </select>
        <Button type="submit" variant="outline">
          <Download /> Alles downloaden
        </Button>
      </form>

      <Card className="py-0">
        <CardContent className="px-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-6">Factuur</TableHead>
                <TableHead className="hidden sm:table-cell">Datum</TableHead>
                <TableHead>Klant</TableHead>
                <TableHead className="text-right">Bedrag</TableHead>
                <TableHead className="pr-6 text-right" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(({ id, inv }) => (
                <TableRow key={id}>
                  <TableCell className="pl-6 font-medium tabular-nums">{inv.number}</TableCell>
                  <TableCell className="hidden text-muted-foreground sm:table-cell">{formatDate(inv.date)}</TableCell>
                  <TableCell>{inv.customer.name}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{formatEuroCents(inv.totalCents)}</TableCell>
                  <TableCell className="pr-6 text-right">
                    <div className="flex justify-end gap-1">
                      <Button asChild variant="ghost" size="sm">
                        <Link href={`/dashboard/facturen/${id}`}>
                          <Eye /> Bekijk
                        </Link>
                      </Button>
                      <Button asChild variant="ghost" size="sm">
                        <a href={`/dashboard/facturen/${id}/pdf`}>
                          <Download /> Download
                        </a>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
