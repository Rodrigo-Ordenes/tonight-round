"use client";

import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import { ALETA_R, BOLA_R, type Aleta } from "@/lib/flipper/fisica";
import { BLANCOS, BOLA_EN_CARRIL, COMPUERTA, GOMAS, MESA_H, MESA_W, PARACHOQUES, PAREDES, type Partida } from "@/lib/flipper/mesa";
import { dibujarLuces, MORADO, NEON, ORO, pintarFondo } from "./flipperDibujo";

/*
 * «La noche» en 3D: la misma partida (la física es la de src/lib/flipper, en el plano de la mesa) vista desde el jugador
 * con la mesa inclinada, como un flipper de verdad. El paño y sus luces son la textura de la mesa (se repinta solo cuando
 * cambia una luz); encima, piezas con volumen y materiales físicos: rieles dorados, parachoques que se encienden, gomas
 * de plástico translúcido, aletas de goma y una bola de cromo que refleja la sala. Reflejos con luces de estudio propias
 * (Lightformer, sin descargar nada) y brillo neón con Bloom. Sin WebGL, FlipperMesa dibuja la mesa en 2D.
 */

const U = 1 / 100;
const X = (x: number) => (x - MESA_W / 2) * U;
const Z = (y: number) => (y - MESA_H / 2) * U;
const ALTO_PARED = 0.16;
const ESCALA_TEX = 2.5;

const oroMat = new THREE.MeshStandardMaterial({ color: "#d4af37", metalness: 1, roughness: 0.26 });
const cromoMat = new THREE.MeshStandardMaterial({ color: "#e9eef7", metalness: 1, roughness: 0.12 });

/** Firma de lo que se ve en la textura: si no cambia, no se repinta */
const firma = (m: Partida) =>
  [
    Math.floor(m.reloj / 110),
    m.carriles.join(""),
    m.blancos.join(""),
    m.multiplicador,
    m.luz.pozo > 0 ? Math.floor(m.reloj / 60) : 0,
    m.luz.noche > 0 ? Math.floor(m.luz.noche / 120) : -1,
    m.luz.parachoques.some((x) => x > 0) ? 1 : 0,
    m.enCarril ? 1 : 0,
    m.reloj < m.salvadaHasta ? Math.floor(m.reloj / 250) % 2 : 2,
  ].join("|");

/** La mesa: el paño pintado con sus luces como textura (y como emisión, para que las lámparas brillen) */
function Pano({ partida }: { partida: React.RefObject<Partida> }) {
  const { fondo, canvas, tex } = useMemo(() => {
    const fondo = pintarFondo(ESCALA_TEX);
    const canvas = document.createElement("canvas");
    canvas.width = fondo.width;
    canvas.height = fondo.height;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return { fondo, canvas, tex };
  }, []);
  const ultima = useRef("");
  useFrame(() => {
    const m = partida.current;
    const f = firma(m);
    if (f === ultima.current) return;
    ultima.current = f;
    const g = canvas.getContext("2d")!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(fondo, 0, 0);
    g.setTransform(ESCALA_TEX, 0, 0, ESCALA_TEX, 0, 0);
    dibujarLuces(g, m);
    tex.needsUpdate = true;
  });
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <mesh rotation-x={-Math.PI / 2} receiveShadow>
      <planeGeometry args={[MESA_W * U, MESA_H * U]} />
      <meshStandardMaterial color="#000000" emissiveMap={tex} emissive="#ffffff" emissiveIntensity={1.05} roughness={0.42} metalness={0.2} toneMapped={false} />
    </mesh>
  );
}

/** Los rieles dorados: una caja por segmento de pared, todas en una sola malla instanciada */
function Paredes() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const segs = useMemo(() => [...PAREDES], []);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    segs.forEach((s, i) => {
      const dx = X(s.b.x) - X(s.a.x);
      const dz = Z(s.b.y) - Z(s.a.y);
      const largo = Math.hypot(dx, dz) + 0.04;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.atan2(dz, dx));
      m.compose(new THREE.Vector3((X(s.a.x) + X(s.b.x)) / 2, ALTO_PARED / 2, (Z(s.a.y) + Z(s.b.y)) / 2), q, new THREE.Vector3(largo, ALTO_PARED, 0.045));
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [segs]);
  return (
    <>
      <instancedMesh ref={ref} args={[undefined, undefined, segs.length]} material={oroMat}>
        <boxGeometry />
      </instancedMesh>
      {/* La compuerta del carril, plateada */}
      <mesh
        material={cromoMat}
        position={[(X(COMPUERTA.a.x) + X(COMPUERTA.b.x)) / 2, 0.05, (Z(COMPUERTA.a.y) + Z(COMPUERTA.b.y)) / 2]}
        rotation-y={-Math.atan2(Z(COMPUERTA.b.y) - Z(COMPUERTA.a.y), X(COMPUERTA.b.x) - X(COMPUERTA.a.x))}
      >
        <boxGeometry args={[Math.hypot(X(COMPUERTA.b.x) - X(COMPUERTA.a.x), Z(COMPUERTA.b.y) - Z(COMPUERTA.a.y)), 0.02, 0.02]} />
      </mesh>
    </>
  );
}

/** Parachoques: base metálica, cuerpo de luz de color (se enciende al golpe) y tapa cromada */
function Parachoques({ partida }: { partida: React.RefObject<Partida> }) {
  const cuerpos = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const tonos = [MORADO, NEON, ORO];
  useFrame(() => {
    const m = partida.current;
    cuerpos.current.forEach((mat, i) => {
      if (!mat) return;
      const l = Math.min(1, m.luz.parachoques[i] / 180);
      mat.emissiveIntensity = 1 + l * 3.2;
    });
  });
  return (
    <>
      {PARACHOQUES.map((p, i) => (
        <group key={i} position={[X(p.c.x), 0, Z(p.c.y)]}>
          <mesh position-y={0.025} material={cromoMat}>
            <cylinderGeometry args={[p.r * U + 0.03, p.r * U + 0.04, 0.05, 40]} />
          </mesh>
          <mesh position-y={0.1}>
            <cylinderGeometry args={[p.r * U * 0.86, p.r * U * 0.86, 0.11, 40]} />
            <meshStandardMaterial ref={(m) => void (cuerpos.current[i] = m)} color={tonos[i]} emissive={tonos[i]} emissiveIntensity={1} roughness={0.35} transparent opacity={0.92} />
          </mesh>
          <mesh position-y={0.17} material={cromoMat}>
            <cylinderGeometry args={[p.r * U, p.r * U * 0.92, 0.035, 40]} />
          </mesh>
          <mesh position-y={0.19}>
            <cylinderGeometry args={[p.r * U * 0.5, p.r * U * 0.5, 0.012, 32]} />
            <meshStandardMaterial color="#120408" roughness={0.6} />
          </mesh>
        </group>
      ))}
    </>
  );
}

/** Gomas: el plástico translúcido de color y la goma blanca del lado que patea (destella al patear) */
function Gomas({ partida }: { partida: React.RefObject<Partida> }) {
  const tri = useMemo(
    () =>
      [
        [
          [46, 478],
          [46, 572],
          [94, 606],
        ],
        [
          [330, 478],
          [330, 572],
          [282, 606],
        ],
      ].map((pts) => {
        const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(X(x), -Z(y))));
        const geo = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2 });
        geo.rotateX(-Math.PI / 2);
        return geo;
      }),
    [],
  );
  const gomas = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  useFrame(() => {
    gomas.current.forEach((mat, i) => {
      if (mat) mat.emissiveIntensity = 0.15 + Math.min(1, partida.current.luz.gomas[i] / 160) * 2.5;
    });
  });
  return (
    <>
      {tri.map((geo, i) => (
        <mesh key={i} geometry={geo}>
          <meshStandardMaterial color={i ? MORADO : NEON} emissive={i ? MORADO : NEON} emissiveIntensity={0.35} transparent opacity={0.55} roughness={0.15} metalness={0.1} />
        </mesh>
      ))}
      {GOMAS.map((s, i) => {
        const dx = X(s.b.x) - X(s.a.x);
        const dz = Z(s.b.y) - Z(s.a.y);
        return (
          <mesh key={i} position={[(X(s.a.x) + X(s.b.x)) / 2, 0.06, (Z(s.a.y) + Z(s.b.y)) / 2]} rotation-y={-Math.atan2(dz, dx)}>
            <boxGeometry args={[Math.hypot(dx, dz), 0.1, 0.035]} />
            <meshStandardMaterial ref={(m) => void (gomas.current[i] = m)} color="#f5f0e6" emissive="#ffffff" emissiveIntensity={0.15} roughness={0.7} />
          </mesh>
        );
      })}
    </>
  );
}

/** Los blancos que caen: bloques rojos que se hunden en la mesa al golpearlos */
function Blancos({ partida }: { partida: React.RefObject<Partida> }) {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame((_, dt) => {
    refs.current.forEach((mesh, i) => {
      if (!mesh) return;
      const objetivo = partida.current.blancos[i] ? -0.12 : 0.07;
      mesh.position.y = THREE.MathUtils.damp(mesh.position.y, objetivo, 18, dt);
    });
  });
  return (
    <>
      {BLANCOS.map((s, i) => (
        <mesh key={i} ref={(m) => void (refs.current[i] = m)} position={[X(s.a.x), 0.07, (Z(s.a.y) + Z(s.b.y)) / 2]}>
          <boxGeometry args={[0.07, 0.14, (s.b.y - s.a.y) * U]} />
          <meshStandardMaterial color="#d4182c" emissive="#d4182c" emissiveIntensity={0.6} roughness={0.3} />
        </mesh>
      ))}
    </>
  );
}

/** Una aleta: goma blanca con canto rojo, de pivote ancho a punta angosta, y su eje dorado */
function AletaMalla({ partida, i }: { partida: React.RefObject<Partida>; i: 0 | 1 }) {
  const grupo = useRef<THREE.Group>(null);
  const geo = useMemo(() => {
    const f = partida.current.aletas[i];
    const r1 = (ALETA_R + 3) * U;
    const r2 = (ALETA_R - 2) * U;
    const L = f.largo * U;
    const s = new THREE.Shape();
    s.absarc(0, 0, r1, Math.PI / 2, (3 * Math.PI) / 2, false);
    s.lineTo(L, -r2);
    s.absarc(L, 0, r2, -Math.PI / 2, Math.PI / 2, false);
    s.lineTo(0, r1);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.11, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 16 });
    g.rotateX(-Math.PI / 2);
    return g;
  }, [partida, i]);
  const mats = useMemo(() => [new THREE.MeshStandardMaterial({ color: "#f5f0e6", roughness: 0.55 }), new THREE.MeshStandardMaterial({ color: "#d4182c", roughness: 0.45 })], []);
  useFrame(() => {
    const f: Aleta = partida.current.aletas[i];
    const g = grupo.current;
    if (!g) return;
    g.position.set(X(f.pivote.x), 0.012, Z(f.pivote.y));
    g.rotation.y = f.lado === "izq" ? -f.angulo : f.angulo - Math.PI;
  });
  return (
    <group ref={grupo}>
      <mesh geometry={geo} material={mats} castShadow />
      <mesh position-y={0.13} material={oroMat}>
        <cylinderGeometry args={[0.04, 0.04, 0.03, 24]} />
      </mesh>
    </group>
  );
}

/** Sombra suave bajo la bola (más barata que un mapa de sombras) */
const sombraTex = (() => {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  r.addColorStop(0, "rgba(0,0,0,0.7)");
  r.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();

/** La bola de cromo, su sombra y el lanzador */
function Bola({ partida }: { partida: React.RefObject<Partida> }) {
  const bola = useRef<THREE.Mesh>(null);
  const sombra = useRef<THREE.Mesh>(null);
  const embolo = useRef<THREE.Group>(null);
  useFrame(() => {
    const m = partida.current;
    const p = m.bola.p;
    bola.current?.position.set(X(p.x), BOLA_R * U, Z(p.y));
    sombra.current?.position.set(X(p.x) + 0.04, 0.004, Z(p.y) + 0.06);
    // Rueda: gira según cuánto avanzó
    if (bola.current) {
      bola.current.rotation.x += (m.bola.v.y * U) / (BOLA_R * U) / 60;
      bola.current.rotation.z -= (m.bola.v.x * U) / (BOLA_R * U) / 60;
    }
    if (embolo.current) embolo.current.position.z = Z(BOLA_EN_CARRIL.y + BOLA_R + 8) + (m.enCarril ? m.carga * 0.24 : 0);
  });
  return (
    <>
      <mesh ref={sombra} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[0.34, 0.34]} />
        <meshBasicMaterial map={sombraTex} transparent depthWrite={false} />
      </mesh>
      <mesh ref={bola} castShadow>
        <sphereGeometry args={[BOLA_R * U, 40, 28]} />
        <meshStandardMaterial color="#ffffff" metalness={1} roughness={0.06} />
      </mesh>
      <group ref={embolo} position={[X(BOLA_EN_CARRIL.x), 0.06, 0]}>
        <mesh rotation-x={Math.PI / 2} material={cromoMat}>
          <cylinderGeometry args={[0.06, 0.06, 0.05, 24]} />
        </mesh>
        <mesh rotation-x={Math.PI / 2} position-z={0.22} material={cromoMat}>
          <cylinderGeometry args={[0.018, 0.018, 0.4, 12]} />
        </mesh>
      </group>
    </>
  );
}

/** La cámara del jugador: mira la mesa inclinada y ajusta el campo para que siempre entre de lado a lado */
function Camara() {
  const { camera, size } = useThree();
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / Math.max(1, size.height);
    const medioAncho = (MESA_W * U) / 2 + 0.12;
    // Desde (0, 6.3, 4.9) la mesa va de 36° (arriba) a 80° (abajo) bajo el horizonte: se mira al medio (58°) y el campo
    // cubre ese rango, o lo que pida el ancho del borde de abajo (a 6,4 m) en pantallas angostas
    const distAbajo = 6.4;
    const tanV = Math.max(Math.tan(THREE.MathUtils.degToRad(23.5)), medioAncho / distAbajo / aspect);
    cam.fov = THREE.MathUtils.radToDeg(2 * Math.atan(tanV));
    cam.position.set(0, 6.3, 4.9);
    cam.lookAt(0, 0, 0.96);
    cam.updateProjectionMatrix();
  }, [camera, size]);
  return null;
}

function Sim({ onFrame }: { onFrame: (ms: number) => void }) {
  useFrame((_, dt) => onFrame(dt * 1000));
  return null;
}

export default function Flipper3D({ partida, onFrame, small }: { partida: React.RefObject<Partida>; onFrame: (ms: number) => void; small: boolean }) {
  return (
    <Canvas dpr={[1, small ? 1.6 : 1.8]} gl={{ antialias: true, powerPreference: "high-performance" }} camera={{ fov: 44, near: 0.1, far: 40 }} onCreated={({ gl }) => gl.setClearColor("#07050a")}>
      <Camara />
      <Sim onFrame={onFrame} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[2, 6, 3]} intensity={0.9} color="#fff3dc" />
      <pointLight position={[0, 1.4, -1.2]} intensity={6} distance={5} color={MORADO} />
      <pointLight position={[0, 1.2, 2.4]} intensity={4} distance={4} color={ORO} />
      {/* Reflejos de estudio hechos aquí mismo (sin descargar mapas): luz cálida arriba y neón a los lados */}
      <Environment resolution={256} frames={1}>
        <Lightformer intensity={2.2} position={[0, 5, -2]} scale={[8, 2, 1]} color="#fff3dc" />
        <Lightformer intensity={1.6} position={[-5, 2, 1]} rotation-y={Math.PI / 2} scale={[6, 1.5, 1]} color={MORADO} />
        <Lightformer intensity={1.6} position={[5, 2, 1]} rotation-y={-Math.PI / 2} scale={[6, 1.5, 1]} color={NEON} />
        <Lightformer intensity={0.8} position={[0, 3, 6]} scale={[6, 2, 1]} color={ORO} />
      </Environment>
      <Pano partida={partida} />
      <Paredes />
      <Gomas partida={partida} />
      <Parachoques partida={partida} />
      <Blancos partida={partida} />
      <AletaMalla partida={partida} i={0} />
      <AletaMalla partida={partida} i={1} />
      <Bola partida={partida} />
      <EffectComposer multisampling={0} enableNormalPass={false}>
        <Bloom mipmapBlur intensity={0.85} luminanceThreshold={0.72} luminanceSmoothing={0.18} />
        <Vignette eskil={false} offset={0.25} darkness={0.55} />
      </EffectComposer>
    </Canvas>
  );
}

