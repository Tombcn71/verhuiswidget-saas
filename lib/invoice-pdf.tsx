import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { formatDate, formatEuroCents } from "@/lib/format";
import type { Invoice, InvoiceSeller } from "@/lib/invoices";

const kleurVan = (c: string) => (/^#[0-9a-fA-F]{6}$/.test(c) ? c : "#1f9d55");
// Standaardlettertype (Helvetica) kent geen pijl of wiskundig minteken.
const pdfTekst = (s: string) => s.replace(/→/g, "–").replace(/−/g, "-");

const s = StyleSheet.create({
  page: { padding: 40, fontSize: 10, color: "#0f172a", fontFamily: "Helvetica" },
  balk: { height: 6, marginHorizontal: -40, marginTop: -40, marginBottom: 28 },
  rij: { flexDirection: "row", justifyContent: "space-between" },
  naam: { fontSize: 18, fontFamily: "Helvetica-Bold" },
  grijs: { color: "#475569", marginTop: 2 },
  titel: { fontSize: 22, fontFamily: "Helvetica-Bold", textAlign: "right" },
  rechts: { textAlign: "right" },
  blok: { marginTop: 24 },
  vet: { fontFamily: "Helvetica-Bold" },
  lijn: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 5, borderBottomWidth: 0.5, borderBottomColor: "#e2e8f0" },
  som: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 },
  betaal: { marginTop: 24, padding: 12, backgroundColor: "#f8fafc", borderRadius: 4, color: "#334155", lineHeight: 1.4 },
});

function InvoicePdf({ seller, invoice }: { seller: InvoiceSeller; invoice: Invoice }) {
  const kleur = kleurVan(seller.primaryColor);
  const iban = seller.iban ? seller.iban.replace(/(.{4})/g, "$1 ").trim() : "—";
  return (
    <Document title={`Factuur ${invoice.number}`} author={seller.name}>
      <Page size="A4" style={s.page}>
        <View style={[s.balk, { backgroundColor: kleur }]} />
        <View style={s.rij}>
          <View>
            <Text style={[s.naam, { color: kleur }]}>{seller.name}</Text>
            {seller.baseAddress && <Text style={s.grijs}>{seller.baseAddress}</Text>}
            {seller.phone && <Text style={s.grijs}>{seller.phone}</Text>}
            <Text style={s.grijs}>{seller.email}</Text>
            {seller.website && <Text style={s.grijs}>{seller.website}</Text>}
          </View>
          <View>
            <Text style={s.titel}>Factuur</Text>
            <Text style={[s.grijs, s.rechts]}>Factuurnummer: {invoice.number}</Text>
            <Text style={[s.grijs, s.rechts]}>Datum: {formatDate(invoice.date)}</Text>
            {invoice.moveDate && <Text style={[s.grijs, s.rechts]}>Verhuisdatum: {formatDate(invoice.moveDate)}</Text>}
            {seller.kvkNumber && <Text style={[s.grijs, s.rechts]}>KvK: {seller.kvkNumber}</Text>}
            {seller.vatNumber && <Text style={[s.grijs, s.rechts]}>Btw: {seller.vatNumber}</Text>}
          </View>
        </View>

        <View style={s.blok}>
          <Text style={s.vet}>Aan</Text>
          <Text style={s.grijs}>{invoice.customer.name}</Text>
          <Text style={s.grijs}>{invoice.customer.email}</Text>
          {invoice.customer.phone && <Text style={s.grijs}>{invoice.customer.phone}</Text>}
        </View>

        <View style={s.blok}>
          <Text style={[s.vet, { marginBottom: 6 }]}>{pdfTekst(invoice.title)}</Text>
          {invoice.lines.map((l, i) => (
            <View key={i} style={s.lijn}>
              <Text style={{ color: "#475569" }}>{pdfTekst(l.label)}</Text>
              <Text>{formatEuroCents(l.amountCents)}</Text>
            </View>
          ))}
          <View style={[s.som, { marginTop: 6 }]}>
            <Text style={{ color: "#475569" }}>Subtotaal</Text>
            <Text>{formatEuroCents(invoice.subtotalCents)}</Text>
          </View>
          <View style={s.som}>
            <Text style={{ color: "#475569" }}>Btw</Text>
            <Text>{formatEuroCents(invoice.vatCents)}</Text>
          </View>
          <View style={[s.som, { marginTop: 6 }]}>
            <Text style={[s.vet, { fontSize: 13, color: kleur }]}>Te betalen op de verhuisdag</Text>
            <Text style={[s.vet, { fontSize: 13, color: kleur }]}>{formatEuroCents(invoice.totalCents)}</Text>
          </View>
        </View>

        <Text style={s.betaal}>
          Betaal {formatEuroCents(invoice.totalCents)} op de verhuisdag, als de verhuizing klaar is. Met de Tikkie die je van ons
          krijgt, of maak het over naar {iban} t.n.v. {seller.name} onder vermelding van factuurnummer {invoice.number}.
        </Text>
      </Page>
    </Document>
  );
}

export function renderInvoicePdf(seller: InvoiceSeller, invoice: Invoice): Promise<Buffer> {
  return renderToBuffer(<InvoicePdf seller={seller} invoice={invoice} />);
}

/** Bestandsnaam zoals "factuur-2026-0007-jan-de-vries.pdf". */
export function invoiceFileName(invoice: Invoice): string {
  const klant = invoice.customer.name.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `factuur-${invoice.number}${klant ? `-${klant}` : ""}.pdf`;
}
