"use client";

import { useRef, useState } from "react";

/** Een gekozen adres uit PDOK, het officiële adresregister. */
export type GekozenAdres = {
  /** Straat, nummer (zonder toevoeging), postcode en plaats. */
  label: string;
  /** Hetzelfde, mét toevoeging: zo tonen we het. */
  tekst: string;
  postcode: string;
  huisnummer: string;
  toevoeging: string;
  plaats: string;
  lat: number;
  lon: number;
};

type Doc = {
  weergavenaam?: string;
  straatnaam?: string;
  huisnummer?: number;
  huisletter?: string;
  huisnummertoevoeging?: string;
  postcode?: string;
  woonplaatsnaam?: string;
  centroide_ll?: string;
};

function naarAdres(d: Doc): GekozenAdres | null {
  const m = d.centroide_ll?.match(/POINT\(([-\d.]+)\s+([-\d.]+)\)/);
  if (!d.straatnaam || !d.huisnummer || !d.postcode || !d.woonplaatsnaam || !m) return null;
  const toevoeging = [d.huisletter, d.huisnummertoevoeging].filter(Boolean).join("-");
  const staart = `, ${d.postcode} ${d.woonplaatsnaam}`;
  return {
    label: `${d.straatnaam} ${d.huisnummer}${staart}`,
    tekst: `${d.straatnaam} ${d.huisnummer}${toevoeging ? ` ${toevoeging}` : ""}${staart}`,
    postcode: d.postcode,
    huisnummer: String(d.huisnummer),
    toevoeging,
    plaats: d.woonplaatsnaam,
    lon: Number(m[1]),
    lat: Number(m[2]),
  };
}

/** Eén veld: straat en huisnummer typen, adres aantikken. */
export function AdresZoek({
  value,
  onType,
  onPick,
  className,
  id,
  ariaLabel,
}: {
  value: string;
  onType: (tekst: string) => void;
  onPick: (a: GekozenAdres) => void;
  className?: string;
  id?: string;
  ariaLabel?: string;
}) {
  const [list, setList] = useState<GekozenAdres[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef("");

  function type(v: string) {
    onType(v);
    latest.current = v;
    clearTimeout(timer.current);
    if (v.trim().length < 4) return setList([]);
    timer.current = setTimeout(async () => {
      const params = new URLSearchParams({
        q: v,
        rows: "5",
        fq: "type:adres",
        fl: "weergavenaam,straatnaam,huisnummer,huisletter,huisnummertoevoeging,postcode,woonplaatsnaam,centroide_ll",
      });
      try {
        const res = await fetch(`https://api.pdok.nl/bzk/locatieserver/search/v3_1/free?${params}`);
        const data = (await res.json()) as { response?: { docs?: Doc[] } };
        if (latest.current === v) setList((data.response?.docs ?? []).flatMap((d) => naarAdres(d) ?? []));
      } catch {
        setList([]);
      }
    }, 250);
  }

  return (
    <div>
      <input
        id={id}
        className={className}
        placeholder="Straat en huisnummer, plaats"
        value={value}
        onChange={(e) => type(e.target.value)}
        autoComplete="off"
        aria-label={ariaLabel}
      />
      {list.length > 0 && (
        <ul className="mt-1 divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-900">
          {list.map((a) => (
            <li key={a.tekst}>
              <button
                type="button"
                className="block w-full px-3 py-2.5 text-left text-sm hover:bg-slate-50"
                onClick={() => {
                  latest.current = "";
                  setList([]);
                  onPick(a);
                }}
              >
                {a.tekst}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
