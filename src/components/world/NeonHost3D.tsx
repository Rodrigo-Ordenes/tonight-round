"use client";

import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { HOST_STROKES, sampleStroke } from "@/components/gateway/club3d/hostNeon";
import type { Vec3 } from "./types";

/*
 * El host de Tonight en 3D, quieto y atento: sus trazos de neón (los de hostNeon) como tubos que brillan, de cantinero
 * detrás del mesón o de crupier en oro en el casino. Respira y gira apenas hacia donde está la persona (`look`, en
 * radianes). Sin la animación de la entrada (esa es del club).
 */

const PALETAS = {
  neon: { a: "#67AAFF", b: "#B93EF3", detalle: "#8CE3BE" },
  oro: { a: "#F7E3A1", b: "#B8902F", detalle: "#F2C230" },
} as const;

export default function NeonHost3D({ position, look = 0, palette = "neon", scale = 0.0105 }: { position: Vec3; look?: number; palette?: keyof typeof PALETAS; scale?: number }) {
  const group = useRef<THREE.Group>(null);
  const tubes = useMemo(() => {
    const p = PALETAS[palette];
    const a = new THREE.Color(p.a);
    const b = new THREE.Color(p.b);
    const detalle = new THREE.Color(p.detalle);
    const top = 95 * scale;
    return HOST_STROKES.map((st, i) => {
      const pts = sampleStroke(st, 8).map(([x, y]) => new THREE.Vector3(x * scale, top - y * scale, (st.z ?? 0) * scale));
      const curve = new THREE.CatmullRomCurve3(pts, !!st.closed);
      const geo = new THREE.TubeGeometry(curve, Math.max(8, pts.length * 2), 0.0055, 6, !!st.closed);
      const k = Math.min(1, Math.max(0, (top - pts[0].y) / top));
      return { key: i, geo, color: st.tone === "mint" ? detalle : a.clone().lerp(b, k) };
    });
  }, [palette, scale]);
  useFrame(({ clock }, dt) => {
    const g = group.current;
    if (!g) return;
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, look, 3, dt);
    g.position.y = Math.sin(clock.elapsedTime * 1.3) * 0.006;
  });
  return (
    <group position={position as [number, number, number]}>
      <group ref={group}>
        {tubes.map((t) => (
          <mesh key={t.key} geometry={t.geo}>
            <meshBasicMaterial color={t.color} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
