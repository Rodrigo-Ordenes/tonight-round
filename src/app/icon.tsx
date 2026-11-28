import { ImageResponse } from "next/og";
import { Mark } from "@/lib/og/brand";

/** Íconos PNG para el manifest de la PWA (Android pide PNG de 192 y 512). */
export function generateImageMetadata() {
  return [
    { id: "192", size: { width: 192, height: 192 }, contentType: "image/png" },
    { id: "512", size: { width: 512, height: 512 }, contentType: "image/png" },
    // Maskable: Android recorta el ícono en círculo o gota; el logo queda dentro de la zona segura (80 % central)
    { id: "512m", size: { width: 512, height: 512 }, contentType: "image/png" },
  ];
}

export default function Icon({ id }: { id: string }) {
  const maskable = id.endsWith("m");
  const px = parseInt(id, 10);
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#090A0D" }}>
      <Mark size={Math.round(px * (maskable ? 0.52 : 0.66))} />
    </div>,
    { width: px, height: px }
  );
}
