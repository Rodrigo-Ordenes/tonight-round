/*
 * El flipper del casino (V15): física propia, sin librerías. Una bola sobre una mesa inclinada (la gravedad apunta hacia
 * abajo de la pantalla), paredes como segmentos, parachoques redondos que patean, gomas que patean, aletas que giran
 * sobre su eje y empujan con la velocidad de su superficie, sensores (carriles, el pozo) y blancos que caen.
 * Todo en unidades de la mesa (MESA_W × MESA_H); el dibujo escala. Se integra en subpasos para que la bola nunca
 * atraviese una pared. Solo puntos: el marcador se convierte en créditos al terminar, nunca hay plata ni tragos.
 */

export type Vec = { x: number; y: number };
export type Segmento = { a: Vec; b: Vec; /** Patada al rebotar (goma) */ patada?: number; /** Solo choca si la bola baja (compuerta) */ soloBajando?: boolean };
export type Bola = { p: Vec; v: Vec };

export const BOLA_R = 9;
export const GRAVEDAD = 1400;
export const VEL_MAX = 2300;

export const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y });
export const dot = (a: Vec, b: Vec) => a.x * b.x + a.y * b.y;
export const len = (a: Vec) => Math.hypot(a.x, a.y);

/** El punto del segmento más cercano a p */
export function masCercano(p: Vec, a: Vec, b: Vec): Vec {
  const ab = sub(b, a);
  const t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / Math.max(1e-9, dot(ab, ab))));
  return { x: a.x + ab.x * t, y: a.y + ab.y * t };
}

/**
 * Choque de la bola con un punto de contacto `q` y radio extra `rq` (0 para una pared, el radio del poste o parachoques).
 * `vs` es la velocidad de la superficie en ese punto (la aleta que gira). Devuelve true si hubo choque.
 */
export function chocar(bola: Bola, q: Vec, rq: number, rebote: number, patada = 0, vs: Vec = { x: 0, y: 0 }): boolean {
  const d = sub(bola.p, q);
  const dist = len(d);
  const lim = BOLA_R + rq;
  if (dist >= lim) return false;
  const n = dist > 1e-6 ? { x: d.x / dist, y: d.y / dist } : { x: 0, y: -1 };
  // Fuera de la pared
  bola.p.x = q.x + n.x * lim;
  bola.p.y = q.y + n.y * lim;
  const rel = sub(bola.v, vs);
  const vn = dot(rel, n);
  if (vn < 0) {
    // Rebote con pérdida y un poco de roce en la tangente
    const t = { x: rel.x - vn * n.x, y: rel.y - vn * n.y };
    rel.x = t.x * 0.985 - rebote * vn * n.x;
    rel.y = t.y * 0.985 - rebote * vn * n.y;
    bola.v.x = rel.x + vs.x + n.x * patada;
    bola.v.y = rel.y + vs.y + n.y * patada;
  } else if (patada) {
    bola.v.x += n.x * patada * 0.5;
    bola.v.y += n.y * patada * 0.5;
  }
  return true;
}

export function chocarSegmento(bola: Bola, s: Segmento, rebote = 0.45): boolean {
  if (s.soloBajando && bola.v.y <= 0) return false;
  return chocar(bola, masCercano(bola.p, s.a, s.b), 0, rebote, s.patada ?? 0);
}

/* ---------- Aletas ---------- */

export type Aleta = {
  pivote: Vec;
  largo: number;
  /** Ángulo en reposo y arriba (radianes, y hacia abajo); la derecha es el espejo */
  reposo: number;
  arriba: number;
  lado: "izq" | "der";
  angulo: number;
  omega: number;
};

export const ALETA_R = 8;
const SUBE = 20; // rad/s
const BAJA = 13;

export function nuevaAleta(pivote: Vec, lado: "izq" | "der", largo = 66, reposo = 0.5, arriba = -0.42): Aleta {
  return { pivote, largo, reposo, arriba, lado, angulo: reposo, omega: 0 };
}

/** La punta de la aleta según su ángulo (la derecha es el espejo de la izquierda) */
export function punta(f: Aleta): Vec {
  const s = f.lado === "izq" ? 1 : -1;
  return { x: f.pivote.x + s * Math.cos(f.angulo) * f.largo, y: f.pivote.y + Math.sin(f.angulo) * f.largo };
}

/** Mueve la aleta hacia arriba (apretada) o al reposo; deja su velocidad angular para el choque */
export function moverAleta(f: Aleta, apretada: boolean, dt: number) {
  const objetivo = apretada ? f.arriba : f.reposo;
  const vel = apretada ? SUBE : BAJA;
  const antes = f.angulo;
  if (f.angulo > objetivo) f.angulo = Math.max(objetivo, f.angulo - vel * dt);
  else f.angulo = Math.min(objetivo, f.angulo + vel * dt);
  f.omega = (f.angulo - antes) / dt;
}

export function chocarAleta(bola: Bola, f: Aleta): boolean {
  const q = masCercano(bola.p, f.pivote, punta(f));
  // Velocidad de la superficie: ω × r (en la derecha el giro va al revés en x)
  const s = f.lado === "izq" ? 1 : -1;
  const r = sub(q, f.pivote);
  const w = f.omega * s;
  const vs = { x: -w * r.y, y: w * r.x };
  return chocar(bola, q, ALETA_R, 0.3, 0, vs);
}

/* ---------- Puntaje ---------- */

/** Lo que vale el marcador en créditos del casino al terminar (solo puntos, con tope) */
export const creditosPorPuntaje = (puntaje: number) => Math.min(150, Math.floor(Math.max(0, puntaje) / 2500));
