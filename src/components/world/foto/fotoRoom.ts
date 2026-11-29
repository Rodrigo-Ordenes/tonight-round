import type { Ambiente } from "@/components/ui/AmbientPhoto";
import type { Viewpoint, WorldAnchor, WorldMap, WorldRoom } from "../types";
import type { EstiloVida } from "./vida";

/*
 * Un apartado cuyo mundo es una foto real con su mapa de profundidad (V14, la vía fotorreal). La foto llena la vista y
 * tiene relieve de verdad (lo cercano se separa de lo lejano al moverse); cada estación es un punto de luz sobre un
 * objeto real de la foto (`u`, `v` en 0–1 desde arriba a la izquierda; `d` es su profundidad, 0 lejos y 1 cerca, leída
 * del mismo mapa); acercarse es un dolly de la cámara hacia ese objeto. Nada de geometría hecha a mano.
 */

/** Ancho y alto de la foto en la escena (m) y cuánto la empuja su relieve hacia la cámara */
export const FOTO_W = 20;
export const FOTO_H = (FOTO_W * 9) / 16;
export const FOTO_DISP = 2.4;
/** Distancia de la cámara al objeto al acercarse (la usa también el primer plano) */
export const CERCA_DIST = 3.6;
/** La cámara del centro: la foto llena la vista con un margen para MIRAR sin ver el borde */
const LEJOS = 10.2;
/** Qué tan cerca queda la cámara del objeto al acercarse */
const CERCA = CERCA_DIST;

export interface FotoSpot {
  id: string;
  u: number;
  v: number;
  /** Profundidad en el mapa (0 lejos, 1 cerca) */
  d: number;
  /** Foto de primer plano del objeto (con su propio relieve): al llegar, la vista se funde a ella */
  cerca?: Ambiente;
}

export interface FotoEscena {
  foto: Ambiente;
  /** Qué se mueve en la foto y cómo (máscara <foto>-vida.webp) */
  vida?: EstiloVida;
  /** El latido de las luces: el del club o el del lounge del casino (su propio tempo) */
  tempo?: "club" | "casino";
  spots: readonly FotoSpot[];
  /** Vistas que se abren sobre el punto de otra (p. ej. las pestañas del Recetario) */
  alias?: Readonly<Record<string, string>>;
}

/** El punto de la escena donde queda un objeto de la foto (como lo empuja el relieve de DepthBackdrop) */
export function spotAt(s: Pick<FotoSpot, "u" | "v" | "d">): [number, number, number] {
  return [(s.u - 0.5) * FOTO_W, (0.5 - s.v) * FOTO_H, (s.d - 0.3) * FOTO_DISP];
}

const clamp = (x: number, m: number) => Math.max(-m, Math.min(m, x));

/** Acercarse: la cámara de frente al objeto, corrida lo justo para que el borde de la foto nunca entre en cuadro */
function closeUp(s: FotoSpot): Viewpoint {
  const [x, y, z] = spotAt(s);
  const cx = clamp(x, FOTO_W / 2 - 3.2);
  const cy = clamp(y, FOTO_H / 2 - 2);
  return { position: [cx, cy, z + CERCA], target: [cx, cy, z], fov: 44 };
}

export function fotoRoom(map: WorldMap, escena: FotoEscena, opts: { bandejaEnCelular?: boolean } = {}): WorldRoom {
  const byId = new Map(escena.spots.map((s) => [s.id, s]));
  const viewpoints: Record<string, Viewpoint> = {
    [map.home]: { position: [0, 0, LEJOS], target: [0, 0, 0], fov: 50 },
  };
  for (const s of escena.spots) viewpoints[s.id] = closeUp(s);
  for (const [view, spot] of Object.entries(escena.alias ?? {})) {
    const s = byId.get(spot);
    if (s) viewpoints[view] = closeUp(s);
  }
  const anchors: WorldAnchor[] = escena.spots.map((s) => ({ id: s.id, at: spotAt(s), size: [0.9, 0.9, 0.4] }));
  return { ...map, viewpoints, anchors, foto: true, fondo: escena.foto, bandejaEnCelular: opts.bandejaEnCelular ?? true };
}

/** La estación detrás de una vista (la misma o la de su alias), o null en el centro */
function spotDe(escena: FotoEscena, view: string | null): FotoSpot | null {
  if (!view) return null;
  const id = escena.alias?.[view] ?? view;
  return escena.spots.find((s) => s.id === id) ?? null;
}

/** Fase 2: en una estación, el foco va a la profundidad de su objeto y lo demás se desenfoca; en el centro, todo nítido */
export function focoPara(escena: FotoEscena, view: string | null): { d: number; amount: number } {
  const s = spotDe(escena, view);
  return s ? { d: s.d, amount: 1 } : { d: 0.5, amount: 0 };
}

/** Fase 3: la foto de primer plano de la estación, si tiene */
export function cercaPara(escena: FotoEscena, view: string | null): Ambiente | null {
  return spotDe(escena, view)?.cerca ?? null;
}

/** Fase 4: el golpe de un tiempo (1 al caer el tiempo, se apaga antes del siguiente), para un pulso en tiempos */
export function latido(beat: number): number {
  const f = beat - Math.floor(beat);
  return Math.exp(-f * 7);
}
