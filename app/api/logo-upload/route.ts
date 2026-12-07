import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { requireAdminCompany } from "@/lib/current-company";

export const runtime = "nodejs";

/** Upload-token voor het logo: de browser stuurt het bestand rechtstreeks naar Vercel Blob. */
export async function POST(request: Request): Promise<NextResponse> {
  const company = await requireAdminCompany();
  const body = (await request.json()) as HandleUploadBody;

  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        if (!pathname.startsWith(`logos/${company.id}/`)) throw new Error("Ongeldig pad");
        return {
          allowedContentTypes: ["image/jpeg", "image/png", "image/webp"],
          maximumSizeInBytes: 15 * 1024 * 1024,
          addRandomSuffix: true,
        };
      },
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Upload mislukt" }, { status: 400 });
  }
}
