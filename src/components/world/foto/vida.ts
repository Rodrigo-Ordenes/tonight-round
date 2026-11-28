/*
 * La vida de las fotos (V15, fase 1): un cinemagraph sin video. La máscara de cada foto (<foto>-vida.webp) dice qué
 * puede moverse; el estilo dice cómo. Brillo: un barrido lento por las botellas. Luces: celdas que titilan y corren,
 * como las marquesinas. Respira: la lámpara sube y baja apenas. Pulso: un latido en la cabina. Con movimiento reducido
 * no se mueve nada. Las luces nunca pasan de 3 cambios por segundo (fotosensibilidad).
 */

export const ESTILOS_VIDA = ["brillo", "luces", "respira", "pulso"] as const;
export type EstiloVida = (typeof ESTILOS_VIDA)[number];

/** Cambios por segundo máximos de las luces (bajo el umbral de riesgo de fotosensibilidad) */
export const MAX_HZ_LUCES = 3;

const BASE: Record<EstiloVida, { modo: number; fuerza: number; velocidad: number }> = {
  brillo: { modo: 0, fuerza: 0.32, velocidad: 0.07 },
  luces: { modo: 1, fuerza: 0.22, velocidad: 2.4 },
  respira: { modo: 2, fuerza: 0.1, velocidad: 0.35 },
  pulso: { modo: 3, fuerza: 0.2, velocidad: 1.6 },
};

/** Lo que recibe el shader de DepthBackdrop para un estilo */
export function vidaUniforms(estilo: EstiloVida, reduce: boolean): { modo: number; fuerza: number; velocidad: number } {
  const b = BASE[estilo];
  return { ...b, fuerza: reduce ? 0 : b.fuerza };
}
