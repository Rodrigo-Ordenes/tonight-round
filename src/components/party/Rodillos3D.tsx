"use client";

import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import type { SlotKind, SlotSymbol } from "@/lib/casinoGames";

/*
 * Los rodillos de la tragamonedas en 3D (como el flipper «La noche»): tres cilindros de verdad con la tira de símbolos
 * como textura, iluminados con luces de estudio propias (Lightformer: brillo de plástico curvo, sin descargar nada).
 * Mientras no hay resultado giran rápido; al llegar, cada rodillo frena en su turno sobre su símbolo con un rebote,
 * como un rodillo mecánico. El gabinete, la línea de pago y el vidrio siguen siendo HTML (CasinoStage).
 */

export type TiraRodillo = { simbolos: SlotSymbol[]; /** Foto del símbolo (el host, los tragos del bar), si tiene */ imagen?: (s: SlotSymbol) => string | undefined };

const CELDA = 192;
const R = 1; // radio del cilindro
const ANCHO_RODILLO = 1.05;

/** Un símbolo en su celda: su foto, el siete rojo con filo dorado, el rombo azul o el emoji */
function dibujarSimbolo(g: CanvasRenderingContext2D, s: SlotSymbol, tam: number, img?: HTMLImageElement) {
  if (img?.complete && img.naturalWidth) {
    const k = Math.min(tam / img.naturalWidth, tam / img.naturalHeight);
    g.drawImage(img, (-img.naturalWidth * k) / 2, (-img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
    return;
  }
  g.textAlign = "center";
  g.textBaseline = "middle";
  if (s.id === "siete") {
    g.font = `900 ${tam * 1.1}px ui-sans-serif, system-ui, sans-serif`;
    g.lineWidth = tam * 0.07;
    g.strokeStyle = "#a87d1c";
    g.strokeText("7", 0, tam * 0.04);
    g.fillStyle = "#e0203a";
    g.fillText("7", 0, tam * 0.04);
    return;
  }
  if (s.label === "◆") {
    g.fillStyle = "#2f6fd6";
    g.beginPath();
    g.moveTo(0, -tam * 0.45);
    g.lineTo(tam * 0.36, 0);
    g.lineTo(0, tam * 0.45);
    g.lineTo(-tam * 0.36, 0);
    g.closePath();
    g.fill();
    return;
  }
  g.font = `${tam * 0.82}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
  g.fillStyle = "#1b1b21";
  g.fillText(s.label.length > 2 ? "★" : s.label, 0, tam * 0.04);
}

/** La tira de un rodillo: cada símbolo en su celda, rotado para quedar derecho al envolver el cilindro */
function texturaTira(tira: TiraRodillo) {
  const n = tira.simbolos.length;
  const c = document.createElement("canvas");
  c.width = CELDA * n;
  c.height = CELDA;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const pintar = () => {
    const g = c.getContext("2d")!;
    // Papel del rodillo: crema con un velo cálido
    const fondo = g.createLinearGradient(0, 0, 0, CELDA);
    fondo.addColorStop(0, "#efe6d2");
    fondo.addColorStop(0.5, "#fbf6ea");
    fondo.addColorStop(1, "#efe6d2");
    g.fillStyle = fondo;
    g.fillRect(0, 0, c.width, c.height);
    tira.simbolos.forEach((s, i) => {
      g.save();
      // La u de la textura corre alrededor del cilindro (en pantalla, de arriba a abajo): se dibuja girado
      g.translate(i * CELDA + CELDA / 2, CELDA / 2);
      g.rotate(Math.PI / 2);
      dibujarSimbolo(g, s, CELDA * 0.62, imagenes.get(s.id));
      g.restore();
      // Separación entre símbolos
      g.fillStyle = "rgba(120,90,40,0.18)";
      g.fillRect(i * CELDA, 0, 2, CELDA);
    });
    tex.needsUpdate = true;
  };
  // Las fotos llegan después: al cargar cada una, se vuelve a pintar la tira
  const imagenes = new Map<string, HTMLImageElement>();
  for (const s of tira.simbolos) {
    const src = tira.imagen?.(s);
    if (!src || imagenes.has(s.id)) continue;
    const img = new Image();
    img.decoding = "async";
    img.onload = pintar;
    img.src = src;
    imagenes.set(s.id, img);
  }
  pintar();
  return { tex };
}

const easeOutBack = (t: number) => {
  const c1 = 1.25;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

/** Ángulo del cilindro (rotación en x) que deja el símbolo i al frente */
// La tira avanza en sentido contrario al giro: el símbolo i queda al frente con este ángulo (verificado contra el resultado)
const anguloDe = (i: number, n: number) => ((i - 1) / n) * Math.PI * 2 + Math.PI / 2;

function Rodillo({ x, tira, tex, resultado, retraso, reduce }: { x: number; tira: TiraRodillo; tex: THREE.Texture; resultado: number | null; retraso: number; reduce: boolean }) {
  const ref = useRef<THREE.Mesh>(null);
  const n = tira.simbolos.length;
  const estado = useRef<{ desde: number; hasta: number; t0: number } | null>(null);
  const reloj = useRef(0);
  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    if (resultado == null) {
      estado.current = null;
      return;
    }
    const actual = mesh.rotation.x;
    // La meta (su símbolo al frente) queda por delante del giro, que va hacia ángulos menores
    let hasta = anguloDe(resultado, n);
    while (hasta > actual - Math.PI) hasta -= Math.PI * 2;
    estado.current = { desde: actual, hasta, t0: reloj.current + retraso };
    if (reduce) mesh.rotation.x = hasta;
  }, [resultado, n, retraso, reduce]);
  useFrame((_, dt) => {
    reloj.current += dt * 1000;
    const mesh = ref.current;
    if (!mesh) return;
    const e = estado.current;
    if (!e) {
      // Girando: los símbolos bajan (como un rodillo de verdad)
      mesh.rotation.x -= dt * 14;
      return;
    }
    if (reduce) return;
    const t = (reloj.current - e.t0) / 620;
    if (t < 0) {
      mesh.rotation.x -= dt * 14;
      e.desde = mesh.rotation.x;
      // La meta queda siempre por delante del giro
      while (e.hasta > e.desde - Math.PI) e.hasta -= Math.PI * 2;
      return;
    }
    mesh.rotation.x = e.desde + (e.hasta - e.desde) * easeOutBack(Math.min(1, t));
  });
  return (
    <mesh ref={ref} position-x={x} rotation-z={Math.PI / 2}>
      <cylinderGeometry args={[R, R, ANCHO_RODILLO, 64, 1, false]} />
      <meshStandardMaterial map={tex} roughness={0.32} metalness={0.05} />
    </mesh>
  );
}

/** La cámara mira los tres rodillos de frente, casi ortográfica (lente larga), y ajusta el encuadre al visor */
function Camara({ separacion }: { separacion: number }) {
  const { camera, size } = useThree();
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const dist = 12;
    const alto = 1.5; // lo que se ve de alto: el símbolo y medio vecino arriba y abajo
    const ancho = separacion * 3;
    const aspect = size.width / Math.max(1, size.height);
    const visibleAlto = Math.max(alto, ancho / aspect);
    cam.fov = THREE.MathUtils.radToDeg(2 * Math.atan(visibleAlto / 2 / dist));
    cam.position.set(0, 0, dist + R);
    cam.lookAt(0, 0, 0);
    cam.updateProjectionMatrix();
  }, [camera, size, separacion]);
  return null;
}

export default function Rodillos3D({ kind, tira, resultados, paradaMs }: { kind: SlotKind; tira: TiraRodillo; resultados: SlotSymbol[] | null; paradaMs: number }) {
  const { tex } = useMemo(() => texturaTira(tira), [tira]);
  useEffect(() => () => tex.dispose(), [tex]);
  const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const indices = resultados ? resultados.map((s) => Math.max(0, tira.simbolos.findIndex((x) => x.id === s.id))) : null;
  const sep = ANCHO_RODILLO + 0.08;
  return (
    <Canvas dpr={[1, 2]} gl={{ antialias: true, alpha: true }} camera={{ fov: 10, near: 0.1, far: 50 }} data-kind={kind}>
      <Camara separacion={sep} />
      <ambientLight intensity={0.55} />
      <directionalLight position={[0, 3, 6]} intensity={1.1} color="#fff6e6" />
      <Environment resolution={128} frames={1}>
        <Lightformer intensity={2.4} position={[0, 2.5, 4]} scale={[6, 0.6, 1]} color="#fff3dc" />
        <Lightformer intensity={0.8} position={[0, -3, 3]} scale={[6, 1, 1]} color="#e4b853" />
      </Environment>
      {[0, 1, 2].map((i) => (
        <Rodillo key={i} x={(i - 1) * sep} tira={tira} tex={tex} resultado={indices ? indices[i] : null} retraso={i * paradaMs} reduce={reduce} />
      ))}
    </Canvas>
  );
}
