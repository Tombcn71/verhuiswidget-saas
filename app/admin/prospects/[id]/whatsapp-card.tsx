"use client";

import { Check, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CopyBlock } from "@/app/_components/copy-block";
import { whatsappAction } from "../../actions";

type Kind = "opening" | "demo";

/** De WhatsApp-berichten in volgorde. Openen of kopiëren wordt in het CRM bijgehouden. */
export function WhatsappMessages({
  id,
  waNumber,
  messages,
  replied,
}: {
  id: string;
  waNumber: string | null;
  messages: { title: string; text: string; kind?: Kind }[];
  replied: boolean;
}) {
  return (
    <>
      {messages.map((m) => {
        const mark = m.kind ? () => void whatsappAction(id, m.kind!) : undefined;
        return (
          <div key={m.title} className="space-y-2 rounded-lg border p-3">
            <p className="text-sm font-medium">{m.title}</p>
            {waNumber && (
              <Button asChild size="sm" className="bg-emerald-600 hover:bg-emerald-700">
                <a
                  href={`https://wa.me/${waNumber}?text=${encodeURIComponent(m.text)}`}
                  target="_blank"
                  rel="noopener"
                  onClick={mark}
                >
                  <MessageCircle /> Open WhatsApp
                </a>
              </Button>
            )}
            <CopyBlock multiline code={m.text} onCopy={mark} />
          </div>
        );
      })}
      {replied ? (
        <p className="flex items-center gap-1.5 text-sm text-emerald-700">
          <Check className="size-4" /> Heeft gereageerd
        </p>
      ) : (
        <Button variant="outline" size="sm" onClick={() => void whatsappAction(id, "replied")}>
          <Check /> Heeft gereageerd
        </Button>
      )}
    </>
  );
}
