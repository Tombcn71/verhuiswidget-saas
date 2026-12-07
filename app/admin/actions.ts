"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import {
  createProspect,
  deleteProspect,
  fetchNewProspects,
  isStage,
  markWhatsapp,
  updateProspect,
} from "@/lib/prospects";
import { PlacesConfigError } from "@/lib/places";

const text = (formData: FormData, key: string) => {
  const v = String(formData.get(key) ?? "").trim();
  return v || null;
};

/** WhatsApp-veld: "06 1234 5678" → "31612345678"; anders "ja" (chat op hun site) of leeg. */
function whatsappValue(v: string | null): string | null {
  if (!v) return null;
  const digits = v.replace(/\D/g, "");
  if (digits.length < 8) return "ja";
  return digits.startsWith("0") ? `31${digits.replace(/^0+/, "")}` : digits;
}

/** Eén bedrijf toevoegen en meteen openen. */
export async function createAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const companyName = text(formData, "companyName");
  if (!companyName) return;
  const p = await createProspect({
    companyName,
    contactName: text(formData, "contactName"),
    whatsapp: whatsappValue(text(formData, "whatsapp")),
    city: text(formData, "city"),
    notes: text(formData, "notes"),
  });
  redirect(`/admin/prospects/${p.id}`);
}

export async function updateAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const stage = formData.get("stage");
  await updateProspect(id, {
    nextAction: formData.get("opvolgen") === "on" ? "opvolgen" : null,
    companyName: text(formData, "companyName") ?? undefined,
    contactName: text(formData, "contactName"),
    whatsapp: whatsappValue(text(formData, "whatsapp")),
    city: text(formData, "city"),
    notes: text(formData, "notes"),
    ...(isStage(stage) ? { stage } : {}),
  });
  revalidatePath("/admin");
  revalidatePath(`/admin/prospects/${id}`);
}

export async function deleteAction(formData: FormData): Promise<void> {
  await requireAdmin();
  await deleteProspect(String(formData.get("id") ?? ""));
  revalidatePath("/admin");
  redirect("/admin");
}

export type FetchState = { status: "idle" | "success" | "error"; message?: string };

/** Kleine verhuisbedrijven in de regio ophalen via Google Places. */
export async function fetchProspectsAction(): Promise<FetchState> {
  await requireAdmin();
  try {
    const r = await fetchNewProspects(10);
    revalidatePath("/admin");
    if (r.added === 0) {
      return {
        status: "error",
        message: r.done ? "De hele regio is doorzocht." : "Niets nieuws gevonden; klik nog eens.",
      };
    }
    return { status: "success", message: `${r.added} nieuw toegevoegd.` };
  } catch (err) {
    return {
      status: "error",
      message:
        err instanceof PlacesConfigError
          ? "Nog geen Google-sleutel: zet GOOGLE_PLACES_API_KEY in je env."
          : `Ophalen mislukt: ${err instanceof Error ? err.message : "onbekende fout"}`,
    };
  }
}

/** WhatsApp in het CRM: opening gestuurd, antwoord gekregen of demolink gestuurd. */
export async function whatsappAction(id: string, kind: "opening" | "replied" | "demo"): Promise<void> {
  await requireAdmin();
  await markWhatsapp(id, kind);
  revalidatePath("/admin");
  revalidatePath(`/admin/prospects/${id}`);
}
