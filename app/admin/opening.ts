/** Openingsbericht voor WhatsApp. Zonder contactnaam begint het met "Hoi,". */
export const whatsappOpening = (naam: string | null) =>
  `Hoi${naam?.trim() ? ` ${naam.trim()}` : ""}, ik zag jullie op Google voor verhuizingen in regio Den Haag/Rotterdam. Ik run moverAI: klanten maken een paar foto's van hun inboedel, onze AI berekent direct de m³ en prijs, en ze boeken meteen een verhuizer. Geen huisbezoeken of offerte-gedoe dus. Zoek voor komende maand nog 3 betrouwbare teams in regio 070/010 om klussen aan door te zetten. Kost niks om erop te staan. Mag ik je een korte demo sturen?`;
