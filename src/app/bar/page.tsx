import React, { Suspense } from "react";
import BarSection from "@/components/rooms/BarSection";
import FotoWorld from "@/components/world/foto/FotoWorld";

// El bar en primera persona: la foto real con relieve (si el equipo da) envuelve la sección de siempre
export default function BarPage() {
  return (
    <Suspense fallback={<div className="min-h-[60dvh]" />}>
      <FotoWorld lugar="bar">
        <BarSection />
      </FotoWorld>
    </Suspense>
  );
}
