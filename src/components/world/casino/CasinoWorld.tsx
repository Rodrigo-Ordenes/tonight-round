"use client";

import React from "react";
import dynamic from "next/dynamic";
import { WorldProvider } from "../WorldProvider";
import { CASINO_ROOM } from "./casinoRoom";

// La escena 3D se carga aparte y solo si el equipo da para el 3D: en el nivel 0 el casino es el de hoy
const CasinoScene = dynamic(() => import("./CasinoScene"), { ssr: false, loading: () => null });

/** El mundo del casino: vive en su layout, así el piso y las mesas comparten el mismo lienzo (sentarse no corta) */
export default function CasinoWorld({ children }: { children: React.ReactNode }) {
  return (
    <WorldProvider room={CASINO_ROOM} Scene={CasinoScene}>
      {children}
    </WorldProvider>
  );
}
