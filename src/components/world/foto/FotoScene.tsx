"use client";

import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Sparkles } from "@react-three/drei";
import DepthBackdrop from "../DepthBackdrop";
import { useWorld } from "../WorldProvider";
import { FOTO_DISP, FOTO_H, FOTO_W, type FotoEscena, spotAt } from "./fotoRoom";

/*
 * La escena de un apartado fotográfico: la foto real con su relieve llenando la vista, polvo en la luz y, sobre cada
 * objeto que se puede elegir, un punto de luz que respira (más vivo al pasar o al elegirlo). Lo demás (los botones con
 * su nombre, la herramienta) es la capa DOM de siempre. En el nivel 1 no hay posproceso, pero se ve igual.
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

function Luz({ ids, at, halo, k }: { ids: readonly string[]; at: [number, number, number]; halo: THREE.Texture; k: number }) {
  const world = useWorld()!;
  const sprite = useRef<THREE.Sprite>(null);
  const on = world.view !== null && ids.includes(world.view);
  useFrame(({ clock }, dt) => {
    const s = sprite.current;
    if (!s) return;
    const breathe = 0.85 + Math.sin(clock.elapsedTime * 1.6 + k * 1.7) * 0.15;
    const target = (on ? 1.15 : 0.62) * breathe;
    const cur = THREE.MathUtils.damp(s.scale.x, target, 5, dt);
    s.scale.setScalar(cur);
    (s.material as THREE.SpriteMaterial).opacity = THREE.MathUtils.damp((s.material as THREE.SpriteMaterial).opacity, on ? 0.95 : 0.7, 5, dt);
  });
  return (
    <sprite ref={sprite} position={[at[0], at[1], at[2] + 0.15]} scale={0.6}>
      <spriteMaterial map={halo} transparent opacity={0.7} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </sprite>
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
  return function FotoScene() {
    const world = useWorld()!;
    const halo = useHalo(tono);
    const full = world.sceneLevel === 2;
    return (
      <>
        <DepthBackdrop name={escena.foto} position={[0, 0, 0]} width={FOTO_W} disp={FOTO_DISP} dim={0.82} />
        {luces.map((l, k) => (
          <Luz key={l.ids[0]} ids={l.ids} at={l.at} halo={halo} k={k} />
        ))}
        {/* Polvo en suspensión delante de la foto: la luz del lugar se vuelve aire */}
        {full && <Sparkles count={70} scale={[FOTO_W * 0.8, FOTO_H * 0.8, 3]} position={[0, 0, 2.2]} size={2.2} speed={0.18} opacity={0.45} color={tono} />}
      </>
    );
  };
}
