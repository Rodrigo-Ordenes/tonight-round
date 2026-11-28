/*
 * El flipper del casino (V15): física propia, hecha como la de 3D Pinball Space Cadet (según su código reconstruido,
 * github.com/k4zmu2a/SpaceCadetPinball, MIT): la bola avanza en pasos de media bola y en cada paso se lanza un rayo
 * para encontrar el primer borde que toca (choque barrido: nunca atraviesa ni se mete en una pared); cada borde tiene
 * su elasticidad (cuánto rebota) y su suavidad (cuánto roce); las aletas son segmentos que giran y patean según la
 * velocidad de su borde en el punto de contacto; los bordes recién tocados no se vuelven a tocar en el mismo paso; y
 * una bola quieta medio segundo se destraba. Unidades de la mesa (MESA_W × MESA_H); el dibujo escala.
 * Solo puntos: el marcador se convierte en créditos al terminar, nunca hay plata ni tragos.
 */

export type Vec = { x: number; y: number };
export type Material = { elasticidad?: number; suavidad?: number; /** Patada al rebotar (goma, parachoques) */ patada?: number };
export type Segmento = Material & { a: Vec; b: Vec; /** Solo choca si la bola baja (compuerta) */ soloBajando?: boolean };
export type Circulo = Material & { c: Vec; r: number };
export type Bola = { p: Vec; v: Vec };

export const BOLA_R = 9;
export const GRAVEDAD = 1400;
export const VEL_MAX = 2300;
const MIN_DIST = 0.002;
const SEPARACION = 0.05;

export const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y });
export const dot = (a: Vec, b: Vec) => a.x * b.x + a.y * b.y;
export const len = (a: Vec) => Math.hypot(a.x, a.y);

/** El punto del segmento más cercano a p */
export function masCercano(p: Vec, a: Vec, b: Vec): Vec {
  const ab = sub(b, a);
  const t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / Math.max(1e-9, dot(ab, ab))));
  return { x: a.x + ab.x * t, y: a.y + ab.y * t };
}

/* ---------- Rayos (como maths::ray_intersect_line / ray_intersect_circle) ---------- */

type Impacto = { t: number; n: Vec };

/** Rayo desde o en la dirección d (unitaria) contra un círculo de radio r: distancia al primer contacto */
function rayoCirculo(o: Vec, d: Vec, c: Vec, r: number, max: number): Impacto | null {
  const oc = sub(o, c);
  const b = dot(oc, d);
  const cc = dot(oc, oc) - r * r;
  if (cc < 0) {
    // Ya está adentro (no debería pasar): si se acerca, choca en el lugar
    const dist = len(oc) || 1;
    const n = { x: oc.x / dist, y: oc.y / dist };
    return dot(d, n) < 0 ? { t: 0, n } : null;
  }
  const disc = b * b - cc;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  if (t < -MIN_DIST || t > max) return null;
  const p = { x: o.x + d.x * t - c.x, y: o.y + d.y * t - c.y };
  const l = len(p) || 1;
  return { t: Math.max(0, t), n: { x: p.x / l, y: p.y / l } };
}

/** Rayo contra un segmento con grosor r (una cápsula: dos rectas paralelas y dos puntas redondas) */
function rayoCapsula(o: Vec, d: Vec, a: Vec, b: Vec, r: number, max: number): Impacto | null {
  const ab = sub(b, a);
  const L = len(ab);
  let mejor: Impacto | null = null;
  if (L > 1e-6) {
    const u = { x: ab.x / L, y: ab.y / L };
    for (const s of [1, -1]) {
      const n = { x: -u.y * s, y: u.x * s };
      const den = dot(d, n);
      if (den >= 0) continue; // se aleja de esa cara
      const t = (r - dot(sub(o, a), n)) / den;
      if (t < -MIN_DIST || t > max) continue;
      const q = { x: o.x + d.x * t - a.x, y: o.y + d.y * t - a.y };
      const k = dot(q, u);
      if (k < 0 || k > L) continue;
      if (!mejor || t < mejor.t) mejor = { t: Math.max(0, t), n };
    }
  }
  for (const p of [a, b]) {
    const h = rayoCirculo(o, d, p, r, max);
    if (h && (!mejor || h.t < mejor.t)) mejor = h;
  }
  return mejor;
}

/** Rebote (como maths::basic_collision): la normal se refleja con la elasticidad, la tangente pierde por la suavidad */
export function rebotar(bola: Bola, n: Vec, m: Material, vs: Vec = { x: 0, y: 0 }) {
  const rel = sub(bola.v, vs);
  const vn = dot(rel, n);
  if (vn >= 0) return;
  const e = m.elasticidad ?? 0.5;
  const s = m.suavidad ?? 0.97;
  const t = { x: rel.x - vn * n.x, y: rel.y - vn * n.y };
  // El roce cuenta según la fuerza del golpe: una bola que rueda apoyada (toca el borde en cada paso) no se frena
  const k = 1 - (1 - s) * Math.min(1, -vn / 300);
  bola.v.x = t.x * k - vn * e * n.x + vs.x + n.x * (m.patada ?? 0);
  bola.v.y = t.y * k - vn * e * n.y + vs.y + n.y * (m.patada ?? 0);
}

/** Un borde de la mesa para el barrido: segmento o círculo, con su material y un nombre para los eventos */
export type Borde = { id: string; seg?: Segmento; circ?: Circulo; activo?: () => boolean };

/**
 * Mueve la bola dt segundos en pasos de media bola, con un rayo por paso contra todos los bordes; devuelve los bordes que
 * tocó (para puntos y luces). La gravedad se aplica por paso.
 */
export function barrer(bola: Bola, dt: number, bordes: Borde[]): string[] {
  const tocados: string[] = [];
  bola.v.y += GRAVEDAD * dt;
  const vel = len(bola.v);
  if (vel > VEL_MAX) {
    bola.v.x *= VEL_MAX / vel;
    bola.v.y *= VEL_MAX / vel;
  }
  let resto = len(bola.v) * dt;
  let recientes: string[] = [];
  for (let iter = 0; iter < 12 && resto > 1e-6; iter++) {
    const v = len(bola.v);
    if (v < 1e-6) break;
    const d = { x: bola.v.x / v, y: bola.v.y / v };
    const paso = Math.min(resto, BOLA_R / 2);
    let mejor: (Impacto & { borde: Borde }) | null = null;
    for (const b of bordes) {
      if (b.activo && !b.activo()) continue;
      if (recientes.includes(b.id)) continue;
      if (b.seg?.soloBajando && bola.v.y <= 0) continue;
      const h = b.seg ? rayoCapsula(bola.p, d, b.seg.a, b.seg.b, BOLA_R, paso) : b.circ ? rayoCirculo(bola.p, d, b.circ.c, b.circ.r + BOLA_R, paso) : null;
      if (h && (!mejor || h.t < mejor.t)) mejor = { ...h, borde: b };
    }
    if (!mejor) {
      bola.p.x += d.x * paso;
      bola.p.y += d.y * paso;
      resto -= paso;
      recientes = [];
      continue;
    }
    const avance = Math.max(0, mejor.t - SEPARACION);
    bola.p.x += d.x * avance;
    bola.p.y += d.y * avance;
    resto -= Math.max(mejor.t, MIN_DIST);
    rebotar(bola, mejor.n, mejor.borde.seg ?? mejor.borde.circ ?? {});
    tocados.push(mejor.borde.id);
    recientes.push(mejor.borde.id);
    // Lo que quedaba del paso sigue con la velocidad nueva, pero con lo que se perdió en el rebote
    resto *= Math.min(1, len(bola.v) / Math.max(1e-6, v));
  }
  return tocados;
}

/** Choque inmediato con un punto de contacto (para pruebas y para empujar fuera si algo quedó superpuesto) */
export function chocar(bola: Bola, q: Vec, rq: number, rebote: number, patada = 0, vs: Vec = { x: 0, y: 0 }): boolean {
  const dd = sub(bola.p, q);
  const dist = len(dd);
  const lim = BOLA_R + rq;
  if (dist >= lim) return false;
  const n = dist > 1e-6 ? { x: dd.x / dist, y: dd.y / dist } : { x: 0, y: -1 };
  bola.p.x = q.x + n.x * lim;
  bola.p.y = q.y + n.y * lim;
  const vn = dot(sub(bola.v, vs), n);
  if (vn < 0) rebotar(bola, n, { elasticidad: rebote, suavidad: 0.985, patada }, vs);
  else if (patada) {
    bola.v.x += n.x * patada * 0.5;
    bola.v.y += n.y * patada * 0.5;
  }
  return true;
}

export function chocarSegmento(bola: Bola, s: Segmento, rebote = 0.45): boolean {
  if (s.soloBajando && bola.v.y <= 0) return false;
  return chocar(bola, masCercano(bola.p, s.a, s.b), 0, s.elasticidad ?? rebote, s.patada ?? 0);
}

/* ---------- Aletas (como TFlipperEdge) ---------- */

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
const SUBE = 22; // rad/s: sube en ~0,04 s, como las aletas reales
const BAJA = 12;
/** Cuánto de la velocidad del borde de la aleta pasa a la bola (CollisionMult) */
const PATADA_ALETA = 0.85;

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

/**
 * El choque de la aleta con la bola: la aleta es una cápsula que gira. Si se superponen, la bola sale por la normal y
 * recibe la velocidad del borde en el punto de contacto (ω·distancia al eje), como la patada de Space Cadet.
 */
export function chocarAleta(bola: Bola, f: Aleta): boolean {
  const q = masCercano(bola.p, f.pivote, punta(f));
  const dd = sub(bola.p, q);
  const dist = len(dd);
  const lim = BOLA_R + ALETA_R;
  if (dist >= lim) return false;
  const n = dist > 1e-6 ? { x: dd.x / dist, y: dd.y / dist } : { x: 0, y: -1 };
  bola.p.x = q.x + n.x * (lim + SEPARACION);
  bola.p.y = q.y + n.y * (lim + SEPARACION);
  const s = f.lado === "izq" ? 1 : -1;
  const r = sub(q, f.pivote);
  const w = f.omega * s;
  // Velocidad del borde en el contacto: ω × r
  const vs = { x: -w * r.y, y: w * r.x };
  const empuje = dot(vs, n);
  rebotar(bola, n, { elasticidad: 0.32, suavidad: 0.98 }, { x: 0, y: 0 });
  if (empuje > 0) {
    // La patada: la velocidad del borde, a lo largo de la normal
    const vn = dot(bola.v, n);
    const objetivo = empuje * (1 + PATADA_ALETA);
    if (vn < objetivo) {
      bola.v.x += n.x * (objetivo - vn);
      bola.v.y += n.y * (objetivo - vn);
    }
  }
  return true;
}

/* ---------- Puntaje ---------- */

/** Lo que vale el marcador en créditos del casino al terminar (solo puntos, con tope) */
export const creditosPorPuntaje = (puntaje: number) => Math.min(150, Math.floor(Math.max(0, puntaje) / 2500));
