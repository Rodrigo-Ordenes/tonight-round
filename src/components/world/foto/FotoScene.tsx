"use client";

import React, { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Sparkles } from "@react-three/drei";
import DepthBackdrop from "../DepthBackdrop";
import { useWorld } from "../WorldProvider";
import { clubAudio } from "@/components/gateway/club3d/clubAudio";
import type { Ambiente } from "@/components/ui/AmbientPhoto";
import { CERCA_DIST, cercaPara, focoPara, FOTO_DISP, FOTO_H, FOTO_W, type FotoEscena, latido, spotAt } from "./fotoRoom";

/*
 * La escena de un apartado fotográfico: la foto real con su relieve llenando la vista y, encima, lo que la vuelve un
 * lugar (V15): su vida enmascarada (fase 1), el foco que sigue a la cámara al acercarse (fase 2), el primer plano del
 * objeto al llegar (fase 3) y las luces que laten con el club (fase 4). Sobre cada objeto elegible, un punto de luz
 * que respira. Lo demás (los botones con su nombre, la herramienta) es la capa DOM de siempre.
 */

/** Un halo suave (textura generada, sin archivos) */
function useHalo(color: string) {
  return useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, "rgba(255,255,255,1)");
    grd.addColorStop(0.18, color);
    grd.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [color]);
}

/** El latido del lugar (0–1): el del club, o en el casino el de su lounge (su propio tempo aunque no suene) */
function makePulso(tempo: FotoEscena["tempo"]) {
  const SPB_CASINO = 60 / 96;
  return () => {
    const now = performance.now();
    const beat = tempo === "casino" && !clubAudio.on ? now / 1000 / SPB_CASINO : clubAudio.beat(now);
    return latido(beat) * 0.6;
  };
}

function Luz({ ids, at, halo, k, pulso }: { ids: readonly string[]; at: [number, number, number]; halo: THREE.Texture; k: number; pulso: () => number }) {
  const world = useWorld()!;
  const sprite = useRef<THREE.Sprite>(null);
  const on = world.view !== null && ids.includes(world.view);
  useFrame(({ clock }, dt) => {
    const s = sprite.current;
    if (!s) return;
    const breathe = world.reduce ? 1 : 0.85 + Math.sin(clock.elapsedTime * 1.6 + k * 1.7) * 0.15 + pulso() * 0.25;
    const target = (on ? 1.15 : 0.62) * breathe;
    s.scale.setScalar(THREE.MathUtils.damp(s.scale.x, target, 5, dt));
    const m = s.material as THREE.SpriteMaterial;
    m.opacity = THREE.MathUtils.damp(m.opacity, on ? 0.95 : 0.7, 5, dt);
  });
  return (
    <sprite ref={sprite} position={[at[0], at[1], at[2] + 0.15]} scale={0.6}>
      <spriteMaterial map={halo} transparent opacity={0.7} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </sprite>
  );
}

/**
 * Fase 3: el primer plano del objeto. Al llegar la cámara a la estación, una foto de cerca (con su propio relieve) entra
 * fundida justo delante de ella y llena la vista; al volver, se desvanece. No es un zoom: es otra foto, nítida.
 */
function PrimerPlano({ escena }: { escena: FotoEscena }) {
  const world = useWorld()!;
  const cerca = cercaPara(escena, world.view);
  const [ultima, setUltima] = useState<{ foto: Ambiente; view: string } | null>(null);
  if (cerca && world.view && (ultima?.foto !== cerca || ultima.view !== world.view)) setUltima({ foto: cerca, view: world.view });
  if (!ultima) return null;
  const vp = world.room.viewpoints[ultima.view];
  if (!vp) return null;
  const visible = cerca === ultima.foto && world.arrived;
  // Justo delante del objeto: a esta distancia, una foto de 6,4 m de ancho cubre la vista hasta 2:1
  return (
    <DepthBackdrop
      key={ultima.foto}
      name={ultima.foto}
      position={[vp.position[0], vp.position[1], vp.position[2] - CERCA_DIST + 0.3]}
      width={6.4}
      disp={0.55}
      dim={0.88}
      vida={escena.vida === "brillo" || escena.vida === "luces" ? escena.vida : undefined}
      opacity={visible ? 1 : 0}
    />
  );
}

export function makeFotoScene(escena: FotoEscena, tono: string) {
  // Una luz por lugar: opciones que comparten objeto (crear/entrar, sonar/pausa) y vistas alias encienden la misma
  const luces: { ids: string[]; at: [number, number, number] }[] = [];
  for (const s of escena.spots) {
    const same = luces.find((l) => l.ids.some((id) => escena.spots.find((x) => x.id === id && x.u === s.u && x.v === s.v)));
    const alias = Object.entries(escena.alias ?? {}).filter(([, to]) => to === s.id).map(([v]) => v);
    if (same) same.ids.push(s.id, ...alias);
    else luces.push({ ids: [s.id, ...alias], at: spotAt(s) });
  }
  const pulso = makePulso(escena.tempo);
  return function FotoScene() {
    const world = useWorld()!;
    const halo = useHalo(tono);
    const full = world.sceneLevel === 2;
    const foco = focoPara(escena, world.view);
    return (
      <>
        <DepthBackdrop name={escena.foto} position={[0, 0, 0]} width={FOTO_W} disp={FOTO_DISP} dim={0.82} vida={escena.vida} foco={foco} pulso={pulso} entra={false} />
        <PrimerPlano escena={escena} />
        {luces.map((l, k) => (
          <Luz key={l.ids[0]} ids={l.ids} at={l.at} halo={halo} k={k} pulso={pulso} />
        ))}
        {/* Polvo en suspensión delante de la foto: la luz del lugar se vuelve aire (no con movimiento reducido) */}
        {full && !world.reduce && <Sparkles count={70} scale={[FOTO_W * 0.8, FOTO_H * 0.8, 3]} position={[0, 0, 2.2]} size={2.2} speed={0.18} opacity={0.45} color={tono} />}
      </>
    );
  };
}
