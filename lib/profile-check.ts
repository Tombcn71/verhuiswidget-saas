import type { Company } from "@/lib/db";

export type ProfileGap = { key: string; label: string; href: string };

const filled = (v: string | null | undefined) => !!v && v.trim().length > 0;

/** Wat een verhuizer nog moet invullen voordat hij echt bij klanten kan staan. */
export function profileGaps(c: Company): ProfileGap[] {
  const gaps: ProfileGap[] = [];
  const settings = "/dashboard/instellingen";
  if (!filled(c.basePostcode) || !filled(c.baseHouseNumber)) gaps.push({ key: "adres", label: "Vestigingsadres (voor de rijkosten)", href: `${settings}#basePostcode` });
  if (!filled(c.phone)) gaps.push({ key: "telefoon", label: "Telefoonnummer", href: `${settings}#phone` });
  if (!filled(c.kvkNumber)) gaps.push({ key: "kvk", label: "KvK-nummer", href: `${settings}#kvkNumber` });
  if (!filled(c.vatNumber)) gaps.push({ key: "btw", label: "Btw-nummer", href: `${settings}#vatNumber` });
  if (!filled(c.iban)) gaps.push({ key: "iban", label: "IBAN", href: `${settings}#iban` });
  if (!filled(c.logoUrl)) gaps.push({ key: "logo", label: "Logo", href: `${settings}#logo` });
  return gaps;
}
