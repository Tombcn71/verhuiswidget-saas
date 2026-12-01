import { NextResponse } from "next/server";
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

// In Next.js 16 heet de "middleware" conventie nu "proxy". Clerk's `clerkMiddleware`
// is runtime-onafhankelijk en werkt hier als default export.
const isProtectedRoute = createRouteMatcher(["/dashboard(.*)", "/organisatie(.*)", "/admin(.*)"]);

// Software voor verhuizers (widget-verkoopsite, demo's, blog) staat tijdelijk offline:
// live doorsturen naar de marketplace-homepage. Lokaal blijft alles bereikbaar.
// Alles staat nog in de code (en in de branch `software-versie`).
const isSoftwarePage = createRouteMatcher([
  "/software(.*)",
  "/demo/(.*)",
  "/kies-plan(.*)",
  "/pakketten(.*)",
  "/presentatie(.*)",
  "/reel(.*)",
  "/rekenhulp(.*)",
  "/onlink(.*)",
  "/onsite(.*)",
  "/onspot(.*)",
  "/blog(.*)",
]);

export default clerkMiddleware(async (auth, req) => {
  if (process.env.VERCEL_ENV === "production" && isSoftwarePage(req)) {
    return NextResponse.redirect(new URL("/", req.url));
  }
  if (isProtectedRoute(req)) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    // Sla Next.js internals, statische bestanden én de publieke widget over.
    // De widget (`/widget/*` + `/api/widget/*`) draait cross-origin in een <iframe>
    // op klantsites; Clerk's handshake-redirect zou daar in een loop belanden.
    "/((?!_next|widget(?:/|$)|api/widget(?:/|$)|api/stripe(?:/|$)|api/cron(?:/|$)|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest|mp4|webm|mov)).*)",
    // Draai altijd voor de overige API-routes (niet de Stripe-webhook en de cron: die hebben geen sessie).
    "/api/((?!widget|stripe|cron).*)",
  ],
};
