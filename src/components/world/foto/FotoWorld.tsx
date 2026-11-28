"use client";

import React from "react";
import dynamic from "next/dynamic";
import { WorldProvider } from "../WorldProvider";
import { BAR_FOTO, CASINO_FOTO, JUEGOS_FOTO, MUSICA_FOTO, SALA_FOTO } from "./escenas";

/*
 * El mundo fotorreal de un apartado: la foto real con relieve y sus puntos de luz (three.js se carga aparte, solo si el
 * equipo da para el 3D; en el nivel 0 el apartado es el SectionStage de siempre).
 */

const load = (k: "BarFotoScene" | "CasinoFotoScene" | "SalaFotoScene" | "MusicaFotoScene" | "JuegosFotoScene") =>
  dynamic(() => import("./scenes").then((m) => m[k]), { ssr: false, loading: () => null });

const LUGARES = {
  bar: { room: BAR_FOTO, Scene: load("BarFotoScene") },
  casino: { room: CASINO_FOTO, Scene: load("CasinoFotoScene") },
  sala: { room: SALA_FOTO, Scene: load("SalaFotoScene") },
  musica: { room: MUSICA_FOTO, Scene: load("MusicaFotoScene") },
  juegos: { room: JUEGOS_FOTO, Scene: load("JuegosFotoScene") },
} as const;

export type Lugar = keyof typeof LUGARES;

export default function FotoWorld({ lugar, children }: { lugar: Lugar; children: React.ReactNode }) {
  const { room, Scene } = LUGARES[lugar];
  return (
    <WorldProvider room={room} Scene={Scene}>
      {children}
    </WorldProvider>
  );
}
