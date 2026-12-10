"use client";

import { AdresZoek } from "@/app/_components/adres-zoek";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export type Adres = { adres: string; postcode: string; huisnummer: string; plaats: string };

/** Vestigingsadres in één veld; postcode en plaats komen mee. */
export function AdresVeld({ value, className, onChange }: { value: string; className?: string; onChange: (a: Adres) => void }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor="adres">Adres van je vestiging</Label>
      <AdresZoek
        id="adres"
        className={cn("h-9 w-full rounded-md border border-input bg-white px-3 text-base outline-none", className)}
        value={value}
        onType={(v) => onChange({ adres: v, postcode: "", huisnummer: "", plaats: "" })}
        onPick={(a) => onChange({ adres: a.tekst, postcode: a.postcode, huisnummer: `${a.huisnummer}${a.toevoeging}`, plaats: a.plaats })}
      />
    </div>
  );
}
