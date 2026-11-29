import { ALETA_R, barrer, BOLA_R, chocarAleta, len, moverAleta, nuevaAleta, punta, sub, type Aleta, type Bola, type Borde, type Segmento, type Vec } from "./fisica";

/*
 * La mesa del flipper de Tonight («La noche»): un diseño propio. Arriba, cinco carriles que encienden N·O·C·H·E;
 * al medio, tres parachoques (las bolas de espejo de la pista) y «la pista», un hoyo que guarda la bola y la devuelve;
 * a la izquierda, tres blancos que caen; abajo, dos gomas sobre carriles interiores anchos que llevan la bola a las
 * aletas (nada de rincones donde la bola se trabe). La bola se lanza por el carril de la derecha.
 * Unidades de la mesa: 400 × 760 (el dibujo escala).
 */

export const MESA_W = 400;
export const MESA_H = 760;

const P = (x: number, y: number): Vec => ({ x, y });
const seg = (a: Vec, b: Vec, extra: Partial<Segmento> = {}): Segmento => ({ a, b, ...extra });

/** El arco de arriba (centro, radio) que une la pared izquierda con la del carril */
export const ARCO = { c: P(202, 200), r: 190 };
const arco = (desde: number, hasta: number, n: number): Vec[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = desde + ((hasta - desde) * i) / n;
    return P(ARCO.c.x + Math.cos(t) * ARCO.r, ARCO.c.y + Math.sin(t) * ARCO.r);
  });

export const CARRIL_X = 378; // centro del carril de lanzamiento
export const BOLA_EN_CARRIL = P(CARRIL_X, 700);

const contorno = arco(Math.PI, 2 * Math.PI, 28);
/** Las gomas: triángulos sobre los carriles interiores (vértices: arriba, abajo, punta hacia la aleta) */
export const GOMAS_TRI: [Vec, Vec, Vec][] = [
  [P(54, 466), P(54, 556), P(100, 596)],
  [P(322, 466), P(322, 556), P(276, 596)],
];
/** Pivotes de las aletas y largo */
export const PIVOTES = [P(110, 664), P(266, 664)] as const;

/** Paredes fijas (sin patada) */
export const PAREDES: Segmento[] = [
  // Arco de arriba, con la pared izquierda y la exterior del carril
  ...contorno.slice(0, -1).map((p, i) => seg(p, contorno[i + 1])),
  seg(P(12, 200), P(12, 596)),
  seg(P(392, 200), P(392, 760)),
  // Pared interior del carril
  seg(P(364, 232), P(364, 760)),
  // Carriles interiores: guías anchas que llevan la bola a cada aleta (40 de ancho entre la pared y la goma)
  // terminan por encima del eje de la aleta (como en una mesa real) para que la bola caiga sobre ella sin escalón
  seg(P(12, 596), P(101, 648)),
  seg(P(364, 596), P(275, 648)),
  // Pared de cada goma (los lados que no patean)
  seg(GOMAS_TRI[0][0], GOMAS_TRI[0][1]),
  seg(GOMAS_TRI[0][1], GOMAS_TRI[0][2]),
  seg(GOMAS_TRI[1][0], GOMAS_TRI[1][1]),
  seg(GOMAS_TRI[1][1], GOMAS_TRI[1][2]),
  // El desviador de la órbita: la bola que da la vuelta por arriba cae a los carriles y los parachoques (en vez de
  // bajar pegada a la pared izquierda directo a las aletas)
  // (termina lejos del primer poste: entre ambos pasa la bola holgada, sin una «V» donde encajarse)
  seg(P(34, 112), P(80, 146)),
  // Postes de los carriles de arriba
  ...[112, 152, 192, 232, 272, 312].map((x) => seg(P(x, 108), P(x, 146))),
];
/** La compuerta del carril: deja salir la bola, pero no volver a entrar */
export const COMPUERTA: Segmento = seg(P(364, 230), P(392, 204), { soloBajando: true });
/** Las gomas: patean la bola hacia el centro */
export const GOMAS: Segmento[] = GOMAS_TRI.map(([a, , c]) => seg(a, c, { elasticidad: 0.55, patada: 420 }));

export type Parachoques = { c: Vec; r: number };
export const PARACHOQUES: Parachoques[] = [
  { c: P(142, 272), r: 24 },
  { c: P(240, 272), r: 24 },
  { c: P(191, 346), r: 24 },
];
export const LETRAS = ["N", "O", "C", "H", "E"] as const;
/** Sensores de los carriles de arriba (centro de cada carril) */
export const CARRILES: Vec[] = [132, 172, 212, 252, 292].map((x) => P(x, 128));
/** La pista: el hoyo que guarda la bola */
export const POZO = { c: P(190, 446), r: 15 };
/** Los blancos que caen (a la izquierda, mirando al centro) */
export const BLANCOS: Segmento[] = [0, 1, 2].map((i) => seg(P(58, 300 + i * 34), P(58, 326 + i * 34)));

export const PUNTOS = { parachoques: 100, goma: 30, carril: 250, noche: 5000, pozo: 2500, blanco: 500, blancosTodos: 3000 } as const;
const SALVADA_MS = 6000;
const POZO_MS = 900;
export const BOLAS = 3;

export type Evento = "parachoques" | "goma" | "aleta" | "carril" | "noche" | "pozo" | "blanco" | "blancos" | "lanzar" | "salvada" | "perdida" | "fin" | "empuje";

export type Partida = {
  bola: Bola;
  aletas: [Aleta, Aleta];
  puntaje: number;
  multiplicador: number;
  bolas: number; // las que quedan, contando la que está en juego
  enCarril: boolean;
  carga: number; // 0–1 del lanzador
  carriles: boolean[];
  blancos: boolean[]; // true = caído
  /** Destellos de luz (ms restantes) para el dibujo */
  luz: { parachoques: number[]; gomas: number[]; pozo: number; noche: number };
  guardada: number; // ms que la bola sigue en la pista
  salvadaHasta: number; // reloj de la partida hasta el que una bola perdida vuelve
  salvable: boolean; // la bola salvada vale una vez por bola (si no, una bola que cae rápido volvería para siempre)
  reloj: number; // ms de partida
  quieta: number; // ms con la bola casi detenida (para destrabarla)
  ultimaPos: Vec; // dónde estaba la bola al empezar a medir si está quieta
  empujeHasta: number; // reloj hasta el que no se puede volver a empujar la mesa
  sobreCarril: number; // el carril que la bola está pisando (-1 ninguno): cuenta solo al entrar
  blancosVuelven: number;
  terminada: boolean;
};

export function nuevaPartida(): Partida {
  return {
    bola: { p: { ...BOLA_EN_CARRIL }, v: P(0, 0) },
    aletas: [nuevaAleta(PIVOTES[0], "izq"), nuevaAleta(PIVOTES[1], "der")],
    puntaje: 0,
    multiplicador: 1,
    bolas: BOLAS,
    enCarril: true,
    carga: 0,
    carriles: LETRAS.map(() => false),
    blancos: BLANCOS.map(() => false),
    luz: { parachoques: PARACHOQUES.map(() => 0), gomas: GOMAS.map(() => 0), pozo: 0, noche: 0 },
    guardada: 0,
    salvadaHasta: 0,
    salvable: true,
    reloj: 0,
    quieta: 0,
    ultimaPos: { ...BOLA_EN_CARRIL },
    empujeHasta: 0,
    sobreCarril: -1,
    blancosVuelven: 0,
    terminada: false,
  };
}

export type Entrada = { izq: boolean; der: boolean; lanzar: boolean };

/** Empujar la mesa (el «tilt» suave de Space Cadet): sacude la bola hacia arriba; una vez cada 0,8 s */
export function empujar(m: Partida): Evento[] {
  if (m.enCarril || m.guardada > 0 || m.terminada || m.reloj < m.empujeHasta) return [];
  m.empujeHasta = m.reloj + 800;
  m.bola.v.y -= 320;
  m.bola.v.x += (Math.random() - 0.5) * 220;
  return ["empuje"];
}

/** Los bordes de la mesa para el barrido, con su material (como la elasticidad y suavidad de cada pieza en Space Cadet) */
function bordesDe(m: Partida): Borde[] {
  return [
    ...PAREDES.map((s, i) => ({ id: `p${i}`, seg: { ...s, elasticidad: 0.42, suavidad: 0.975 } })),
    { id: "compuerta", seg: { ...COMPUERTA, elasticidad: 0.3 } },
    ...GOMAS.map((s, i) => ({ id: `g${i}`, seg: s })),
    ...PARACHOQUES.map((pc, i) => ({ id: `b${i}`, circ: { c: pc.c, r: pc.r, elasticidad: 0.6, patada: 520 } })),
    ...BLANCOS.map((s, i) => ({ id: `t${i}`, seg: { ...s, elasticidad: 0.35 }, activo: () => !m.blancos[i] })),
  ];
}
const BORDES = new WeakMap<Partida, Borde[]>();

/** Suelta el lanzador: la bola sale por el carril con la fuerza cargada (siempre alcanza a subir) */
export function lanzar(m: Partida): Evento[] {
  if (!m.enCarril || m.terminada) return [];
  m.enCarril = false;
  m.bola.v = P(0, -(1380 + 720 * m.carga));
  m.carga = 0;
  m.salvadaHasta = m.salvable ? m.reloj + SALVADA_MS : 0;
  return ["lanzar"];
}

const sumar = (m: Partida, base: number) => {
  m.puntaje += base * m.multiplicador;
};

/** Un paso de simulación (dt en segundos, chico: lo parte `avanzar`) */
function paso(m: Partida, e: Entrada, dt: number, ev: Evento[]) {
  const [ai, ad] = m.aletas;
  const subiaI = ai.angulo;
  const subiaD = ad.angulo;
  moverAleta(ai, e.izq, dt);
  moverAleta(ad, e.der, dt);
  if (e.izq && subiaI === ai.reposo && ai.angulo !== subiaI) ev.push("aleta");
  if (e.der && subiaD === ad.reposo && ad.angulo !== subiaD) ev.push("aleta");

  const b = m.bola;
  if (m.enCarril) {
    b.p = { ...BOLA_EN_CARRIL };
    b.v = P(0, 0);
    return;
  }
  if (m.guardada > 0) {
    m.guardada -= dt * 1000;
    b.p = { ...POZO.c };
    b.v = P(0, 0);
    if (m.guardada <= 0) {
      // La pista devuelve la bola hacia arriba, con un poco de azar
      b.v = P((Math.random() - 0.5) * 360, -760);
      b.p = P(POZO.c.x, POZO.c.y - POZO.r - BOLA_R - 2);
    }
    return;
  }

  let bordes = BORDES.get(m);
  if (!bordes) BORDES.set(m, (bordes = bordesDe(m)));
  const tocados = barrer(b, dt, bordes);
  for (const id of tocados) {
    const i = Number(id.slice(1));
    if (id[0] === "g" && m.luz.gomas[i] <= 0) {
      m.luz.gomas[i] = 160;
      sumar(m, PUNTOS.goma);
      ev.push("goma");
    } else if (id[0] === "b") {
      if (m.luz.parachoques[i] <= 0) {
        sumar(m, PUNTOS.parachoques);
        ev.push("parachoques");
      }
      m.luz.parachoques[i] = 180;
    } else if (id[0] === "t" && !m.blancos[i]) {
      m.blancos[i] = true;
      sumar(m, PUNTOS.blanco);
      ev.push("blanco");
      if (m.blancos.every(Boolean)) {
        sumar(m, PUNTOS.blancosTodos);
        m.blancosVuelven = 1500;
        ev.push("blancos");
      }
    }
  }
  for (const a of m.aletas) chocarAleta(b, a);

  // Sensores de los carriles: N·O·C·H·E
  const pisa = CARRILES.findIndex((c) => len(sub(b.p, c)) < 14);
  const entra = pisa !== m.sobreCarril ? pisa : -1;
  m.sobreCarril = pisa;
  CARRILES.forEach((_, i) => {
    if (i === entra && !m.carriles[i]) {
      m.carriles[i] = true;
      sumar(m, PUNTOS.carril);
      ev.push("carril");
      if (m.carriles.every(Boolean)) {
        sumar(m, PUNTOS.noche);
        m.multiplicador = Math.min(5, m.multiplicador + 1);
        m.carriles = LETRAS.map(() => false);
        m.luz.noche = 1400;
        ev.push("noche");
      }
    }
  });
  // La pista guarda la bola si pasa por su centro
  if (len(sub(b.p, POZO.c)) < 9) {
    m.guardada = POZO_MS;
    m.luz.pozo = POZO_MS + 300;
    sumar(m, PUNTOS.pozo);
    ev.push("pozo");
  }
}

/** Avanza la partida `ms` milisegundos (en subpasos) y devuelve lo que pasó, para el sonido y la vibración */
export function avanzar(m: Partida, e: Entrada, ms: number): Evento[] {
  const ev: Evento[] = [];
  if (m.terminada) return ev;
  const total = Math.min(ms, 50) / 1000; // una pestaña que vuelve no hace saltar la bola
  const n = Math.max(1, Math.ceil(total / (1 / 600)));
  const dt = total / n;
  if (m.enCarril && e.lanzar) m.carga = Math.min(1, m.carga + total / 0.9);
  for (let i = 0; i < n; i++) paso(m, e, dt, ev);
  m.reloj += total * 1000;
  const bajar = (x: number) => Math.max(0, x - total * 1000);
  m.luz.parachoques = m.luz.parachoques.map(bajar);
  m.luz.gomas = m.luz.gomas.map(bajar);
  m.luz.pozo = bajar(m.luz.pozo);
  m.luz.noche = bajar(m.luz.noche);
  if (m.blancosVuelven > 0) {
    m.blancosVuelven = bajar(m.blancosVuelven);
    if (m.blancosVuelven === 0) m.blancos = BLANCOS.map(() => false);
  }

  // Bola trabada (como el StuckCounter de Space Cadet): si casi no se movió en medio segundo, fuera del carril y de la
  // pista, y no la está atajando una aleta levantada, recibe un empujoncito
  if (!m.enCarril && m.guardada <= 0) {
    m.quieta += total * 1000;
    if (m.quieta >= 500) {
      const atajada = m.aletas.some((f) => (f === m.aletas[0] ? e.izq : e.der) && len(sub(m.bola.p, punta(f))) < f.largo + BOLA_R + ALETA_R);
      if (len(sub(m.bola.p, m.ultimaPos)) < 3 && !atajada) {
        m.bola.v = P((Math.random() - 0.5) * 260, -420);
        ev.push("empuje");
      }
      m.quieta = 0;
      m.ultimaPos = { ...m.bola.p };
    }
  } else {
    m.quieta = 0;
    m.ultimaPos = { ...m.bola.p };
  }

  // Se fue por abajo
  if (m.bola.p.y > MESA_H + 30) {
    if (m.reloj < m.salvadaHasta) {
      m.enCarril = true;
      m.salvadaHasta = 0;
      m.salvable = false;
      ev.push("salvada");
    } else {
      m.bolas -= 1;
      m.multiplicador = 1;
      m.salvable = true;
      if (m.bolas <= 0) {
        m.terminada = true;
        ev.push("perdida", "fin");
      } else {
        m.enCarril = true;
        ev.push("perdida");
      }
    }
    m.bola = { p: { ...BOLA_EN_CARRIL }, v: P(0, 0) };
  }
  return ev;
}
