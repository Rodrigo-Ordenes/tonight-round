import React from "react";
import FotoWorld from "@/components/world/foto/FotoWorld";

// El casino en primera persona: el mundo vive en el layout, así el piso y cada mesa comparten el mismo lienzo y
// sentarse a jugar no corta la escena
export default function CasinoLayout({ children }: { children: React.ReactNode }) {
  return <FotoWorld lugar="casino">{children}</FotoWorld>;
}
