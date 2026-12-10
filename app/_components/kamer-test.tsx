"use client";

import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { itemKey, PROBEER_EXTRAS, PROBEER_ROOMS, qtyOf, type ProbeerData } from "@/lib/probeer";

/**
 * De kamertest: kamers aantikken, groene labels op de foto, spullen erbij of eraf.
 * Gedeeld door de probeerpagina en het dashboard (Tarieven); de prijs rekent de pagina zelf uit.
 */
export function KamerTest({
  data,
  patch,
}: {
  data: Pick<ProbeerData, "rooms" | "qty">;
  patch: (p: Partial<Pick<ProbeerData, "rooms" | "qty">>) => void;
}) {
  const [activeRoom, setActiveRoom] = useState(data.rooms[0] ?? "");
  const missing = PROBEER_ROOMS.length - data.rooms.length;
  const room = PROBEER_ROOMS.find((r) => r.id === activeRoom && data.rooms.includes(r.id)) ?? null;
  const next = PROBEER_ROOMS.find((r) => !data.rooms.includes(r.id));
  const toggleRoom = (id: string) => {
    if (data.rooms.includes(id)) {
      const rest = data.rooms.filter((r) => r !== id);
      patch({ rooms: rest });
      if (activeRoom === id) setActiveRoom(rest[rest.length - 1] ?? "");
    } else {
      patch({ rooms: [...data.rooms, id] });
      setActiveRoom(id);
    }
  };
  const flip = (key: string, on: number) => patch({ qty: { ...data.qty, [key]: on ? 0 : 1 } });

  return (
    <div className="space-y-3">
      <style>{`@keyframes probeer-pop{from{opacity:0;transform:translate(-50%,-50%) scale(.6)}to{opacity:1;transform:translate(-50%,-50%) scale(1)}}`}</style>
            <p className="text-sm font-semibold text-slate-900">
              {missing > 0 ? `Tik één voor één alle kamers aan · ${data.rooms.length} van ${PROBEER_ROOMS.length}` : "Alle kamers staan erin ✓"}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {PROBEER_ROOMS.map((r) => {
                const on = data.rooms.includes(r.id);
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => (on && activeRoom !== r.id ? setActiveRoom(r.id) : toggleRoom(r.id))}
                    className={`flex items-center justify-between rounded-xl border-2 px-3 py-3 text-left text-sm font-semibold ${on ? "border-[#1f9d55] bg-[#ecf8f1] text-[#17803f]" : "border-slate-200 bg-white text-slate-800"} ${activeRoom === r.id ? "ring-2 ring-[#1f9d55]/30" : ""}`}
                  >
                    {r.label}
                    {on ? <Check className="size-4 text-[#1f9d55]" /> : <Plus className="size-4 text-slate-600" />}
                  </button>
                );
              })}
            </div>

            {room && (
              <div key={room.id} className="space-y-2">
                <div className="relative overflow-hidden rounded-xl bg-slate-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={room.photo} alt={room.label} className="block w-full" />
                  {room.items.map((it, i) => {
                    if (it.x === undefined || it.y === undefined) return null;
                    const key = itemKey(room.id, it.id);
                    const q = qtyOf(data, key);
                    return (
                      <button
                        type="button"
                        key={it.id}
                        onClick={() => flip(key, q)}
                        className={`absolute whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-semibold text-white shadow ${q > 0 ? "bg-[#1f9d55]/95" : "bg-slate-600/80 line-through"}`}
                        style={{
                          left: `${Math.min(80, Math.max(20, it.x))}%`,
                          top: `${it.y}%`,
                          opacity: 0,
                          transform: "translate(-50%,-50%)",
                          animation: `probeer-pop .4s ease-out ${0.4 + i * 0.45}s forwards`,
                        }}
                      >
                        {q > 1 ? `${q}× ` : ""}{it.name}
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap gap-2">
                  {room.items
                    .filter((it) => it.x === undefined)
                    .map((it) => {
                      const key = itemKey(room.id, it.id);
                      const q = qtyOf(data, key);
                      return (
                        <button
                          type="button"
                          key={it.id}
                          onClick={() => flip(key, q)}
                          className={`rounded-full border px-3 py-1 text-xs font-medium ${q > 0 ? "border-[#1f9d55] bg-[#ecf8f1] text-[#17803f]" : "border-slate-200 text-slate-600 line-through"}`}
                        >
                          {it.name}
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            {room && next && (
              <button type="button" onClick={() => toggleRoom(next.id)} className="w-full rounded-full bg-[#1f9d55] py-3 text-sm font-semibold text-white">
                Volgende: {next.label.toLowerCase()} →
              </button>
            )}

            {data.rooms.length > 0 && (
              <div>
                <p className="mb-2 text-sm font-semibold">Nog iets erbij?</p>
                <div className="flex flex-wrap gap-2">
                  {PROBEER_EXTRAS.map((ex) => {
                    const key = itemKey("extra", ex.id);
                    const on = (data.qty[key] ?? 0) > 0;
                    return (
                      <button
                        type="button"
                        key={ex.id}
                        onClick={() => patch({ qty: { ...data.qty, [key]: on ? 0 : 1 } })}
                        className={`rounded-full border px-3 py-1.5 text-xs font-medium ${on ? "border-[#1f9d55] bg-[#ecf8f1] text-[#17803f]" : "border-slate-200 bg-white text-slate-800"}`}
                      >
                        {on ? "✓ " : "+ "}{ex.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
    </div>
  );
}
