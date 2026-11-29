/*
 * «La de luces» (V15): la maquinita de feria de luces, con diseño propio. Un anillo de 24 lámparas rodea el visor; cada
 * lámpara tiene un símbolo. Con los ocho botones se apuesta a uno o más símbolos (créditos del casino, solo puntos);
 * al jugar, la luz corre por el anillo, frena y se detiene en una lámpara: si apostaste a su símbolo, la máquina paga
 * la apuesta por el valor del símbolo. Lo raro paga más (hay menos lámparas suyas). Sin tragos entre los símbolos.
 */

export type SimboloLuz = "cereza" | "naranja" | "campana" | "sandia" | "estrella" | "siete" | "disco" | "logo";

export type InfoSimbolo = { id: SimboloLuz; nombre: string; emoji: string; paga: number };

/** Los ocho símbolos con lo que paga cada uno por crédito apostado (del más común al más raro) */
export const SIMBOLOS_LUZ: InfoSimbolo[] = [
  { id: "cereza", nombre: "Cereza", emoji: "🍒", paga: 3 },
  { id: "naranja", nombre: "Naranja", emoji: "🍊", paga: 4 },
  { id: "campana", nombre: "Campana", emoji: "🔔", paga: 5 },
  { id: "sandia", nombre: "Sandía", emoji: "🍉", paga: 7 },
  { id: "estrella", nombre: "Estrella", emoji: "⭐", paga: 10 },
  { id: "siete", nombre: "Siete", emoji: "7", paga: 10 },
  { id: "disco", nombre: "Bola de espejos", emoji: "🪩", paga: 20 },
  { id: "logo", nombre: "Tonight", emoji: "★", paga: 22 },
];
export const SIMBOLO_LUZ = new Map(SIMBOLOS_LUZ.map((s) => [s.id, s]));

/**
 * El anillo, en orden de las agujas del reloj desde la esquina de arriba a la izquierda (7 × 7 por el borde = 24):
 * 6 cerezas, 5 naranjas, 4 campanas, 3 sandías, 2 estrellas, 2 sietes, 1 bola de espejos y 1 Tonight, repartidos
 * para que los raros queden separados.
 */
export const ANILLO_LUZ: SimboloLuz[] = [
  "logo", "cereza", "naranja", "campana", "cereza", "sandia", "estrella",
  "cereza", "naranja", "siete", "campana",
  "cereza", "naranja", "disco", "sandia", "cereza", "campana", "naranja",
  "estrella", "cereza", "siete", "naranja", "sandia", "campana",
];

export const APUESTA_MAX = 9;

export type Apuestas = Partial<Record<SimboloLuz, number>>;

export const totalApostado = (a: Apuestas) => SIMBOLOS_LUZ.reduce((s, x) => s + (a[x.id] ?? 0), 0);

/** Sube la apuesta a un símbolo (de 0 a 9, como los botones de la máquina) */
export function apostar(a: Apuestas, id: SimboloLuz): Apuestas {
  return { ...a, [id]: Math.min(APUESTA_MAX, (a[id] ?? 0) + 1) };
}

/** Lo que paga la lámpara donde se detuvo la luz */
export function pagoLuces(a: Apuestas, lampara: number): number {
  const id = ANILLO_LUZ[((lampara % ANILLO_LUZ.length) + ANILLO_LUZ.length) % ANILLO_LUZ.length];
  return (a[id] ?? 0) * SIMBOLO_LUZ.get(id)!.paga;
}

/** Dónde se detiene la luz (cualquier lámpara con la misma probabilidad) y cuántos pasos da para llegar */
export function girarLuces(azar: () => number, desde: number): { lampara: number; pasos: number } {
  const n = ANILLO_LUZ.length;
  const lampara = Math.floor(azar() * n) % n;
  // Tres vueltas completas y lo que falte para llegar
  const pasos = 3 * n + ((lampara - desde + n) % n);
  return { lampara, pasos };
}

/** Lo que devuelve en promedio cada crédito apostado a un símbolo (menos de 1: la casa gana un poco, como en la feria) */
export const retornoDe = (id: SimboloLuz) => (ANILLO_LUZ.filter((x) => x === id).length / ANILLO_LUZ.length) * SIMBOLO_LUZ.get(id)!.paga;

/**
 * Cuánto tarda la luz entre una lámpara y la siguiente en el paso k de `total`: arranca rápido y frena al final
 * (como el motor de la maquinita). En milisegundos.
 */
export function ritmoLuz(k: number, total: number): number {
  const resto = total - k;
  if (resto > 14) return 38;
  return 38 + (14 - resto) ** 2 * 2.2;
}
