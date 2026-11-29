import { formatDate, formatEuroCents } from "@/lib/format";
import type { Invoice, InvoiceSeller } from "@/lib/invoices";

export const invoiceColor = (c: string) => (/^#[0-9a-fA-F]{6}$/.test(c) ? c : "#1f9d55");
export const formatIban = (iban: string) => iban.replace(/(.{4})/g, "$1 ").trim();

/** Factuur op het scherm. Ontbrekende bedrijfsgegevens staan in oranje als "nog invullen". */
export function InvoiceView({
  seller,
  invoice,
  forCustomer = false,
}: {
  seller: InvoiceSeller;
  invoice: Invoice;
  /** Klantpagina: ontbrekende gegevens niet als "nog invullen" tonen. */
  forCustomer?: boolean;
}) {
  const kleur = invoiceColor(seller.primaryColor);
  const ontbreekt = (v: string | null, wat = "nog invullen") =>
    v || (forCustomer ? "—" : <span className="text-amber-600">{wat}</span>);

  return (
    <div className="overflow-hidden rounded-xl border bg-white text-slate-900 shadow-sm">
      <div className="h-2" style={{ background: kleur }} />
      <div className="space-y-8 p-6 sm:p-10">
        <div className="flex flex-col justify-between gap-6 sm:flex-row">
          <div>
            <p className="text-2xl font-bold" style={{ color: kleur }}>
              {seller.name}
            </p>
            <div className="mt-2 space-y-0.5 text-sm text-slate-600">
              <p>{ontbreekt(seller.baseAddress, "Vestigingsadres nog invullen")}</p>
              {seller.phone && <p>{seller.phone}</p>}
              <p>{seller.email}</p>
              {seller.website && <p>{seller.website}</p>}
            </div>
          </div>
          <div className="text-sm sm:text-right">
            <p className="text-3xl font-bold tracking-tight">Factuur</p>
            <dl className="mt-2 space-y-0.5 text-slate-600">
              <div>Factuurnummer: {invoice.number}</div>
              <div>Datum: {formatDate(invoice.date)}</div>
              {invoice.moveDate && <div>Verhuisdatum: {formatDate(invoice.moveDate)}</div>}
              <div>KvK: {ontbreekt(seller.kvkNumber)}</div>
              <div>Btw: {ontbreekt(seller.vatNumber)}</div>
            </dl>
          </div>
        </div>

        <div className="text-sm">
          <p className="font-semibold">Aan</p>
          <p className="text-slate-600">
            {invoice.customer.name}
            <br />
            {invoice.customer.email}
            {invoice.customer.phone && (
              <>
                <br />
                {invoice.customer.phone}
              </>
            )}
          </p>
        </div>

        <div>
          <p className="mb-2 text-sm font-semibold">{invoice.title}</p>
          <table className="w-full text-sm">
            <tbody className="divide-y">
              {invoice.lines.map((l, i) => (
                <tr key={i}>
                  <td className="py-2 text-slate-600">{l.label}</td>
                  <td className="py-2 text-right tabular-nums">{formatEuroCents(l.amountCents)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t">
                <td className="pt-3 text-slate-600">Subtotaal</td>
                <td className="pt-3 text-right tabular-nums">{formatEuroCents(invoice.subtotalCents)}</td>
              </tr>
              <tr>
                <td className="py-1 text-slate-600">Btw</td>
                <td className="py-1 text-right tabular-nums">{formatEuroCents(invoice.vatCents)}</td>
              </tr>
              <tr className="text-lg font-bold" style={{ color: kleur }}>
                <td className="pt-3">Te betalen op de verhuisdag</td>
                <td className="pt-3 text-right tabular-nums">{formatEuroCents(invoice.totalCents)}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="rounded-lg bg-slate-50 p-4 text-sm text-slate-700">
          Betaal {formatEuroCents(invoice.totalCents)} op de verhuisdag, als de verhuizing klaar is. Met de Tikkie die je van ons
          krijgt, of maak het over naar{" "}
          <strong>{seller.iban ? formatIban(seller.iban) : ontbreekt(null, "IBAN nog invullen")}</strong>{" "}
          t.n.v. {seller.name} onder vermelding van factuurnummer {invoice.number}.
        </div>
      </div>
    </div>
  );
}
