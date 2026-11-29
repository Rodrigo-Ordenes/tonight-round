"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import MesaShell from "./MesaShell";
import { audioEffects } from "@/lib/audioEffects";
import { creditosPorPuntaje } from "@/lib/flipper/fisica";
import { avanzar, BOLAS, lanzar, MESA_H, MESA_W, nuevaPartida, type Entrada, type Evento, type Partida } from "@/lib/flipper/mesa";
import { dibujar, pintarFondo } from "./flipperDibujo";

/*
 * «La noche», el flipper del casino (V15). La mesa se dibuja en un canvas: una capa fija pintada una vez (el paño, las
 * paredes doradas, los insertos de luz, las letras) y encima lo que se mueve (la bola cromada con su estela, los
 * parachoques que destellan, las aletas, el lanzador). Teclado (← → o Z M, espacio para lanzar), toques en cada mitad
 * de la mesa y botones grandes abajo. Solo puntos: el marcador se abona en créditos al terminar.
 */

const RECORD_KEY = "tonight_flipper_record";
// three.js se carga aparte, solo en la mesa del flipper y si el equipo tiene WebGL
const Flipper3D = dynamic(() => import("./Flipper3D"), { ssr: false, loading: () => null });

const LINES = ["La noche: enciende N·O·C·H·E y sube el multiplicador.", "La pista guarda la bola y paga 2.500.", "Solo puntos: al terminar, la casa te abona créditos."];

export default function FlipperMesa({ credits, addCredits }: { credits: number; addCredits: (delta: number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const partida = useRef<Partida>(nuevaPartida());
  const entrada = useRef<Entrada>({ izq: false, der: false, lanzar: false });
  const [hud, setHud] = useState({ puntaje: 0, bolas: BOLAS, mult: 1, enCarril: true });
  const [fin, setFin] = useState<{ puntaje: number; creditos: number; record: boolean } | null>(null);
  const [record, setRecord] = useState(0);
  const [aviso, setAviso] = useState("");

  useEffect(() => {
    try {
      setRecord(Number(localStorage.getItem(RECORD_KEY)) || 0);
    } catch {
      /* sin almacenamiento */
    }
  }, []);

  const sonar = useCallback((ev: Evento[]) => {
    for (const e of new Set(ev)) {
      if (e === "parachoques") {
        audioEffects.playPop();
        audioEffects.triggerHaptic(8);
      } else if (e === "goma") audioEffects.playTick(520, 0.04);
      else if (e === "aleta") audioEffects.playTick(180, 0.03);
      else if (e === "carril" || e === "blanco") audioEffects.playCoin();
      else if (e === "noche" || e === "blancos") {
        audioEffects.playJackpot();
        setAviso(e === "noche" ? "¡NOCHE! Sube el multiplicador." : "¡Los tres blancos!");
      } else if (e === "pozo") {
        audioEffects.playSuccessChime();
        setAviso("La pista guardó la bola: 2.500.");
      } else if (e === "salvada") setAviso("Te la devuelvo: lanza otra vez.");
      else if (e === "perdida") {
        audioEffects.playBuzz();
        audioEffects.triggerHaptic(40);
      }
    }
  }, []);

  const terminar = useCallback(() => {
    const m = partida.current;
    const creditos = creditosPorPuntaje(m.puntaje);
    let esRecord = false;
    setRecord((r) => {
      esRecord = m.puntaje > r;
      if (esRecord) {
        try {
          localStorage.setItem(RECORD_KEY, String(m.puntaje));
        } catch {
          /* solo por esta visita */
        }
        return m.puntaje;
      }
      return r;
    });
    if (creditos > 0) addCredits(creditos);
    setFin({ puntaje: m.puntaje, creditos, record: esRecord });
    setAviso(`Fin de la partida: ${m.puntaje.toLocaleString("es-CL")} puntos.`);
  }, [addCredits]);

  const soltarLanzador = useCallback(() => {
    entrada.current.lanzar = false;
    sonar(lanzar(partida.current));
  }, [sonar]);

  // Un paso de la partida (lo llama el ciclo 2D o el 3D): simular, sonar y, de vez en cuando, mostrar el marcador
  const marcador = useRef(0);
  const tick = useCallback(
    (ms: number) => {
      const m = partida.current;
      const ev = avanzar(m, entrada.current, ms);
      if (ev.length) sonar(ev);
      if (ev.includes("fin")) terminar();
      const ahora = performance.now();
      if (ahora - marcador.current > 120) {
        marcador.current = ahora;
        setHud((h) => (h.puntaje === m.puntaje && h.bolas === m.bolas && h.mult === m.multiplicador && h.enCarril === m.enCarril ? h : { puntaje: m.puntaje, bolas: m.bolas, mult: m.multiplicador, enCarril: m.enCarril }));
      }
    },
    [sonar, terminar],
  );

  // 3D si el equipo tiene WebGL; si no, la mesa en 2D (misma partida, mismo juego)
  const [modo, setModo] = useState<"2d" | "3d" | null>(null);
  const [small, setSmall] = useState(false);
  useEffect(() => {
    setSmall(window.matchMedia("(max-width: 700px)").matches);
    let gl = false;
    try {
      const c = document.createElement("canvas");
      const ctx = (c.getContext("webgl2") || c.getContext("webgl")) as WebGLRenderingContext | null;
      gl = !!ctx;
      ctx?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      gl = false;
    }
    setModo(gl ? "3d" : "2d");
  }, []);

  // El ciclo 2D: simular y dibujar en el canvas
  useEffect(() => {
    if (modo !== "2d") return;
    const el = canvas.current;
    if (!el) return;
    const g = el.getContext("2d");
    if (!g) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let escala = 1;
    let fondo: HTMLCanvasElement | null = null;
    const medir = () => {
      const r = el.getBoundingClientRect();
      escala = (r.width / MESA_W) * Math.min(2, window.devicePixelRatio || 1);
      el.width = Math.round(MESA_W * escala);
      el.height = Math.round(MESA_H * escala);
      fondo = pintarFondo(escala);
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    const estela: { x: number; y: number }[] = [];
    let antes = performance.now();
    let raf = 0;
    const ciclo = (ahora: number) => {
      tick(ahora - antes);
      antes = ahora;
      const m = partida.current;
      estela.push({ ...m.bola.p });
      if (estela.length > 6) estela.shift();
      if (fondo) dibujar(g, m, fondo, escala, estela, reduce);
      raf = requestAnimationFrame(ciclo);
    };
    raf = requestAnimationFrame(ciclo);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [modo, tick]);

  // Teclado: ← → (o Z y M) las aletas; espacio o ↓ carga y suelta el lanzador
  useEffect(() => {
    const izq = (k: string) => k === "ArrowLeft" || k === "z" || k === "Z";
    const der = (k: string) => k === "ArrowRight" || k === "m" || k === "M" || k === "/";
    const lan = (k: string) => k === " " || k === "ArrowDown" || k === "Enter";
    const enCampo = (t: EventTarget | null) => t instanceof HTMLElement && (t.closest("input, textarea, select, [contenteditable]") || (t.closest("button, a") && t !== canvas.current));
    const down = (e: KeyboardEvent) => {
      if (enCampo(e.target) && !izq(e.key) && !der(e.key)) return;
      if (izq(e.key)) entrada.current.izq = true;
      else if (der(e.key)) entrada.current.der = true;
      else if (lan(e.key)) entrada.current.lanzar = true;
      else return;
      e.preventDefault();
    };
    const up = (e: KeyboardEvent) => {
      if (izq(e.key)) entrada.current.izq = false;
      else if (der(e.key)) entrada.current.der = false;
      else if (lan(e.key) && entrada.current.lanzar) soltarLanzador();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [soltarLanzador]);

  // Toques sobre la mesa: la mitad izquierda mueve la aleta izquierda, la derecha la derecha (y lanza si la bola espera)
  const dedos = useRef(new Map<number, "izq" | "der">());
  const tocar = (e: React.PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const lado = e.clientX - r.left < r.width / 2 ? "izq" : "der";
    e.currentTarget.setPointerCapture(e.pointerId);
    dedos.current.set(e.pointerId, lado);
    if (lado === "der" && partida.current.enCarril) entrada.current.lanzar = true;
    else entrada.current[lado] = true;
  };
  const soltar = (e: React.PointerEvent<HTMLElement>) => {
    const lado = dedos.current.get(e.pointerId);
    dedos.current.delete(e.pointerId);
    if (!lado) return;
    if (lado === "der" && entrada.current.lanzar) soltarLanzador();
    if (![...dedos.current.values()].includes(lado)) entrada.current[lado] = false;
  };

  const otra = () => {
    partida.current = nuevaPartida();
    setFin(null);
    setAviso("");
    canvas.current?.focus();
  };

  const boton = (lado: "izq" | "der") => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      entrada.current[lado] = true;
    },
    onPointerUp: () => (entrada.current[lado] = false),
    onPointerLeave: () => (entrada.current[lado] = false),
    onPointerCancel: () => (entrada.current[lado] = false),
  });

  return (
    <MesaShell id="flipper" title="La noche" credits={credits} lines={LINES} host="abajo">
      <div className="mx-auto mt-2 flex w-full max-w-5xl flex-col items-center gap-4 lg:flex-row lg:items-start lg:justify-center lg:gap-8">
        {/* Marcador: el panel de luces del flipper */}
        <div className="flipper-panel order-1 flex w-full max-w-[min(92vw,26rem)] items-center justify-between gap-3 rounded-2xl px-4 py-2 lg:order-2 lg:w-64 lg:flex-col lg:items-stretch lg:py-5">
          <div>
            <p className="text-[0.65rem] font-bold uppercase tracking-[0.2em] text-[#ECC85F]/70">Puntaje</p>
            <p className="font-led text-2xl font-bold tracking-[0.12em] text-[#FCD98A] lg:text-3xl">{hud.puntaje.toLocaleString("es-CL")}</p>
          </div>
          <div className="flex gap-4 lg:justify-between">
            <div>
              <p className="text-[0.65rem] font-bold uppercase tracking-[0.2em] text-[#ECC85F]/70">Bola</p>
              <p className="font-led text-lg font-bold text-white">{fin ? "—" : `${BOLAS - hud.bolas + 1}/${BOLAS}`}</p>
            </div>
            <div>
              <p className="text-[0.65rem] font-bold uppercase tracking-[0.2em] text-[#ECC85F]/70">Multi</p>
              <p className="font-led text-lg font-bold text-white">{hud.mult}×</p>
            </div>
          </div>
          <div className="hidden lg:block">
            <p className="text-[0.65rem] font-bold uppercase tracking-[0.2em] text-[#ECC85F]/70">Récord</p>
            <p className="font-led text-lg font-bold text-white/80">{record.toLocaleString("es-CL")}</p>
            <ul className="mt-4 space-y-1.5 text-xs text-[#F5F0E6]/70">
              <li>← / Z · aleta izquierda</li>
              <li>→ / M · aleta derecha</li>
              <li>Espacio · mantén y suelta para lanzar</li>
            </ul>
          </div>
        </div>

        {/* La mesa */}
        <div className="order-2 flex flex-col items-center gap-3 lg:order-1">
          <div className="flipper-gabinete relative rounded-[28px] p-2.5">
            {modo === "3d" ? (
              // La mesa en 3D, inclinada como un flipper de verdad; tocar cada mitad mueve su aleta
              <div
                tabIndex={0}
                role="img"
                aria-label={`Mesa de flipper «La noche». Puntaje ${hud.puntaje}. ${hud.enCarril ? "La bola espera en el lanzador." : "Bola en juego."}`}
                onPointerDown={tocar}
                onPointerUp={soltar}
                onPointerCancel={soltar}
                onContextMenu={(e) => e.preventDefault()}
                className="flipper-3d block w-[min(92vw,calc((100svh-19rem)*0.78))] lg:w-[min(92vw,calc(min(60svh,42rem)*0.78))] touch-none select-none overflow-hidden rounded-[20px] outline-none focus-visible:ring-2 focus-visible:ring-[#ECC85F]"
                style={{ aspectRatio: "0.78" }}
              >
                <Flipper3D partida={partida} onFrame={tick} small={small} />
              </div>
            ) : (
              <canvas
                ref={canvas}
                tabIndex={0}
                role="img"
                aria-label={`Mesa de flipper «La noche». Puntaje ${hud.puntaje}. ${hud.enCarril ? "La bola espera en el lanzador." : "Bola en juego."}`}
                onPointerDown={tocar}
                onPointerUp={soltar}
                onPointerCancel={soltar}
                onContextMenu={(e) => e.preventDefault()}
                className="block h-[min(64svh,44rem)] touch-none select-none rounded-[20px] outline-none focus-visible:ring-2 focus-visible:ring-[#ECC85F]"
                style={{ aspectRatio: `${MESA_W} / ${MESA_H}` }}
              />
            )}
            {hud.enCarril && !fin && (
              <p aria-hidden className="pointer-events-none absolute inset-x-2.5 bottom-4 hidden text-center text-xs font-bold text-[#FCD98A] [text-shadow:0_1px_6px_#000] [@media(pointer:coarse)]:block">
                Mantén el lado derecho y suelta para lanzar · cada lado mueve su aleta
              </p>
            )}
            {fin && (
              <div className="absolute inset-2.5 grid place-items-center rounded-[20px] bg-[#0b0406]/80 p-6 text-center backdrop-blur-sm">
                <div className="space-y-3">
                  <p className="text-xs font-bold uppercase tracking-[0.24em] text-[#ECC85F]">Fin de la partida</p>
                  <p className="font-led text-4xl font-bold text-[#FCD98A]">{fin.puntaje.toLocaleString("es-CL")}</p>
                  {fin.record && <p className="text-sm font-bold text-white">¡Récord de este teléfono!</p>}
                  <p className="text-sm text-[#F5F0E6]/80">{fin.creditos > 0 ? `La casa te abona ${fin.creditos} créditos.` : "Esta vez no alcanzó para créditos."}</p>
                  <button type="button" onClick={otra} className="mt-2 min-h-[48px] rounded-full bg-[#E4B853] px-6 font-black text-[#170507]">
                    Jugar otra
                  </button>
                </div>
              </div>
            )}
          </div>
          {/* Botones grandes para mouse y teclado; en pantallas táctiles la mesa misma es el control (cada mitad) */}
          <div className="grid w-full max-w-[min(92vw,26rem)] grid-cols-3 gap-2 [@media(pointer:coarse)]:hidden">
            <button type="button" aria-label="Aleta izquierda" {...boton("izq")} className="flipper-boton min-h-[56px] select-none rounded-2xl font-black text-[#170507]">
              ◀
            </button>
            <button
              type="button"
              disabled={!hud.enCarril || !!fin}
              onPointerDown={(e) => {
                e.preventDefault();
                entrada.current.lanzar = true;
              }}
              onPointerUp={soltarLanzador}
              onPointerLeave={() => entrada.current.lanzar && soltarLanzador()}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  entrada.current.lanzar = true;
                }
              }}
              onKeyUp={(e) => (e.key === "Enter" || e.key === " ") && soltarLanzador()}
              className="min-h-[56px] select-none rounded-2xl border border-[#ECC85F]/50 bg-[#170507]/80 text-sm font-black text-[#FCD98A] disabled:opacity-40"
            >
              Lanzar
            </button>
            <button type="button" aria-label="Aleta derecha" {...boton("der")} className="flipper-boton min-h-[56px] select-none rounded-2xl font-black text-[#170507]">
              ▶
            </button>
          </div>
          <p aria-live="polite" className="min-h-[1.25rem] text-center text-sm font-semibold text-[#FCD98A]">
            {aviso}
          </p>
        </div>
      </div>
    </MesaShell>
  );
}
