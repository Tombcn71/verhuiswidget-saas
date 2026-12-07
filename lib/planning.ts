import { VULLING, type MovePlanning } from "@/lib/pricing";

const fmt = (n: number) => n.toLocaleString("nl-NL", { maximumFractionDigits: 1 });

/** Kleinste wagen waar de verhuizing in past, nooit groter dan wat de verhuizer zelf heeft ingesteld. */
export function vehicleFor(volumeM3: number, truckM3: number): string {
  if (volumeM3 <= 12 * VULLING && truckM3 > 12) return "1 bus (± 12 m³)";
  if (volumeM3 <= 20 * VULLING && truckM3 > 20) return "1 bakwagen van 20 m³";
  return `1 wagen van ${truckM3} m³`;
}

/**
 * "Wat moet ik inplannen?" voor de verhuizer: wagens, ploeg, duur en volume.
 * Gedeeld door de leadmail en het slotscherm van de demo, zodat ze hetzelfde zeggen.
 */
export function planningRows(
  planning: MovePlanning,
  volumeM3: number,
): { label: string; value: string }[] {
  const { vans, truckM3, moversPerVan, hours, workHours, travelHours, boxes } = planning;
  const rows = [
    {
      label: "Wagens",
      value: vans > 1 ? `${vans} wagens van ${truckM3} m³` : vehicleFor(volumeM3, truckM3),
    },
    {
      label: "Ploeg",
      value: vans > 1 ? `${vans * moversPerVan} man (${moversPerVan} per wagen)` : `${moversPerVan} man`,
    },
    {
      label: "Duur",
      value:
        `± ${fmt(hours)} uur` +
        (travelHours >= 0.05
          ? ` (${fmt(workHours)} uur werk + ${fmt(travelHours)} uur rijden)`
          : ` (${fmt(workHours)} uur werk)`),
    },
    {
      label: "Volume",
      value: `${fmt(volumeM3)} m³${boxes > 0 ? ` · ${boxes} verhuisdozen` : ""}`,
    },
  ];
  return rows;
}
