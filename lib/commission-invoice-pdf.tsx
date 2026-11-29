import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { formatDate, formatEuroCents } from "@/lib/format";
import { commissionLabel, MOVERAI_SELLER, type CommissionInvoice } from "@/lib/commission-invoices";

const GROEN = "#1f9d55";

const s = StyleSheet.create({
  page: { padding: 40, fontSize: 10, color: "#0f172a", fontFamily: "Helvetica" },
  balk: { height: 6, marginHorizontal: -40, marginTop: -40, marginBottom: 28, backgroundColor: GROEN },
  rij: { flexDirection: "row", justifyContent: "space-between" },
  naam: { fontSize: 18, fontFamily: "Helvetica-Bold", color: GROEN },
  grijs: { color: "#475569", marginTop: 2 },
  titel: { fontSize: 22, fontFamily: "Helvetica-Bold", textAlign: "right" },
  rechts: { textAlign: "right" },
  blok: { marginTop: 24 },
  vet: { fontFamily: "Helvetica-Bold" },
  lijn: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 5, borderBottomWidth: 0.5, borderBottomColor: "#e2e8f0" },
  som: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 },
  betaal: { marginTop: 24, padding: 12, backgroundColor: "#f8fafc", borderRadius: 4, color: "#334155", lineHeight: 1.4 },
});

function CommissionInvoicePdf({ invoice: f }: { invoice: CommissionInvoice }) {
  const m = MOVERAI_SELLER;
  return (
    <Document title={`Factuur ${f.number}`} author={m.name}>
      <Page size="A4" style={s.page}>
        <View style={s.balk} />
        <View style={s.rij}>
          <View>
            <Text style={s.naam}>{m.name}</Text>
            <Text style={s.grijs}>{m.address}</Text>
            <Text style={s.grijs}>NIF: {m.nif}</Text>
            <Text style={s.grijs}>Btw/VAT: {m.vatNumber}</Text>
            <Text style={s.grijs}>{m.email}</Text>
          </View>
          <View>
            <Text style={s.titel}>Factuur</Text>
            <Text style={[s.grijs, s.rechts]}>Factuurnummer: {f.number}</Text>
            <Text style={[s.grijs, s.rechts]}>Datum: {formatDate(f.date)}</Text>
          </View>
        </View>

        <View style={s.blok}>
          <Text style={s.vet}>Aan</Text>
          <Text style={s.grijs}>{f.buyer.name}</Text>
          {f.buyer.baseAddress && <Text style={s.grijs}>{f.buyer.baseAddress}</Text>}
          {f.buyer.kvkNumber && <Text style={s.grijs}>KvK: {f.buyer.kvkNumber}</Text>}
          <Text style={s.grijs}>Btw: {f.buyer.vatNumber || "—"}</Text>
        </View>

        <View style={s.blok}>
          <View style={s.lijn}>
            <Text style={{ color: "#475569", maxWidth: 380 }}>
              {commissionLabel} op de verhuizing van {f.customerName}
              {f.moveDate ? ` op ${formatDate(f.moveDate)}` : ""}, geboekt voor {formatEuroCents(f.bookingTotalCents)}
            </Text>
            <Text>{formatEuroCents(f.amountCents)}</Text>
          </View>
          <View style={[s.som, { marginTop: 6 }]}>
            <Text style={{ color: "#475569" }}>Btw verlegd (0%)</Text>
            <Text>{formatEuroCents(0)}</Text>
          </View>
          <View style={[s.som, { marginTop: 6 }]}>
            <Text style={[s.vet, { fontSize: 13, color: GROEN }]}>Te betalen</Text>
            <Text style={[s.vet, { fontSize: 13, color: GROEN }]}>{formatEuroCents(f.amountCents)}</Text>
          </View>
        </View>

        <Text style={s.betaal}>
          Btw verlegd naar de afnemer (art. 196 Btw-richtlijn 2006/112/EG; inversión del sujeto pasivo). Maak{" "}
          {formatEuroCents(f.amountCents)} over naar {m.iban} t.n.v. {m.name}, onder vermelding van {f.number}.
        </Text>
      </Page>
    </Document>
  );
}

export function renderCommissionInvoicePdf(invoice: CommissionInvoice): Promise<Buffer> {
  return renderToBuffer(<CommissionInvoicePdf invoice={invoice} />);
}

export function commissionPdfResponse(pdf: Buffer, invoice: CommissionInvoice): Response {
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="factuur-${invoice.number}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
