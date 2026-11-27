import React, { Suspense } from "react";
import BarSection from "@/components/rooms/BarSection";
import BarWorld from "@/components/world/bar/BarWorld";

// El bar en primera persona: el mundo (3D si el equipo da) envuelve la sección de siempre
export default function BarPage() {
  return (
    <Suspense fallback={<div className="min-h-[60dvh]" />}>
      <BarWorld>
        <BarSection />
      </BarWorld>
    </Suspense>
  );
}
