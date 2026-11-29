"use client";

import { useEffect, useState } from "react";

/** Grote zinnen die om de paar seconden wisselen; puntjes eronder om zelf te kiezen. */
export function TextSlider({ slides }: { slides: { top: string; accent: string }[] }) {
  const [i, setI] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setI((x) => (x + 1) % slides.length), 4000);
    return () => clearInterval(id);
  }, [slides.length]);

  const s = slides[i];
  return (
    <div className="text-center">
      <p key={i} className="text-3xl font-light tracking-tight animate-in fade-in slide-in-from-bottom-2 duration-500 sm:text-4xl">
        &ldquo;{s.top} <span className="text-[#1f9d55]">{s.accent}</span>&rdquo;
      </p>
      <div className="mt-6 flex justify-center gap-2">
        {slides.map((x, n) => (
          <button
            key={x.top}
            type="button"
            aria-label={`Zin ${n + 1}`}
            aria-current={n === i}
            onClick={() => setI(n)}
            className={`h-2 rounded-full transition-all ${n === i ? "w-6 bg-[#1f9d55]" : "w-2 bg-slate-300"}`}
          />
        ))}
      </div>
    </div>
  );
}
