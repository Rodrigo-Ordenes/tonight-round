"use client";

import React from "react";
import dynamic from "next/dynamic";
import { WorldProvider } from "../WorldProvider";
import { BAR_ROOM } from "./barRoom";

// La escena 3D se carga aparte y solo si el equipo da para el 3D: en el nivel 0 el bar es el SectionStage de hoy
const BarScene = dynamic(() => import("./BarScene"), { ssr: false, loading: () => null });

/** El mundo del bar: el mesón en 3D, el host de cantinero y la foto real del bar al fondo */
export default function BarWorld({ children }: { children: React.ReactNode }) {
  return (
    <WorldProvider room={BAR_ROOM} Scene={BarScene}>
      {children}
    </WorldProvider>
  );
}
