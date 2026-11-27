import type { Vec3, Viewpoint, WorldRoom } from "../types";
import { MAPAS } from "../apartados";

/*
 * El bar en primera persona (V14, fase 1): llegas al mesón y el host atiende detrás. Cada estación es un objeto sobre la
 * barra: la coctelera («Lo que hay en la mesa»), la carta («Recetario», que también abre «Sin alcohol» y el
 * «Diccionario» como pestañas), el vaso con regla («Piscolómetro»), el reloj de arena («¿En cuánto se me pasa?», va a
 * /tiempo) y los posavasos («Mitos y verdades», van a /mitos). Las URL son las de hoy (`/bar?ver=`).
 *
 * Unidades en metros: la barra corre en x, el borde de la barra mira a la cámara en z ≈ 0,4 y su cubierta está a 1,06 m.
 */

/** Alto de la cubierta del mesón */
export const COUNTER_TOP = 1.06;

/** Dónde va cada objeto sobre la barra (x) y su caja; los ids son los de las opciones de BarSection */
export const ESTACIONES_BARRA: readonly { id: string; x: number; size: Vec3 }[] = [
  { id: "preparar", x: -1.45, size: [0.22, 0.42, 0.22] },
  { id: "recetario", x: -0.7, size: [0.42, 0.08, 0.32] },
  { id: "piscolometro", x: 0.1, size: [0.16, 0.3, 0.16] },
  { id: "tiempo", x: 0.85, size: [0.18, 0.3, 0.18] },
  { id: "mitos", x: 1.55, size: [0.26, 0.06, 0.26] },
];

const at = (x: number, h: number): Vec3 => [x, COUNTER_TOP + h / 2, 0.08];
/** De cerca: la cámara se inclina sobre el objeto, como quien se acoda en la barra */
const close = (x: number, h: number): Viewpoint => ({ position: [x, COUNTER_TOP + 0.62, 1.15], target: [x, COUNTER_TOP + h * 0.4, 0], fov: 44 });

const anchors = ESTACIONES_BARRA.map((e) => ({ id: e.id, at: at(e.x, e.size[1]), size: e.size }));
const near = Object.fromEntries(ESTACIONES_BARRA.map((e) => [e.id, close(e.x, e.size[1])]));

export const BAR_ROOM: WorldRoom = {
  ...MAPAS.bar,
  viewpoints: {
    // LLEGAR: de pie frente al mesón, el host al medio y la contrabarra detrás
    barra: { position: [0.05, 1.55, 2.75], target: [0.05, 1.4, -1.2], fov: 52 },
    ...near,
    // «Sin alcohol» y el «Diccionario» son pestañas del Recetario: la cámara queda sobre la carta
    sinalcohol: near.recetario,
    diccionario: near.recetario,
  },
  anchors,
  // En vertical las cinco estaciones quedan muy juntas: sus botones van a la bandeja de abajo
  bandejaEnCelular: true,
};

/** Las vistas que muestran el Recetario (sus pestañas) */
export const VISTAS_RECETARIO = ["recetario", "sinalcohol", "diccionario"] as const;
