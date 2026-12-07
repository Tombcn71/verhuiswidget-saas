"use client";

import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { whatsappAction } from "./actions";

/** Eén tik: WhatsApp opent met het openingsbericht en de status wordt "Geappt". */
export function WaButton({ id, number, text }: { id: string; number: string; text: string }) {
  return (
    <Button asChild size="sm" className="shrink-0 bg-emerald-600 hover:bg-emerald-700">
      <a
        href={`https://wa.me/${number}?text=${encodeURIComponent(text)}`}
        target="_blank"
        rel="noopener"
        aria-label="Open WhatsApp"
        onClick={() => void whatsappAction(id, "opening")}
      >
        <MessageCircle /> <span>WhatsApp</span>
      </a>
    </Button>
  );
}
