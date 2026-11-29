"use client";

import { useEffect, useState } from "react";
import Image, { type StaticImageData } from "next/image";

// Positie van een kaart in de stapel: 0 = voorop, daarachter iets gedraaid en kleiner.
const STAND = [
  "z-30 rotate-0 translate-x-0 translate-y-0 scale-100",
  "z-20 rotate-3 translate-x-8 translate-y-2 scale-95",
  "z-10 rotate-6 translate-x-16 translate-y-4 scale-90",
];

/**
 * Stapel foto's als kaarten: om de paar seconden schuift de voorste naar achteren en komt
 * de volgende naar voren. Zonder animatie (reduced motion) blijft de eerste voorop staan.
 */
export function CardStack({ cards }: { cards: { src: StaticImageData; alt: string }[] }) {
  const [front, setFront] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setFront((f) => (f + 1) % cards.length), 3500);
    return () => clearInterval(id);
  }, [cards.length]);

  return (
    // Rechts ruimte voor de gedraaide kaarten erachter, zodat ze op een telefoon binnen beeld blijven.
    <div className="relative mx-auto aspect-4/3 w-[calc(100%-4rem)] max-w-xl -translate-x-6 sm:-translate-x-6">
      {cards.map((c, i) => {
        const stand = (i - front + cards.length) % cards.length;
        return (
          <div
            key={c.alt}
            aria-hidden={stand !== 0}
            className={`absolute inset-0 overflow-hidden rounded-3xl shadow-xl ring-1 ring-border transition-transform duration-700 ease-out ${STAND[stand] ?? STAND[2]}`}
          >
            <Image
              src={c.src}
              alt={c.alt}
              fill
              priority={i === 0}
              placeholder="blur"
              sizes="(min-width: 1024px) 36rem, 100vw"
              className="object-cover"
            />
          </div>
        );
      })}
    </div>
  );
}
