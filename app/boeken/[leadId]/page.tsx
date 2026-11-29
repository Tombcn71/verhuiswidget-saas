import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Check, Download } from "lucide-react";
import { getCompanyById } from "@/lib/companies";
import { getLeadForBooking } from "@/lib/leads";
import { invoiceFromLead } from "@/lib/invoices";
import { InvoiceView, invoiceColor } from "@/app/dashboard/_invoice/invoice-view";
import { formatDate, formatDateTime, formatEuroCents } from "@/lib/format";
import { confirmBooking } from "./actions";
import { DemoBooking } from "./demo-booking";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Boeking bevestigen", robots: { index: false } };

/**
 * Bevestigingspagina achter de knop "Ja, ik wil boeken" in de offerte-mail en
 * de widget. In de huisstijl van de verhuizer (white-label).
 */
export default async function BookingPage({
  params,
  searchParams,
}: PageProps<"/boeken/[leadId]">) {
  const [{ leadId }, query] = await Promise.all([params, searchParams]);
  // Demo-offerte: geen lead, gegevens in de URL (zie lib/demo#demoBookingUrl).
  if (leadId === "demo") return <DemoBooking query={query} />;
  const { t } = query;
  const token = typeof t === "string" ? t : "";
  const lead = await getLeadForBooking(leadId, token);
  if (!lead) notFound();
  const company = await getCompanyById(lead.companyId);
  if (!company) notFound();

  // Marketplace-boeking: de klant ziet zijn boeking met de factuur om te downloaden.
  const invoice = invoiceFromLead(lead);
  if (invoice) {
    return (
      <div className="min-h-dvh bg-slate-50 px-4 py-10">
        <div className="mx-auto max-w-3xl">
          <div className="mb-6 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <Check className="size-7" />
            </div>
            <h1 className="mt-4 text-2xl font-bold tracking-tight">Je verhuizing is geboekt</h1>
            <p className="mt-2 text-slate-600">
              Bij {company.name}
              {lead.moveDate ? ` op ${formatDate(lead.moveDate)}` : ""}. Je betaalt op de verhuisdag, als alles klaar is.
            </p>
            <a
              href={`/boeken/${lead.id}/factuur?t=${encodeURIComponent(token)}`}
              className="mt-5 inline-flex items-center gap-2 rounded-full px-6 py-3 font-semibold text-white shadow-md transition hover:brightness-95"
              style={{ background: invoiceColor(company.primaryColor) }}
            >
              <Download className="size-4" /> Download factuur
            </a>
          </div>
          <InvoiceView seller={company} invoice={invoice} forCustomer />
        </div>
      </div>
    );
  }

  const what = lead.moveType === "ontruiming" ? "ontruiming" : "verhuizing";
  const accepted = lead.acceptedAt !== null || lead.status === "gewonnen";
  const closed = lead.status === "verloren";

  return (
    <div
      className="flex min-h-dvh items-start justify-center bg-slate-50 px-4 py-10 sm:items-center"
      style={{ "--accent": company.primaryColor } as React.CSSProperties}
    >
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl ring-1 ring-slate-200 sm:p-8">
        <div className="flex justify-center">
          <p className="text-lg font-bold">{company.name}</p>
        </div>

        {closed ? (
          <div className="mt-8 text-center">
            <h1 className="text-2xl font-bold tracking-tight">Deze offerte is verlopen</h1>
            <p className="mt-2 text-slate-600">
              Neem contact op met {company.name} voor een nieuwe offerte
              {company.phone ? ` (${company.phone})` : ""}.
            </p>
          </div>
        ) : accepted ? (
          <div className="mt-8 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <Check className="size-7" />
            </div>
            <h1 className="mt-4 text-2xl font-bold tracking-tight">Bedankt, {lead.customerName}!</h1>
            <p className="mt-2 text-slate-600">
              {company.name} heeft je boeking ontvangen
              {lead.acceptedAt ? ` (${formatDateTime(lead.acceptedAt)})` : ""} en neemt contact
              met je op om de details te bevestigen.
            </p>
          </div>
        ) : (
          <>
            <h1 className="mt-8 text-center text-2xl font-bold tracking-tight">
              Je {what} boeken bij {company.name}
            </h1>
            <p className="mt-2 text-center text-slate-600">
              Controleer de gegevens en bevestig. {company.name} neemt daarna contact met je op om
              de details definitief te maken.
            </p>

            <dl className="mt-6 space-y-2 rounded-2xl bg-slate-50 p-4 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Naam</dt>
                <dd className="text-right font-medium">{lead.customerName}</dd>
              </div>
              {lead.fromAddress && (
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">{lead.toAddress ? "Van" : "Adres"}</dt>
                  <dd className="text-right font-medium">{lead.fromAddress}</dd>
                </div>
              )}
              {lead.toAddress && (
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Naar</dt>
                  <dd className="text-right font-medium">{lead.toAddress}</dd>
                </div>
              )}
              {Number(lead.totalVolumeM3) > 0 && (
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Volume</dt>
                  <dd className="font-medium">
                    {Number(lead.totalVolumeM3).toLocaleString("nl-NL")} m³
                  </dd>
                </div>
              )}
              {lead.moveDate && (
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Voorkeursdatum</dt>
                  <dd className="font-medium">{formatDate(lead.moveDate)}</dd>
                </div>
              )}
              <div className="flex justify-between gap-4 border-t border-slate-200 pt-2 text-base">
                <dt className="font-semibold">Prijsindicatie</dt>
                <dd className="font-bold">{formatEuroCents(lead.totalCents)}</dd>
              </div>
              <p className="text-xs text-slate-500">Incl. btw. De definitieve prijs bevestigt {company.name} met je.</p>
            </dl>

            <form action={confirmBooking} className="mt-6">
              <input type="hidden" name="leadId" value={lead.id} />
              <input type="hidden" name="t" value={token} />
              <button
                type="submit"
                className="w-full rounded-full bg-(--accent) px-6 py-3.5 font-semibold text-white shadow-md transition hover:brightness-95"
              >
                Bevestig mijn boeking
              </button>
            </form>
            {company.phone && (
              <p className="mt-4 text-center text-sm text-slate-500">
                Liever eerst even bellen?{" "}
                <a href={`tel:${company.phone}`} className="font-medium underline">
                  {company.phone}
                </a>
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
