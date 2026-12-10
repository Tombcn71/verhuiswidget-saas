"use client";

import { useState } from "react";
import { upload } from "@vercel/blob/client";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { saveLogoAction } from "./logo-actions";

export function LogoUpload({ companyId, logoUrl }: { companyId: string; logoUrl: string | null }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function choose(file: File) {
    setBusy(true);
    setError(null);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "png";
      const blob = await upload(`logos/${companyId}/logo.${ext}`, file, {
        access: "public",
        handleUploadUrl: "/api/logo-upload",
      });
      await saveLogoAction(blob.url);
    } catch {
      setError("Uploaden mislukt. Gebruik een PNG, JPG of WebP van maximaal 15 MB.");
    }
    setBusy(false);
  }

  return (
    <Card id="logo" tabIndex={-1} className="mb-4">
      <CardHeader>
        <CardTitle>Logo</CardTitle>
        <CardDescription>Dit zien klanten als ze een verhuizer kiezen.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-4">
        {logoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logoUrl} alt="Je logo" className="size-20 rounded-xl border bg-white object-contain" />
        )}
        <Button asChild variant="outline" className={busy ? "pointer-events-none opacity-50" : "cursor-pointer"}>
          <label>
            <Upload /> {busy ? "Uploaden…" : logoUrl ? "Ander logo kiezen" : "Upload je logo"}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void choose(file);
              }}
            />
          </label>
        </Button>
        {logoUrl && !busy && (
          <Button variant="ghost" size="sm" onClick={() => void saveLogoAction(null)}>
            Verwijderen
          </Button>
        )}
        {error && <p className="basis-full text-sm text-destructive">{error}</p>}
      </CardContent>
    </Card>
  );
}
