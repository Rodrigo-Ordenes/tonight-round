"use client";

import React, { useEffect, useRef, useState } from "react";
import MesaShell from "./MesaShell";
import { BrandMark } from "@/components/shell/AppShell";
import { audioEffects } from "@/lib/audioEffects";
import { ANILLO_LUZ, apostar, girarLuces, pagoLuces, ritmoLuz, SIMBOLO_LUZ, SIMBOLOS_LUZ, totalApostado, type Apuestas, type SimboloLuz } from "@/lib/luces";

/*
 * «La de luces»: la maquinita de feria de luces, con diseño propio. El panel tiene 24 lámparas en anillo alrededor del
 * visor LED; abajo, ocho botones iluminados (uno por símbolo) para apostar y el botón Jugar. La luz corre por el
 * anillo, frena y se detiene: si apostaste a ese símbolo, paga. Solo puntos; si no alcanza, la casa presta.
 */

const PRESTAMO = 100;
const LINES = ["Apuesta con los botones a uno o más símbolos y juega.", "Lo raro paga más: la bola de espejos, 20 por 1; Tonight, 22.", "Solo puntos: si no alcanza, la casa te presta."];

/** Posición de cada lámpara del anillo en la grilla de 7 × 7 (en el sentido del reloj desde arriba a la izquierda) */
const CELDA: [number, number][] = [
  ...Array.from({ length: 7 }, (_, c) => [0, c] as [number, number]),
  ...Array.from({ length: 5 }, (_, r) => [r + 1, 6] as [number, number]),
  ...Array.from({ length: 7 }, (_, c) => [6, 6 - c] as [number, number]),
  ...Array.from({ length: 5 }, (_, r) => [5 - r, 0] as [number, number]),
];

function Icono({ id, grande = false }: { id: SimboloLuz; grande?: boolean }) {
  const s = SIMBOLO_LUZ.get(id)!;
  if (id === "logo") return <BrandMark className={grande ? "h-7 w-7" : "h-[60%] w-[60%]"} />;
  if (id === "siete") return <span className={`luces-siete font-display font-black ${grande ? "text-2xl" : "text-[1.15em]"}`}>7</span>;
  return <span className={grande ? "text-2xl" : "text-[1.05em]"}>{s.emoji}</span>;
}

export default function LucesMesa({ credits, addCredits }: { credits: number; addCredits: (delta: number) => void }) {
  const [apuestas, setApuestas] = useState<Apuestas>({});
  const [luz, setLuz] = useState(0);
  const [jugando, setJugando] = useState(false);
  const [gano, setGano] = useState<{ lampara: number; pago: number } | null>(null);
  const [aviso, setAviso] = useState("Apuesta con los botones y juega.");
  const timers = useRef<number[]>([]);
  const reposo = useRef(0);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  // En espera, la luz da vueltas lentas (como la maquinita llamando gente)
  useEffect(() => {
    if (jugando || gano) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    const t = window.setInterval(() => {
      reposo.current = (reposo.current + 1) % ANILLO_LUZ.length;
      setLuz(reposo.current);
    }, 260);
    return () => window.clearInterval(t);
  }, [jugando, gano]);

  const total = totalApostado(apuestas);

  const subir = (id: SimboloLuz) => {
    if (jugando) return;
    setGano(null);
    setApuestas((a) => apostar(a, id));
    audioEffects.playTick(660, 0.03);
  };

  const jugar = () => {
    if (jugando || total === 0) return;
    setGano(null);
    if (credits < total) {
      addCredits(PRESTAMO);
      setAviso(`La casa te prestó ${PRESTAMO} créditos.`);
    } else setAviso("¡Corre la luz!");
    addCredits(-total);
    setJugando(true);
    audioEffects.triggerHaptic(12);
    const desde = luz;
    const { lampara, pasos } = girarLuces(Math.random, desde);
    const terminar = () => {
      const pago = pagoLuces(apuestas, lampara);
      const s = SIMBOLO_LUZ.get(ANILLO_LUZ[lampara])!;
      setLuz(lampara);
      setGano({ lampara, pago });
      setJugando(false);
      reposo.current = lampara;
      if (pago > 0) {
        addCredits(pago);
        if (pago >= total * 8) audioEffects.playJackpot();
        else audioEffects.playCoin();
        audioEffects.triggerHaptic([20, 30, 20]);
        setAviso(`¡${s.nombre}! Paga ${pago} créditos.`);
      } else {
        audioEffects.triggerHaptic(8);
        setAviso(`Cayó en ${s.nombre.toLowerCase()}. Otra vez.`);
      }
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      terminar();
      return;
    }
    // La luz avanza lámpara por lámpara, rápido al principio y frenando al final
    let t = 0;
    timers.current = [];
    for (let k = 0; k < pasos; k++) {
      t += ritmoLuz(k, pasos);
      const pos = (desde + k + 1) % ANILLO_LUZ.length;
      const ultimo = k === pasos - 1;
      const ritmo = ritmoLuz(k, pasos);
      timers.current.push(
        window.setTimeout(() => {
          setLuz(pos);
          if (ritmo > 60 || k % 3 === 0) audioEffects.playTick(ultimo ? 520 : 1100, 0.015);
          if (ultimo) terminar();
        }, t),
      );
    }
  };

  const borrar = () => {
    if (jugando) return;
    setApuestas({});
    setGano(null);
  };

  return (
    <MesaShell id="luces" title="La de luces" credits={credits} lines={LINES} host="abajo">
      <div className="mx-auto mt-2 w-full max-w-[max(20rem,min(34rem,calc(100svh-25rem)))]">
        <div className="luces-gabinete rounded-[26px] p-3 sm:p-4">
          {/* El panel iluminado: 24 lámparas alrededor del visor */}
          <div className="luces-panel relative rounded-[18px] p-2.5 sm:p-3">
            <div className="grid grid-cols-7 grid-rows-7 gap-1 sm:gap-1.5">
              {CELDA.map(([r, c], i) => {
                const id = ANILLO_LUZ[i];
                const encendida = luz === i;
                const gana = gano?.lampara === i;
                return (
                  <div
                    key={i}
                    style={{ gridRow: r + 1, gridColumn: c + 1 }}
                    aria-hidden
                    className={`luces-lampara luces-${id} grid aspect-square place-items-center rounded-lg text-lg sm:text-2xl ${encendida ? "is-on" : ""} ${gana ? (gano!.pago > 0 ? "is-gana" : "is-cae") : ""}`}
                  >
                    <Icono id={id} />
                  </div>
                );
              })}
              {/* El visor: el nombre y los números de la máquina */}
              <div className="luces-visor col-start-2 col-end-7 row-start-2 row-end-7 flex flex-col items-center justify-center gap-2 rounded-xl p-2 text-center">
                <div className="flex items-center gap-1.5">
                  <BrandMark className="h-5 w-5 sm:h-6 sm:w-6" />
                  <span className="luces-titulo font-display text-lg font-black tracking-wide sm:text-2xl">LA DE LUCES</span>
                </div>
                <div className="grid w-full grid-cols-3 gap-1.5">
                  {[
                    ["CRÉDITOS", credits],
                    ["APUESTA", total],
                    ["GANA", gano?.pago ?? 0],
                  ].map(([k, v]) => (
                    <div key={k} className="luces-led rounded-md px-1 py-1.5">
                      <p className="text-[0.5rem] font-bold tracking-[0.16em] text-amber-200/70 sm:text-[0.6rem]">{k}</p>
                      <p className="font-led text-sm font-bold tracking-[0.1em] text-[#ff4d5e] sm:text-lg">{String(v).padStart(k === "CRÉDITOS" ? 5 : 3, "0")}</p>
                    </div>
                  ))}
                </div>
                <p aria-live="polite" className="min-h-[2.4em] text-xs font-semibold text-amber-50 sm:text-sm">
                  {aviso}
                </p>
              </div>
            </div>
          </div>

          {/* El mesón de botones: uno por símbolo, con su apuesta y lo que paga */}
          <div className="luces-meson mt-3 rounded-[16px] p-2.5 sm:p-3">
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
              {SIMBOLOS_LUZ.map((s) => {
                const n = apuestas[s.id] ?? 0;
                return (
                  <button
                    key={s.id}
                    type="button"
                    disabled={jugando}
                    onClick={() => subir(s.id)}
                    aria-label={`Apostar a ${s.nombre} (paga ${s.paga} por 1). Apuesta: ${n}`}
                    className={`luces-boton flex min-h-[64px] flex-col items-center justify-center gap-0.5 rounded-2xl ${n ? "is-apostado" : ""}`}
                  >
                    <span className="font-led text-[0.65rem] font-bold text-[#ff4d5e]">{n}</span>
                    <Icono id={s.id} grande />
                    <span className="text-[0.6rem] font-black text-[#170507]/80">×{s.paga}</span>
                  </button>
                );
              })}
            </div>
            <div className="mt-2.5 grid grid-cols-[1fr_2fr] gap-2">
              <button type="button" onClick={borrar} disabled={jugando || total === 0} className="min-h-[52px] rounded-2xl border border-[#ECC85F]/40 bg-[#170507]/80 font-bold text-[#FCD98A] disabled:opacity-40">
                Borrar
              </button>
              <button type="button" onClick={jugar} disabled={jugando || total === 0} className="luces-jugar min-h-[52px] rounded-2xl font-black text-[#170507] disabled:opacity-50">
                {jugando ? "Corre la luz…" : total ? `Jugar · ${total}` : "Apuesta para jugar"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </MesaShell>
  );
}
