"use client";

import React, { useEffect, useState } from "react";
import { Car, Home } from "lucide-react";
import { useLocale } from "@/lib/useLocale";
import { DESTINO_KEY, DESTINO_MAX, enlacesViaje, limpiarDestino } from "@/lib/volverSeguro";

/*
 * Volver ahora (V15, fase 7): «Mi destino» queda guardado en este teléfono y los botones piden el viaje. Uber abre con
 * el destino puesto; Cabify y DiDi abren su sitio oficial y el destino queda copiado para pegarlo.
 */
export default function VolverAhora() {
  const { locale } = useLocale();
  const [destino, setDestino] = useState("");
  const [aviso, setAviso] = useState("");

  useEffect(() => {
    try {
      setDestino(localStorage.getItem(DESTINO_KEY) ?? "");
    } catch {
      /* sin almacenamiento: se escribe cada vez */
    }
  }, []);

  const guardar = (v: string) => {
    setDestino(v);
    try {
      const limpio = limpiarDestino(v);
      if (limpio) localStorage.setItem(DESTINO_KEY, limpio);
      else localStorage.removeItem(DESTINO_KEY);
    } catch {
      /* solo por esta visita */
    }
  };

  const enlaces = enlacesViaje(destino, locale.countryCode);

  const alAbrir = async (app: string, copia: boolean) => {
    const d = limpiarDestino(destino);
    if (!copia || !d) return setAviso("");
    try {
      await navigator.clipboard.writeText(d);
      setAviso(`Destino copiado: pégalo en ${app}.`);
    } catch {
      setAviso(`En ${app}, escribe tu destino: ${d}`);
    }
  };

  return (
    <section aria-labelledby="volver-ahora" className="space-y-4 rounded-3xl border border-emerald-500/30 bg-night-900/80 p-5">
      <h2 id="volver-ahora" className="flex items-center gap-2 text-lg font-black text-white">
        <Home className="h-5 w-5 text-emerald-400" aria-hidden /> Volver ahora
      </h2>
      <div className="space-y-1.5">
        <label htmlFor="mi-destino" className="block text-sm font-bold text-slate-200">
          Mi destino
        </label>
        <input
          id="mi-destino"
          aria-describedby="mi-destino-ayuda"
          value={destino}
          onChange={(e) => guardar(e.target.value)}
          maxLength={DESTINO_MAX}
          autoComplete="street-address"
          enterKeyHint="done"
          placeholder="Ej.: Av. Providencia 1234, Santiago"
          className="min-h-[48px] w-full rounded-2xl border border-white/10 bg-night-950 px-4 text-base text-white placeholder:text-slate-500 outline-none focus:border-emerald-400"
        />
        <p id="mi-destino-ayuda" className="text-xs text-slate-400">
          Queda guardado solo en este teléfono.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {enlaces.map((e) => (
          <a
            key={e.app}
            href={e.href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => alAbrir(e.app, e.copiaDestino)}
            className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-emerald-400 px-4 font-black text-night-950 transition-transform active:scale-[0.96]"
          >
            <Car className="h-5 w-5" aria-hidden /> Pedir {e.app}
          </a>
        ))}
      </div>
      <p aria-live="polite" className="min-h-[1.25rem] text-sm text-emerald-200">
        {aviso}
      </p>
      <p className="text-xs text-slate-400">Si tomaste, no manejes: pide el viaje o vuelve con quien maneja. Al llegar, avisa abajo con «Llegué a salvo».</p>
    </section>
  );
}
