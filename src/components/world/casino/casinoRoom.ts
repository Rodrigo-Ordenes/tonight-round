import type { Vec3, Viewpoint, WorldRoom } from "../types";
import { MAPAS } from "../apartados";

/*
 * El casino en primera persona (V14, fase 2): entras por la cuerda de terciopelo al piso; al frente, la mesa de
 * blackjack y la ruleta bajo sus lámparas; al fondo, la fila de máquinas. Elegir una mesa te sienta (la cámara baja a la
 * altura de la silla y mira el paño); elegir una máquina te deja frente a su pantalla. Las URL son las de hoy
 * (`/casino/<mesa>`); el lienzo vive en el layout del casino, así que no se corta al pasar del piso a una mesa.
 */

export type MesaTipo = "mesa" | "maquina";

export const MESAS_PISO: readonly { id: string; tipo: MesaTipo; at: Vec3; size: Vec3; seat: Viewpoint }[] = [
  { id: "blackjack", tipo: "mesa", at: [-1.7, 0.86, -0.4], size: [1.7, 0.2, 0.95], seat: { position: [-1.7, 1.28, 0.75], target: [-1.7, 0.82, -0.55], fov: 52 } },
  { id: "ruleta", tipo: "mesa", at: [1.6, 0.95, -0.4], size: [1.5, 0.35, 0.95], seat: { position: [1.6, 1.32, 0.78], target: [1.6, 0.86, -0.5], fov: 52 } },
  ...(["frutillita", "tragamonedas", "tragabar", "jackpot"] as const).map((id, i) => {
    const x = -1.95 + i * 1.3;
    // Alturas alternadas (pantalla y marquesina): las etiquetas de máquinas vecinas no se montan
    return { id, tipo: "maquina" as const, at: [x, i % 2 ? 1.5 : 1.1, -2.75] as Vec3, size: [0.66, 1.7, 0.55] as Vec3, seat: { position: [x, 1.32, -1.55] as Vec3, target: [x, 1.32, -2.8] as Vec3, fov: 50 } };
  }),
];

export const CASINO_ROOM: WorldRoom = {
  ...MAPAS.casino,
  viewpoints: {
    // LLEGAR: pasada la cuerda, de pie en el piso, con las mesas al frente y las máquinas al fondo
    piso: { position: [0, 1.7, 4.3], target: [0, 0.95, -1.2], fov: 54 },
    ...Object.fromEntries(MESAS_PISO.map((m) => [m.id, m.seat])),
  },
  anchors: MESAS_PISO.map((m) => ({ id: m.id, at: m.at, size: m.size })),
  bandejaEnCelular: true,
};
