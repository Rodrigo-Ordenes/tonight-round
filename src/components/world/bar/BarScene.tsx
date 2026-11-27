"use client";

import React, { useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import DepthBackdrop from "../DepthBackdrop";
import { useWorld } from "../WorldProvider";
import { HOST_STROKES, sampleStroke } from "@/components/gateway/club3d/hostNeon";
import { BAR_ROOM, COUNTER_TOP, ESTACIONES_BARRA } from "./barRoom";
import { useBarDriver } from "./conductor";

/*
 * El bar en 3D: lo que tocas está modelado en código (el mesón de madera con su línea de neón, las estaciones sobre la
 * cubierta y la contrabarra iluminada), el host atiende detrás como letrero de neón y lo lejano es la foto real del bar
 * con su relieve. Para quien maneja, la contrabarra son jugos, aguas y bebidas. En el nivel 1 queda solo la foto: los
 * botones siguen sobre el lugar de cada estación.
 */

const NEON_A = new THREE.Color("#67AAFF");
const NEON_B = new THREE.Color("#B93EF3");
const MINT = new THREE.Color("#8CE3BE");

// Colores de las botellas (vidrio iluminado por detrás) y, para quien maneja, de los jugos y aguas
const BOTELLAS = ["#d9a441", "#9fd0e8", "#e8e2d0", "#6fae6a", "#c9873a", "#b8c7d9", "#8c5a2b", "#e3c26b", "#7a4fa0"];
const JUGOS = ["#f2d64b", "#9fe27a", "#dff3f7", "#f5e9a8", "#b6ecd0", "#e8f6ff"];

/** Pseudoazar estable (la contrabarra es siempre la misma) */
const rand = (i: number) => {
  const x = Math.sin(i * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

function BackBar({ driver }: { driver: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const rows = [1.42, 1.86, 2.3];
  const perRow = 24;
  const count = rows.length * perRow;
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    const palette = driver ? JUGOS : BOTELLAS;
    let i = 0;
    for (const [r, y] of rows.entries()) {
      for (let k = 0; k < perRow; k++, i++) {
        const h = driver ? 0.2 + rand(i) * 0.06 : 0.24 + rand(i) * 0.14;
        o.position.set(-2.75 + (k + 0.5) * (5.5 / perRow) + (rand(i + 7) - 0.5) * 0.04, y + h / 2, -1.95 + rand(i + 3) * 0.06 + r * 0.02);
        o.scale.set(driver ? 1.25 : 1, h / 0.3, driver ? 1.25 : 1);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
        m.setColorAt(i, c.set(palette[Math.floor(rand(i + 11) * palette.length)]));
      }
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [driver]);
  return (
    <group>
      {/* Pared de madera oscura con un resplandor cálido detrás de las botellas */}
      <mesh position={[0, 1.85, -2.14]}>
        <planeGeometry args={[6.4, 1.9]} />
        <meshStandardMaterial color="#140c10" roughness={0.8} />
      </mesh>
      {rows.map((y) => (
        <group key={y}>
          <mesh position={[0, y + 0.2, -2.1]}>
            <planeGeometry args={[5.8, 0.42]} />
            <meshBasicMaterial color="#f0b866" toneMapped={false} transparent opacity={0.16} />
          </mesh>
          <mesh position={[0, y - 0.015, -1.92]}>
            <boxGeometry args={[5.8, 0.03, 0.26]} />
            <meshStandardMaterial color="#2a1a14" roughness={0.4} metalness={0.3} />
          </mesh>
          {/* Tira de luz bajo la repisa */}
          <mesh position={[0, y - 0.035, -1.8]}>
            <boxGeometry args={[5.7, 0.008, 0.01]} />
            <meshBasicMaterial color="#ffd59a" toneMapped={false} />
          </mesh>
        </group>
      ))}
      {/* Vidrio iluminado desde atrás: sin luz propia de la escena, brilla con su color */}
      <instancedMesh ref={ref} args={[undefined, undefined, count]}>
        <cylinderGeometry args={[0.04, 0.045, 0.3, 10]} />
        <meshBasicMaterial transparent opacity={0.82} />
      </instancedMesh>
    </group>
  );
}

/** El host detrás del mesón, dibujado con sus trazos de neón (cm → m); respira y mira apenas hacia la estación elegida */
function BarHost() {
  const world = useWorld()!;
  const group = useRef<THREE.Group>(null);
  const tubes = useMemo(() => {
    const s = 0.0105;
    const top = 2.14;
    return HOST_STROKES.map((st, i) => {
      const pts = sampleStroke(st, 8).map(([x, y]) => new THREE.Vector3(x * s, top - y * s, (st.z ?? 0) * s));
      const curve = new THREE.CatmullRomCurve3(pts, !!st.closed);
      const geo = new THREE.TubeGeometry(curve, Math.max(8, pts.length * 2), 0.0055, 6, !!st.closed);
      const k = Math.min(1, Math.max(0, (top - pts[0].y) / 1));
      const color = st.tone === "mint" ? MINT.clone() : NEON_A.clone().lerp(NEON_B, k);
      return { key: i, geo, color };
    });
  }, []);
  useFrame(({ clock }, dt) => {
    const g = group.current;
    if (!g) return;
    const t = clock.elapsedTime;
    const est = ESTACIONES_BARRA.find((e) => e.id === world.view);
    const look = est ? THREE.MathUtils.clamp(est.x * 0.08, -0.25, 0.25) : 0;
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, look, 3, dt);
    g.position.y = Math.sin(t * 1.3) * 0.006;
  });
  return (
    <group position={[0.15, 0, -0.95]}>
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

function Counter() {
  return (
    <group>
      {/* Cuerpo del mesón y su cubierta de madera */}
      <mesh position={[0, COUNTER_TOP / 2 - 0.03, 0]}>
        <boxGeometry args={[6.4, COUNTER_TOP - 0.06, 0.7]} />
        <meshStandardMaterial color="#1a1016" roughness={0.6} metalness={0.2} />
      </mesh>
      <mesh position={[0, COUNTER_TOP - 0.03, 0.02]}>
        <boxGeometry args={[6.6, 0.06, 0.82]} />
        <meshStandardMaterial color="#5a3620" roughness={0.28} metalness={0.15} />
      </mesh>
      {/* Duelas verticales del frente, para que el mesón se lea como madera */}
      {Array.from({ length: 22 }, (_, i) => (
        <mesh key={i} position={[-3.05 + i * 0.29, COUNTER_TOP / 2 - 0.06, 0.352]}>
          <boxGeometry args={[0.012, COUNTER_TOP - 0.2, 0.004]} />
          <meshStandardMaterial color="#2a1a14" roughness={0.7} />
        </mesh>
      ))}
      {/* Línea de neón bajo el borde y el apoyapiés */}
      <mesh position={[0, COUNTER_TOP - 0.085, 0.42]}>
        <boxGeometry args={[6.3, 0.018, 0.01]} />
        <meshBasicMaterial color="#B93EF3" toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.22, 0.5]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.022, 0.022, 6.2, 12]} />
        <meshStandardMaterial color="#c9a45c" metalness={0.9} roughness={0.25} />
      </mesh>
    </group>
  );
}

/** Una estación sobre la barra: brilla al pasar o al elegirla; tocarla elige su vista (los enlaces van por su botón) */
function Station({ id, x, children }: { id: string; x: number; children: (glow: (m: THREE.MeshStandardMaterial | null) => void) => React.ReactNode }) {
  const world = useWorld()!;
  const mats = useRef<THREE.MeshStandardMaterial[]>([]);
  const [hover, setHover] = useState(false);
  const isView = id in BAR_ROOM.viewpoints;
  const on = world.view === id || (id === "recetario" && (world.view === "sinalcohol" || world.view === "diccionario"));
  useFrame((_, dt) => {
    for (const m of mats.current) m.emissiveIntensity = THREE.MathUtils.damp(m.emissiveIntensity, on || hover ? 0.55 : 0.08, 6, dt);
  });
  const glow = (m: THREE.MeshStandardMaterial | null) => {
    if (m && !mats.current.includes(m)) mats.current.push(m);
  };
  return (
    <group
      position={[x, COUNTER_TOP, 0.08]}
      onClick={(e) => {
        e.stopPropagation();
        if (e.delta > 8 || !isView) return;
        world.go(id);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHover(true);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        setHover(false);
        document.body.style.cursor = "";
      }}
    >
      {children(glow)}
    </group>
  );
}

const metal = { color: "#cfd3da", metalness: 0.95, roughness: 0.22, emissive: "#B93EF3" } as const;

function Stations() {
  const x = Object.fromEntries(ESTACIONES_BARRA.map((e) => [e.id, e.x]));
  return (
    <>
      {/* Coctelera: «Lo que hay en la mesa» */}
      <Station id="preparar" x={x.preparar}>
        {(glow) => (
          <>
            <mesh position={[0, 0.15, 0]}>
              <cylinderGeometry args={[0.065, 0.055, 0.3, 24]} />
              <meshStandardMaterial ref={glow} {...metal} />
            </mesh>
            <mesh position={[0, 0.34, 0]}>
              <coneGeometry args={[0.062, 0.09, 24]} />
              <meshStandardMaterial ref={glow} {...metal} />
            </mesh>
          </>
        )}
      </Station>
      {/* La carta abierta: «Recetario» (con «Sin alcohol» y el Diccionario adentro) */}
      <Station id="recetario" x={x.recetario}>
        {(glow) => (
          <group rotation={[0, 0.18, 0]}>
            <mesh position={[-0.105, 0.012, 0]} rotation={[0, 0, 0.06]}>
              <boxGeometry args={[0.2, 0.012, 0.28]} />
              <meshStandardMaterial ref={glow} color="#f3ead6" roughness={0.8} emissive="#67AAFF" />
            </mesh>
            <mesh position={[0.105, 0.012, 0]} rotation={[0, 0, -0.06]}>
              <boxGeometry args={[0.2, 0.012, 0.28]} />
              <meshStandardMaterial ref={glow} color="#f3ead6" roughness={0.8} emissive="#67AAFF" />
            </mesh>
            <mesh position={[0, 0.004, 0]}>
              <boxGeometry args={[0.43, 0.008, 0.3]} />
              <meshStandardMaterial color="#3b1d3f" roughness={0.6} />
            </mesh>
          </group>
        )}
      </Station>
      {/* Vaso alto con su regla: «Piscolómetro» */}
      <Station id="piscolometro" x={x.piscolometro}>
        {(glow) => (
          <>
            <mesh position={[0, 0.13, 0]}>
              <cylinderGeometry args={[0.05, 0.045, 0.26, 24, 1, true]} />
              <meshStandardMaterial ref={glow} color="#dfe9f2" transparent opacity={0.28} roughness={0.05} emissive="#8CE3BE" side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[0, 0.085, 0]}>
              <cylinderGeometry args={[0.044, 0.04, 0.16, 24]} />
              <meshStandardMaterial color="#5b2e1c" transparent opacity={0.78} roughness={0.2} />
            </mesh>
            <mesh position={[0.075, 0.14, 0]}>
              <boxGeometry args={[0.012, 0.28, 0.02]} />
              <meshStandardMaterial ref={glow} color="#ECC85F" emissive="#ECC85F" metalness={0.6} roughness={0.3} />
            </mesh>
          </>
        )}
      </Station>
      {/* Reloj de arena: «¿En cuánto se me pasa?» */}
      <Station id="tiempo" x={x.tiempo}>
        {(glow) => (
          <>
            <mesh position={[0, 0.215, 0]} rotation={[Math.PI, 0, 0]}>
              <coneGeometry args={[0.07, 0.13, 20, 1, true]} />
              <meshStandardMaterial ref={glow} color="#dfe9f2" transparent opacity={0.35} emissive="#67AAFF" side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[0, 0.085, 0]}>
              <coneGeometry args={[0.07, 0.13, 20, 1, true]} />
              <meshStandardMaterial ref={glow} color="#dfe9f2" transparent opacity={0.35} emissive="#67AAFF" side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[0, 0.05, 0]}>
              <coneGeometry args={[0.05, 0.06, 20]} />
              <meshStandardMaterial color="#e6cf98" roughness={0.9} />
            </mesh>
            {[0.01, 0.29].map((y) => (
              <mesh key={y} position={[0, y, 0]}>
                <cylinderGeometry args={[0.085, 0.085, 0.02, 20]} />
                <meshStandardMaterial color="#4a2c1a" roughness={0.4} />
              </mesh>
            ))}
          </>
        )}
      </Station>
      {/* Posavasos apilados: «Mitos y verdades» */}
      <Station id="mitos" x={x.mitos}>
        {(glow) => (
          <>
            {[0, 1, 2].map((k) => (
              <mesh key={k} position={[k * 0.012, 0.006 + k * 0.012, -k * 0.01]} rotation={[0, k * 0.4, 0]}>
                <cylinderGeometry args={[0.11, 0.11, 0.01, 32]} />
                <meshStandardMaterial ref={glow} color={k === 2 ? "#f3ead6" : "#2a1630"} emissive="#B93EF3" roughness={0.7} />
              </mesh>
            ))}
          </>
        )}
      </Station>
    </>
  );
}

export default function BarScene() {
  const world = useWorld()!;
  const driver = useBarDriver();
  const full = world.sceneLevel === 2;
  return (
    <>
      <fog attach="fog" args={["#07060c", 7, 22]} />
      <DepthBackdrop name="bar" position={[0, 2.3, -6.5]} width={16} dim={0.5} />
      {full && (
        <>
          <BackBar driver={driver} />
          <BarHost />
          <Counter />
          <Stations />
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 1]}>
            <planeGeometry args={[14, 8]} />
            <meshStandardMaterial color="#0b090f" roughness={0.45} metalness={0.4} />
          </mesh>
        </>
      )}
      <ambientLight intensity={0.4} />
      <pointLight position={[0, 2.6, 1.4]} intensity={20} distance={7} color="#ffd9a0" />
      <pointLight position={[-2.6, 2.2, 1.8]} intensity={10} distance={8} color="#67AAFF" />
      <pointLight position={[2.4, 2.4, -0.6]} intensity={12} distance={8} color="#B93EF3" />
    </>
  );
}
