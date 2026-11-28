"use client";

import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import type { Ambiente } from "@/components/ui/AmbientPhoto";
import type { Vec3 } from "./types";
import { useWorld } from "./WorldProvider";
import { type EstiloVida, vidaUniforms } from "./foto/vida";

/*
 * Una foto real de ambiente con su mapa de profundidad (Depth Anything V2, en public/fotos/ambiente/*-depth.webp): al
 * moverse la cámara, lo cercano se separa de lo lejano, y en los bordes el relieve se apaga. En el celular usa la foto
 * -sm. Encima, todo lo que la vuelve un lugar vivo, siempre dentro de la misma foto (V15):
 *  - vida (fase 1): la máscara <foto>-vida.webp dice qué puede moverse y el estilo cómo (brillo, luces, respira, pulso);
 *  - foco (fase 2): al acercarse a un objeto, lo que está a otra profundidad se desenfoca según el mapa;
 *  - pulso (fase 4): las luces de la máscara laten con el club;
 *  - opacidad: para fundir un primer plano (fase 3).
 * Con movimiento reducido no hay vida ni latido (el foco sí: no es movimiento). Todo se amortigua aquí dentro.
 */

const vert = /* glsl */ `
uniform sampler2D uDepth;
uniform float uDisp;
varying vec2 vUv;
void main() {
  vUv = uv;
  float d = texture2D(uDepth, uv).r;
  vec2 e = smoothstep(vec2(0.0), vec2(0.07), uv) * smoothstep(vec2(0.0), vec2(0.07), 1.0 - uv);
  vec3 p = position + vec3(0.0, 0.0, (d - 0.3) * uDisp * e.x * e.y);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;

const frag = /* glsl */ `
uniform sampler2D uMap;
uniform sampler2D uDepth;
uniform sampler2D uVida;
uniform float uDim;
uniform float uTime;
uniform float uModo;
uniform float uFuerza;
uniform float uVel;
uniform float uFoco;
uniform float uBlur;
uniform float uPulso;
uniform float uOpacity;
uniform vec2 uTexel;
varying vec2 vUv;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

vec3 muestra(vec2 uv) {
  // Desenfoque por profundidad: más lejos del plano de foco, más radio (8 muestras en disco)
  float d = texture2D(uDepth, uv).r;
  float r = uBlur * clamp(abs(d - uFoco) * 3.2 - 0.12, 0.0, 1.0) * 9.0;
  vec3 c = texture2D(uMap, uv).rgb;
  if (r < 0.35) return c;
  vec3 acc = c;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.785398 + 0.4;
    acc += texture2D(uMap, uv + vec2(cos(a), sin(a)) * uTexel * r).rgb;
    acc += texture2D(uMap, uv + vec2(cos(a + 0.39), sin(a + 0.39)) * uTexel * r * 0.5).rgb;
  }
  return acc / 17.0;
}

void main() {
  vec3 c = muestra(vUv);
  float m = texture2D(uVida, vUv).r;
  float t = uTime * uVel;
  float vida = 0.0;
  if (uModo < 0.5) {
    // Brillo: un barrido diagonal lento que pasa por el vidrio
    float x = fract((vUv.x + vUv.y * 0.35) - t);
    vida = smoothstep(0.0, 0.06, x) * (1.0 - smoothstep(0.06, 0.16, x)) * 1.6 + 0.12 * sin(t * 6.2831 + vUv.x * 40.0);
  } else if (uModo < 1.5) {
    // Luces: celdas que titilan a su ritmo y una corrida que avanza
    vec2 cell = floor(vUv * vec2(48.0, 27.0));
    float k = floor(uTime * uVel + hash(cell) * 3.0);
    vida = (hash(cell + k) - 0.45) * 1.4 + 0.5 * step(0.8, fract(vUv.x * 6.0 - uTime * uVel * 0.25));
  } else if (uModo < 2.5) {
    // Respira: la lámpara sube y baja apenas
    vida = sin(t * 6.2831);
  } else {
    // Pulso: un latido en la cabina
    vida = pow(1.0 - fract(t), 3.0) * 2.0 - 0.6;
  }
  c *= 1.0 + m * (vida * uFuerza + uPulso * 0.55);
  gl_FragColor = vec4(c * uDim, uOpacity);
  #include <colorspace_fragment>
}
`;

/** Máscara vacía (nada se mueve) para fotos sin <foto>-vida.webp */
const SIN_VIDA = (() => {
  const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
})();

export interface FocoBackdrop {
  /** Profundidad del objeto en foco (0 lejos, 1 cerca, del mismo mapa) */
  d: number;
  /** 0 todo nítido, 1 el resto desenfocado */
  amount: number;
}

export default function DepthBackdrop({
  name,
  position = [0, 2.2, -8],
  width = 16,
  disp = 1.3,
  dim = 0.62,
  vida,
  foco,
  pulso,
  opacity = 1,
  entra = true,
}: {
  name: Ambiente;
  position?: Vec3;
  width?: number;
  disp?: number;
  dim?: number;
  vida?: EstiloVida;
  foco?: FocoBackdrop;
  /** Latido del club (0–1), leído en cada cuadro */
  pulso?: () => number;
  opacity?: number;
  /** Entra con un fundido desde transparente (el primer plano). La foto principal no: el lienzo entero se funde sobre su
   *  foto de base (WorldProvider), y un fundido propio mostraría negro entremedio */
  entra?: boolean;
}) {
  const world = useWorld();
  const small = world?.small ?? false;
  const reduce = world?.reduce ?? false;
  const files = [`/fotos/ambiente/${name}${small ? "-sm" : ""}.webp`, `/fotos/ambiente/${name}-depth.webp`, ...(vida ? [`/fotos/ambiente/${name}-vida.webp`] : [])];
  const tex = useTexture(files);
  const [map, depth] = tex;
  const mask = vida ? tex[2] : SIN_VIDA;
  useMemo(() => {
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    map.needsUpdate = true;
    for (const t of [depth, mask]) {
      if (t === SIN_VIDA) continue;
      t.colorSpace = THREE.NoColorSpace;
      t.generateMipmaps = false;
      t.minFilter = THREE.LinearFilter;
      t.needsUpdate = true;
    }
  }, [map, depth, mask]);
  const height = (width * 9) / 16;
  const geo = useMemo(() => new THREE.PlaneGeometry(width, height, small ? 96 : 160, small ? 54 : 90), [width, height, small]);
  const mat = useMemo(() => {
    const img = map.image as { width?: number; height?: number } | undefined;
    return new THREE.ShaderMaterial({
      vertexShader: vert,
      fragmentShader: frag,
      transparent: true,
      depthWrite: true,
      uniforms: {
        uMap: { value: map },
        uDepth: { value: depth },
        uVida: { value: mask },
        uDisp: { value: disp },
        uDim: { value: dim },
        uTime: { value: 0 },
        uModo: { value: 0 },
        uFuerza: { value: 0 },
        uVel: { value: 0 },
        uFoco: { value: 0.5 },
        uBlur: { value: 0 },
        uPulso: { value: 0 },
        // Entra desde transparente: la foto aparece con un fundido (y el primer plano también)
        uOpacity: { value: reduce || !entra ? opacity : 0 },
        uTexel: { value: new THREE.Vector2(1 / (img?.width || 1024), 1 / (img?.height || 576)) },
      },
    });
    // Los uniformes que se animan no forman parte de la identidad del material
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, depth, mask, disp, dim]);
  useEffect(
    () => () => {
      geo.dispose();
      mat.dispose();
    },
    [geo, mat],
  );

  const v = vida ? vidaUniforms(vida, reduce) : null;
  useFrame((_, dt) => {
    const u = mat.uniforms;
    u.uTime.value += dt;
    u.uModo.value = v?.modo ?? 0;
    u.uVel.value = v?.velocidad ?? 0;
    // La vida entra y sale suave (al activar movimiento reducido se detiene al instante)
    u.uFuerza.value = reduce ? 0 : THREE.MathUtils.damp(u.uFuerza.value, v?.fuerza ?? 0, 3, dt);
    // El foco viaja con la cámara (~0,7 s)
    const fa = foco?.amount ?? 0;
    u.uBlur.value = THREE.MathUtils.damp(u.uBlur.value, fa, 4.5, dt);
    if (foco) u.uFoco.value = THREE.MathUtils.damp(u.uFoco.value, foco.d, 6, dt);
    const p = reduce || !pulso ? 0 : pulso();
    u.uPulso.value = THREE.MathUtils.damp(u.uPulso.value, p, 18, dt);
    u.uOpacity.value = reduce ? opacity : THREE.MathUtils.damp(u.uOpacity.value, opacity, 4, dt);
  });

  return <mesh geometry={geo} material={mat} position={position as [number, number, number]} />;
}
