"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { AdresZoek } from "@/app/_components/adres-zoek";
import type { ResolvedAddress } from "@/lib/geo";

export type AddressValue = {
  postcode: string;
  houseNumber: string;
  addition: string;
  resolved: ResolvedAddress | null;
};

export const EMPTY_ADDRESS: AddressValue = {
  postcode: "",
  houseNumber: "",
  addition: "",
  resolved: null,
};

/** Volledig adres als tekst (incl. toevoeging), of "" als het nog niet gevonden is. */
export function addressText(a: AddressValue): string {
  if (!a.resolved) return "";
  return a.addition.trim()
    ? a.resolved.label.replace(/^(\S.*?\s\d+)/, `$1 ${a.addition.trim()}`)
    : a.resolved.label;
}

/**
 * Eén adresveld met suggesties (PDOK). Na het kiezen staan postcode, huisnummer, toevoeging en
 * coördinaten klaar; de rest van de flow krijgt dus dezelfde gegevens als voorheen.
 */
export function AddressInput({
  label,
  value,
  onChange,
  inputCls,
}: {
  label: string;
  value: AddressValue;
  onChange: (next: AddressValue) => void;
  inputCls: string;
}) {
  const [typed, setTyped] = useState("");

  return (
    <div>
      <span className="text-xs font-medium text-slate-500">{label}</span>
      <div className="mt-1">
        <AdresZoek
          className={`${inputCls} w-full`}
          ariaLabel={label}
          value={value.resolved ? addressText(value) : typed}
          onType={(v) => {
            setTyped(v);
            // Zelf getypt is nog geen bestaand adres: pas na kiezen geldt het.
            if (value.resolved) onChange(EMPTY_ADDRESS);
          }}
          onPick={(a) =>
            onChange({
              postcode: a.postcode,
              houseNumber: a.huisnummer,
              addition: a.toevoeging,
              resolved: { label: a.label, lat: a.lat, lon: a.lon },
            })
          }
        />
      </div>
      <p className="mt-1.5 min-h-5 text-xs">
        {value.resolved ? (
          <span className="inline-flex items-center gap-1 text-emerald-700">
            <Check className="size-3.5 shrink-0" /> Adres gevonden
          </span>
        ) : typed.trim().length >= 4 ? (
          <span className="text-slate-500">Tik je adres aan in de lijst.</span>
        ) : null}
      </p>
    </div>
  );
}
