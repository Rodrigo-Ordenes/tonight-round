"use client";

import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import { ALETA_R, BOLA_R, type Aleta, type Segmento, type Vec } from "@/lib/flipper/fisica";
import { BLANCOS, BOLA_EN_CARRIL, COMPUERTA, GOMAS_TRI, MESA_H, MESA_W, PARACHOQUES, PAREDES, type Partida } from "@/lib/flipper/mesa";
import { dibujarLuces, MORADO, NEON, ORO, pintarFondo } from "./flipperDibujo";

/*
 * «La noche» en 3D, como una mesa de flipper de verdad: la misma partida (la física de src/lib/flipper, en el plano de la
 * mesa) vista desde el jugador, con la mesa inclinada. Lo que la hace real:
 *  - sombras de verdad (la bola, los parachoques, los postes y las aletas proyectan sombra sobre el paño);
 *  - el paño impreso con laca brillante (refleja las luces del salón) y sus insertos de luz;
 *  - el gabinete de madera con filo dorado, el delantal abajo (la bola se va por debajo) y el émbolo cromado;
 *  - rieles de alambre cromado sobre paredes de plástico, gomas blancas en los postes y las gomas, parachoques con
 *    faldón, cuerpo de luz y tapa, aletas de goma.
 * Reflejos con luces de estudio propias (Lightformer, sin descargar nada) y brillo de neón (Bloom). Sin WebGL,
 * FlipperMesa dibuja la mesa en 2D.
 */

const U = 1 / 100;
const X = (x: number) => (x - MESA_W / 2) * U;
const Z = (y: number) => (y - MESA_H / 2) * U;
const ALTO_PARED = 0.12;
const ESCALA_TEX = 2.5;

const cromoMat = new THREE.MeshStandardMaterial({ color: "#eef2f8", metalness: 1, roughness: 0.14 });
const oroMat = new THREE.MeshStandardMaterial({ color: "#d4af37", metalness: 1, roughness: 0.24 });
const gomaMat = new THREE.MeshStandardMaterial({ color: "#f3efe6", roughness: 0.78 });
const paredMat = new THREE.MeshStandardMaterial({ color: "#1a1030", roughness: 0.5, metalness: 0.1 });

/** Madera del gabinete: vetas pintadas en un canvas (sin descargar texturas) */
function texturaMadera() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 64;
  const g = c.getContext("2d")!;
  const base = g.createLinearGradient(0, 0, 0, 64);
  base.addColorStop(0, "#5a2d14");
  base.addColorStop(0.5, "#7a3e1c");
  base.addColorStop(1, "#4a240f");
  g.fillStyle = base;
  g.fillRect(0, 0, 512, 64);
  for (let i = 0; i < 70; i++) {
    const y = (i * 37) % 64;
    g.strokeStyle = `rgba(${30 + ((i * 13) % 30)},${12 + (i % 10)},4,${0.18 + ((i * 7) % 25) / 100})`;
    g.lineWidth = 0.6 + (i % 5) * 0.35;
    g.beginPath();
    g.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x / 60 + i) * 2.5);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** El delantal: plástico impreso con el nombre de la mesa */
function texturaDelantal() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const g = c.getContext("2d")!;
  const f = g.createLinearGradient(0, 0, 0, 128);
  f.addColorStop(0, "#2a0b18");
  f.addColorStop(1, "#0c0508");
  g.fillStyle = f;
  g.fillRect(0, 0, 512, 128);
  g.strokeStyle = "#e4b853";
  g.lineWidth = 3;
  g.strokeRect(8, 8, 496, 112);
  g.fillStyle = "#fcd98a";
  g.textAlign = "center";
  g.font = "800 46px ui-sans-serif, system-ui, sans-serif";
  g.fillText("LA NOCHE", 256, 62);
  g.font = "700 18px ui-sans-serif, system-ui, sans-serif";
  g.fillStyle = "rgba(252,217,138,0.75)";
  g.fillText("TONIGHT · SOLO PUNTOS · 3 BOLAS", 256, 96);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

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

/** El paño impreso con laca: color, luces que emiten (las lámparas encendidas) y un barniz que refleja el salón */
function Pano({ partida }: { partida: React.RefObject<Partida> }) {
  const { fondo, canvas, tex } = useMemo(() => {
    const fondo = pintarFondo(ESCALA_TEX, false);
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
      <meshPhysicalMaterial map={tex} emissiveMap={tex} emissive="#ffffff" emissiveIntensity={0.42} roughness={0.42} clearcoat={1} clearcoatRoughness={0.07} />
    </mesh>
  );
}

/** Pone cajas o cilindros acostados a lo largo de segmentos, en una sola malla instanciada */
function useSegmentos(ref: React.RefObject<THREE.InstancedMesh | null>, segs: Segmento[], alto: number, grosor: number, y: number, cilindro: boolean) {
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    segs.forEach((s, i) => {
      const dx = X(s.b.x) - X(s.a.x);
      const dz = Z(s.b.y) - Z(s.a.y);
      const largo = Math.hypot(dx, dz) + (cilindro ? 0.01 : 0.03);
      e.set(0, -Math.atan2(dz, dx), cilindro ? Math.PI / 2 : 0, "YXZ");
      q.setFromEuler(e);
      m.compose(new THREE.Vector3((X(s.a.x) + X(s.b.x)) / 2, y, (Z(s.a.y) + Z(s.b.y)) / 2), q, cilindro ? new THREE.Vector3(grosor, largo, grosor) : new THREE.Vector3(largo, alto, grosor));
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [ref, segs, alto, grosor, y, cilindro]);
}

/** Las paredes: plástico oscuro con un riel de alambre cromado encima (como las guías de una mesa real) */
function Paredes() {
  const pared = useRef<THREE.InstancedMesh>(null);
  const riel = useRef<THREE.InstancedMesh>(null);
  const segs = useMemo(() => [...PAREDES], []);
  useSegmentos(pared, segs, ALTO_PARED, 0.04, ALTO_PARED / 2, false);
  useSegmentos(riel, segs, 0, 1, ALTO_PARED + 0.015, true);
  return (
    <>
      <instancedMesh ref={pared} args={[undefined, undefined, segs.length]} material={paredMat} castShadow receiveShadow>
        <boxGeometry />
      </instancedMesh>
      <instancedMesh ref={riel} args={[undefined, undefined, segs.length]} material={cromoMat} castShadow>
        <cylinderGeometry args={[0.022, 0.022, 1, 10]} />
      </instancedMesh>
      <mesh
        material={cromoMat}
        position={[(X(COMPUERTA.a.x) + X(COMPUERTA.b.x)) / 2, 0.06, (Z(COMPUERTA.a.y) + Z(COMPUERTA.b.y)) / 2]}
        rotation-y={-Math.atan2(Z(COMPUERTA.b.y) - Z(COMPUERTA.a.y), X(COMPUERTA.b.x) - X(COMPUERTA.a.x))}
        castShadow
      >
        <boxGeometry args={[Math.hypot(X(COMPUERTA.b.x) - X(COMPUERTA.a.x), Z(COMPUERTA.b.y) - Z(COMPUERTA.a.y)), 0.02, 0.02]} />
      </mesh>
    </>
  );
}

/** Postes metálicos con su anillo de goma blanca: en las esquinas de las gomas y al pie de los carriles de arriba */
function Postes() {
  const puntos = useMemo<Vec[]>(() => {
    const ps: Vec[] = [];
    for (const tri of GOMAS_TRI) ps.push(...tri);
    for (const s of PAREDES) if (Math.abs(s.a.x - s.b.x) < 0.01 && s.b.y - s.a.y < 50 && s.a.y > 100 && s.a.y < 120) ps.push(s.b);
    return ps;
  }, []);
  return (
    <>
      {puntos.map((p, i) => (
        <group key={i} position={[X(p.x), 0, Z(p.y)]}>
          <mesh position-y={0.09} material={cromoMat} castShadow>
            <cylinderGeometry args={[0.035, 0.035, 0.18, 16]} />
          </mesh>
          <mesh position-y={0.07} rotation-x={Math.PI / 2} material={gomaMat} castShadow>
            <torusGeometry args={[0.06, 0.022, 10, 24]} />
          </mesh>
          <mesh position-y={0.19} material={oroMat}>
            <cylinderGeometry args={[0.045, 0.045, 0.02, 16]} />
          </mesh>
        </group>
      ))}
    </>
  );
}

/** Parachoques: faldón negro, anillo cromado, cuerpo de color translúcido con su luz adentro y tapa blanca */
function Parachoques({ partida }: { partida: React.RefObject<Partida> }) {
  const cuerpos = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const luces = useRef<(THREE.PointLight | null)[]>([]);
  const tonos = [MORADO, NEON, ORO];
  useFrame(() => {
    const m = partida.current;
    cuerpos.current.forEach((mat, i) => {
      const l = Math.min(1, m.luz.parachoques[i] / 180);
      if (mat) mat.emissiveIntensity = 0.7 + l * 3.4;
      const luz = luces.current[i];
      if (luz) luz.intensity = 0.6 + l * 5;
    });
  });
  return (
    <>
      {PARACHOQUES.map((p, i) => {
        const r = p.r * U;
        return (
          <group key={i} position={[X(p.c.x), 0, Z(p.c.y)]}>
            <mesh position-y={0.012} castShadow receiveShadow>
              <cylinderGeometry args={[r + 0.06, r + 0.07, 0.024, 40]} />
              <meshStandardMaterial color="#0d0b12" roughness={0.6} />
            </mesh>
            <mesh position-y={0.05} rotation-x={Math.PI / 2} material={cromoMat} castShadow>
              <torusGeometry args={[r + 0.005, 0.016, 10, 40]} />
            </mesh>
            <mesh position-y={0.11} castShadow>
              <cylinderGeometry args={[r * 0.88, r * 0.92, 0.12, 40]} />
              <meshStandardMaterial ref={(m) => void (cuerpos.current[i] = m)} color={tonos[i]} emissive={tonos[i]} emissiveIntensity={0.7} roughness={0.2} transparent opacity={0.85} />
            </mesh>
            <pointLight ref={(l) => void (luces.current[i] = l)} position-y={0.12} color={tonos[i]} intensity={0.6} distance={1.1} decay={2} />
            <mesh position-y={0.185} castShadow>
              <cylinderGeometry args={[r * 1.02, r * 0.95, 0.04, 40]} />
              <meshStandardMaterial color="#f7f4ee" roughness={0.35} />
            </mesh>
            <mesh position-y={0.206}>
              <cylinderGeometry args={[r * 0.55, r * 0.55, 0.006, 32]} />
              <meshStandardMaterial color={tonos[i]} emissive={tonos[i]} emissiveIntensity={0.5} roughness={0.4} />
            </mesh>
          </group>
        );
      })}
    </>
  );
}

/** Una banda de goma blanca entre dos puntos */
function Banda({ a, b, mat }: { a: Vec; b: Vec; mat?: (m: THREE.MeshStandardMaterial | null) => void }) {
  const dx = X(b.x) - X(a.x);
  const dz = Z(b.y) - Z(a.y);
  return (
    <mesh position={[(X(a.x) + X(b.x)) / 2, 0.07, (Z(a.y) + Z(b.y)) / 2]} rotation={[0, -Math.atan2(dz, dx), Math.PI / 2, "YXZ"]} castShadow>
      <cylinderGeometry args={[0.028, 0.028, Math.hypot(dx, dz), 12]} />
      <meshStandardMaterial ref={mat} color="#f3efe6" emissive="#ffffff" emissiveIntensity={0} roughness={0.78} />
    </mesh>
  );
}

/** Gomas: plástico de color translúcido arriba y la goma blanca alrededor (el lado que patea destella) */
function Gomas({ partida }: { partida: React.RefObject<Partida> }) {
  const plasticos = useMemo(
    () =>
      GOMAS_TRI.map((tri) => {
        const s = new THREE.Shape(tri.map((q) => new THREE.Vector2(X(q.x), -Z(q.y))));
        const geo = new THREE.ExtrudeGeometry(s, { depth: 0.015, bevelEnabled: false });
        geo.rotateX(-Math.PI / 2);
        geo.translate(0, 0.16, 0);
        return geo;
      }),
    [],
  );
  const pateo = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  useFrame(() => {
    pateo.current.forEach((mat, i) => {
      if (mat) mat.emissiveIntensity = Math.min(1, partida.current.luz.gomas[i] / 160) * 2.6;
    });
  });
  return (
    <>
      {plasticos.map((geo, i) => (
        <mesh key={i} geometry={geo} castShadow>
          <meshStandardMaterial color={i ? MORADO : NEON} emissive={i ? MORADO : NEON} emissiveIntensity={0.45} transparent opacity={0.72} roughness={0.12} />
        </mesh>
      ))}
      {GOMAS_TRI.map(([a, b, c], i) => (
        <React.Fragment key={i}>
          <Banda a={a} b={b} />
          <Banda a={b} b={c} />
          <Banda a={a} b={c} mat={(m) => void (pateo.current[i] = m)} />
        </React.Fragment>
      ))}
    </>
  );
}

/** Los blancos que caen: bloques rojos con cara blanca que se hunden en la mesa al golpearlos */
function Blancos({ partida }: { partida: React.RefObject<Partida> }) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  useFrame((_, dt) => {
    refs.current.forEach((g, i) => {
      if (!g) return;
      const objetivo = partida.current.blancos[i] ? -0.13 : 0;
      g.position.y = THREE.MathUtils.damp(g.position.y, objetivo, 18, dt);
    });
  });
  return (
    <>
      {BLANCOS.map((s, i) => (
        <group key={i} ref={(g) => void (refs.current[i] = g)}>
          <mesh position={[X(s.a.x), 0.075, (Z(s.a.y) + Z(s.b.y)) / 2]} castShadow>
            <boxGeometry args={[0.05, 0.15, (s.b.y - s.a.y) * U - 0.02]} />
            <meshStandardMaterial color="#d4182c" emissive="#d4182c" emissiveIntensity={0.35} roughness={0.35} />
          </mesh>
          <mesh position={[X(s.a.x) + 0.027, 0.085, (Z(s.a.y) + Z(s.b.y)) / 2]}>
            <boxGeometry args={[0.004, 0.08, (s.b.y - s.a.y) * U - 0.08]} />
            <meshStandardMaterial color="#fff" emissive="#fff" emissiveIntensity={0.4} />
          </mesh>
        </group>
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
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 16 });
    g.rotateX(-Math.PI / 2);
    return g;
  }, [partida, i]);
  const mats = useMemo(() => [new THREE.MeshStandardMaterial({ color: "#f5f0e6", roughness: 0.5 }), new THREE.MeshStandardMaterial({ color: "#d4182c", roughness: 0.45 })], []);
  useFrame(() => {
    const f: Aleta = partida.current.aletas[i];
    const g = grupo.current;
    if (!g) return;
    g.position.set(X(f.pivote.x), 0.012, Z(f.pivote.y));
    g.rotation.y = f.lado === "izq" ? -f.angulo : f.angulo - Math.PI;
  });
  return (
    <group ref={grupo}>
      <mesh geometry={geo} material={mats} castShadow receiveShadow />
      <mesh position-y={0.125} material={oroMat} castShadow>
        <cylinderGeometry args={[0.042, 0.042, 0.03, 24]} />
      </mesh>
    </group>
  );
}

/** El gabinete: costados de madera con filo dorado, la cabecera arriba, el delantal abajo y la barra cromada */
function Gabinete() {
  const madera = useMemo(() => texturaMadera(), []);
  const delantal = useMemo(() => texturaDelantal(), []);
  useEffect(
    () => () => {
      madera.dispose();
      delantal.dispose();
    },
    [madera, delantal],
  );
  const W = MESA_W * U;
  const H = MESA_H * U;
  const lado = (x: number) => (
    <group position={[x, 0, 0]}>
      <mesh position-y={0.2} castShadow receiveShadow>
        <boxGeometry args={[0.16, 0.5, H + 0.3]} />
        <meshStandardMaterial map={madera} roughness={0.55} metalness={0.05} />
      </mesh>
      <mesh position-y={0.455} material={oroMat}>
        <boxGeometry args={[0.17, 0.02, H + 0.3]} />
      </mesh>
    </group>
  );
  return (
    <>
      {lado(-W / 2 - 0.08)}
      {lado(W / 2 + 0.08)}
      <mesh position={[0, 0.2, -H / 2 - 0.08]} castShadow>
        <boxGeometry args={[W + 0.32, 0.5, 0.16]} />
        <meshStandardMaterial map={madera} roughness={0.55} />
      </mesh>
      {/* Delantal: cubre el fondo de la mesa bajo las aletas; la bola se va por debajo */}
      <mesh position={[X(188), 0.06, Z(738)]} rotation-x={-Math.PI / 2 + 0.12} receiveShadow>
        <planeGeometry args={[(364 - 12) * U, 0.46]} />
        <meshStandardMaterial map={delantal} roughness={0.4} metalness={0.1} side={THREE.DoubleSide} />
      </mesh>
      {/* La barra cromada de adelante, donde se apoyan las manos */}
      <mesh position={[0, 0.3, H / 2 + 0.1]} material={cromoMat} castShadow>
        <boxGeometry args={[W + 0.32, 0.06, 0.14]} />
      </mesh>
    </>
  );
}

/** Sombra suave de contacto bajo la bola (además de la sombra real) */
const sombraTex = (() => {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  r.addColorStop(0, "rgba(0,0,0,0.55)");
  r.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();

/** La bola de cromo, su contacto con el paño y el émbolo del lanzador (con su perilla roja) */
function Bola({ partida }: { partida: React.RefObject<Partida> }) {
  const bola = useRef<THREE.Mesh>(null);
  const sombra = useRef<THREE.Mesh>(null);
  const embolo = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    const m = partida.current;
    const p = m.bola.p;
    bola.current?.position.set(X(p.x), BOLA_R * U, Z(p.y));
    sombra.current?.position.set(X(p.x), 0.003, Z(p.y));
    if (bola.current) {
      bola.current.rotation.x += (m.bola.v.y * dt) / BOLA_R;
      bola.current.rotation.z -= (m.bola.v.x * dt) / BOLA_R;
    }
    if (embolo.current) embolo.current.position.z = Z(BOLA_EN_CARRIL.y + BOLA_R + 4) + (m.enCarril ? m.carga * 0.28 : 0);
  });
  return (
    <>
      <mesh ref={sombra} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[0.26, 0.26]} />
        <meshBasicMaterial map={sombraTex} transparent depthWrite={false} />
      </mesh>
      <mesh ref={bola} castShadow>
        <sphereGeometry args={[BOLA_R * U, 40, 28]} />
        <meshStandardMaterial color="#ffffff" metalness={1} roughness={0.05} />
      </mesh>
      <group ref={embolo} position={[X(BOLA_EN_CARRIL.x), 0.07, 0]}>
        <mesh rotation-x={Math.PI / 2} material={cromoMat} castShadow>
          <cylinderGeometry args={[0.07, 0.07, 0.05, 24]} />
        </mesh>
        <mesh rotation-x={Math.PI / 2} position-z={0.32} material={cromoMat} castShadow>
          <cylinderGeometry args={[0.02, 0.02, 0.6, 12]} />
        </mesh>
        <mesh position-z={0.66} castShadow>
          <sphereGeometry args={[0.075, 24, 16]} />
          <meshStandardMaterial color="#c8102e" roughness={0.25} />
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
    const medioAncho = (MESA_W * U) / 2 + 0.3;
    // Desde (0, 6.4, 5.2) se mira al medio de la mesa; el campo cubre su largo, o lo que pida el ancho del borde de abajo
    const distAbajo = 6.6;
    const tanV = Math.max(Math.tan(THREE.MathUtils.degToRad(24)), medioAncho / distAbajo / aspect);
    cam.fov = THREE.MathUtils.radToDeg(2 * Math.atan(tanV));
    cam.position.set(0, 6.4, 5.2);
    cam.lookAt(0, 0, 0.9);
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
    <Canvas
      shadows
      dpr={[1, small ? 1.6 : 1.8]}
      gl={{ antialias: true, powerPreference: "high-performance", toneMappingExposure: 1.15 }}
      camera={{ fov: 44, near: 0.1, far: 40 }}
      onCreated={({ gl }) => gl.setClearColor("#07050a")}
    >
      <Camara />
      <Sim onFrame={onFrame} />
      <ambientLight intensity={0.28} />
      {/* La lámpara del gabinete: luz cálida desde arriba y adelante, que proyecta las sombras */}
      <directionalLight
        position={[1.2, 7, 2.6]}
        intensity={1.5}
        color="#fff3dc"
        castShadow
        shadow-mapSize={small ? [1024, 1024] : [2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-left={-2.6}
        shadow-camera-right={2.6}
        shadow-camera-top={4.2}
        shadow-camera-bottom={-4.2}
        shadow-camera-near={1}
        shadow-camera-far={14}
      />
      <pointLight position={[0, 1.6, -1.4]} intensity={5} distance={5} color={MORADO} />
      <pointLight position={[0, 1.3, 2.6]} intensity={3} distance={4} color={ORO} />
      {/* Reflejos de estudio hechos aquí mismo (sin descargar mapas): luz cálida arriba y neón a los lados */}
      <Environment resolution={256} frames={1}>
        <Lightformer intensity={2.4} position={[0, 5, -2]} scale={[8, 2, 1]} color="#fff3dc" />
        <Lightformer intensity={1.8} position={[-5, 2, 1]} rotation-y={Math.PI / 2} scale={[6, 1.5, 1]} color={MORADO} />
        <Lightformer intensity={1.8} position={[5, 2, 1]} rotation-y={-Math.PI / 2} scale={[6, 1.5, 1]} color={NEON} />
        <Lightformer intensity={0.9} position={[0, 3, 6]} scale={[6, 2, 1]} color={ORO} />
      </Environment>
      <Gabinete />
      <Pano partida={partida} />
      <Paredes />
      <Postes />
      <Gomas partida={partida} />
      <Parachoques partida={partida} />
      <Blancos partida={partida} />
      <AletaMalla partida={partida} i={0} />
      <AletaMalla partida={partida} i={1} />
      <Bola partida={partida} />
      <EffectComposer multisampling={0} enableNormalPass={false}>
        <Bloom mipmapBlur intensity={0.75} luminanceThreshold={0.78} luminanceSmoothing={0.18} />
        <Vignette eskil={false} offset={0.28} darkness={0.5} />
      </EffectComposer>
    </Canvas>
  );
}
