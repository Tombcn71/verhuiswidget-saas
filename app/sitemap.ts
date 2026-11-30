import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Software-pagina's (software, demo, blog) staan tijdelijk offline; zie proxy.ts.
const PAGES: { path: string; priority: number; lastModified?: string }[] = [{ path: "", priority: 1 }, { path: "/bedrijven", priority: 0.6 }];

/** Openbare pagina's. Nieuw blogartikel: voeg hier ook een regel toe. */
export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((p) => ({
    url: `${SITE_URL}${p.path}`,
    priority: p.priority,
    ...(p.lastModified ? { lastModified: p.lastModified } : {}),
  }));
}
