import { Globe, Link, MapPin, type LucideIcon } from "lucide-react";

/** De drie manieren om moverAI in te zetten; allemaal secties op de softwarepagina. */
export const SOLUTIONS: { href: string; name: string; sub: string; Icon: LucideIcon }[] = [
  { href: "/software#website", name: "Op je website", sub: "Offerte via je eigen site", Icon: Globe },
  { href: "/software#link", name: "Link versturen", sub: "Via WhatsApp of mail", Icon: Link },
  { href: "/software#locatie", name: "Op locatie", sub: "Scannen bij de klant", Icon: MapPin },
];
