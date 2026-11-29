import { describe, expect, it } from "vitest";
import { ALETA_R, BOLA_R, chocar, chocarAleta, chocarSegmento, creditosPorPuntaje, moverAleta, nuevaAleta, punta, type Bola } from "../fisica";
import { avanzar, BOLAS, CARRILES, lanzar, MESA_H, nuevaPartida, POZO, PUNTOS } from "../mesa";

const QUIETO = { izq: false, der: false, lanzar: false };
const correr = (m: ReturnType<typeof nuevaPartida>, ms: number, e = QUIETO) => {
  const ev = [];
  for (let t = 0; t < ms; t += 16) ev.push(...avanzar(m, e, 16));
  return ev;
};

describe("física del flipper", () => {
  it("la bola rebota en una pared y no la atraviesa", () => {
    const b: Bola = { p: { x: 100, y: 100 + BOLA_R - 2 }, v: { x: 0, y: -500 } };
    expect(chocarSegmento(b, { a: { x: 0, y: 100 }, b: { x: 200, y: 100 } })).toBe(true);
    expect(b.p.y).toBeGreaterThanOrEqual(100 + BOLA_R - 1e-9);
    expect(b.v.y).toBeGreaterThan(0);
  });
  it("la compuerta deja subir la bola pero no bajar", () => {
    const gate = { a: { x: 0, y: 100 }, b: { x: 200, y: 100 }, soloBajando: true };
    const sube: Bola = { p: { x: 100, y: 104 }, v: { x: 0, y: -800 } };
    expect(chocarSegmento(sube, gate)).toBe(false);
    const baja: Bola = { p: { x: 100, y: 96 }, v: { x: 0, y: 300 } };
    expect(chocarSegmento(baja, gate)).toBe(true);
  });
  it("un parachoques patea la bola hacia afuera", () => {
    const b: Bola = { p: { x: 130, y: 100 }, v: { x: -50, y: 0 } };
    chocar(b, { x: 100, y: 100 }, 24, 0.6, 520);
    expect(b.v.x).toBeGreaterThan(500);
  });
  it("la aleta apretada sube y lanza la bola hacia arriba", () => {
    const f = nuevaAleta({ x: 114, y: 646 }, "izq");
    const tip = punta(f);
    const b: Bola = { p: { x: (f.pivote.x + tip.x) / 2, y: (f.pivote.y + tip.y) / 2 - BOLA_R - 4 }, v: { x: 0, y: 200 } };
    for (let i = 0; i < 30; i++) {
      moverAleta(f, true, 1 / 600);
      chocarAleta(b, f);
    }
    expect(f.angulo).toBeLessThan(f.reposo);
    expect(b.v.y).toBeLessThan(-400);
  });
  it("la aleta derecha es el espejo de la izquierda", () => {
    const i = nuevaAleta({ x: 114, y: 646 }, "izq");
    const d = nuevaAleta({ x: 262, y: 646 }, "der");
    expect(punta(i).x - 114).toBeCloseTo(262 - punta(d).x);
    expect(punta(i).y).toBeCloseTo(punta(d).y);
  });
});

describe("la partida", () => {
  it("parte con la bola en el carril y la lanza hacia arriba", () => {
    const m = nuevaPartida();
    expect(m.enCarril).toBe(true);
    expect(lanzar(m)).toEqual(["lanzar"]);
    correr(m, 200);
    expect(m.bola.p.y).toBeLessThan(600);
  });
  it("cargar el lanzador más tiempo lo hace salir más fuerte", () => {
    const corto = nuevaPartida();
    avanzar(corto, { ...QUIETO, lanzar: true }, 16);
    lanzar(corto);
    const largo = nuevaPartida();
    for (let i = 0; i < 40; i++) avanzar(largo, { ...QUIETO, lanzar: true }, 16);
    lanzar(largo);
    expect(-largo.bola.v.y).toBeGreaterThan(-corto.bola.v.y);
  });
  it("la bola lanzada llega arriba y vuelve a la mesa (no al carril)", () => {
    const m = nuevaPartida();
    lanzar(m);
    let minY = Infinity;
    for (let t = 0; t < 1500; t += 16) {
      avanzar(m, QUIETO, 16);
      minY = Math.min(minY, m.bola.p.y);
    }
    expect(minY).toBeLessThan(80);
    expect(m.bola.p.x).toBeLessThan(370);
  });
  it("una bola perdida al tiro vuelve (bola salvada)", () => {
    const m = nuevaPartida();
    lanzar(m);
    m.bola.p = { x: 190, y: MESA_H + 40 };
    m.bola.v = { x: 0, y: 400 };
    expect(avanzar(m, QUIETO, 16)).toContain("salvada");
    expect(m.bolas).toBe(BOLAS);
    expect(m.enCarril).toBe(true);
  });
  it("después de la bola salvada, perderla cuesta una bola; sin bolas, se termina", () => {
    const m = nuevaPartida();
    for (let k = 0; k < BOLAS; k++) {
      lanzar(m);
      m.reloj += 10_000;
      m.bola.p = { x: 190, y: MESA_H + 40 };
      m.bola.v = { x: 0, y: 400 };
      avanzar(m, QUIETO, 16);
    }
    expect(m.bolas).toBe(0);
    expect(m.terminada).toBe(true);
  });
  it("los cinco carriles encienden NOCHE: bonus y multiplicador", () => {
    const m = nuevaPartida();
    lanzar(m);
    m.carriles = [true, true, true, true, false];
    m.bola.p = { ...CARRILES[4] };
    m.bola.v = { x: 0, y: 1 };
    const ev = avanzar(m, QUIETO, 4);
    expect(ev).toContain("noche");
    expect(m.multiplicador).toBe(2);
    expect(m.carriles.every((c) => !c)).toBe(true);
    expect(m.puntaje).toBeGreaterThanOrEqual(PUNTOS.noche + PUNTOS.carril);
  });
  it("la pista guarda la bola y después la devuelve hacia arriba", () => {
    const m = nuevaPartida();
    lanzar(m);
    m.bola.p = { ...POZO.c };
    m.bola.v = { x: 0, y: 10 };
    expect(avanzar(m, QUIETO, 4)).toContain("pozo");
    correr(m, 500);
    expect(m.bola.p).toEqual(POZO.c);
    correr(m, 450);
    expect(m.bola.p.y).toBeLessThan(POZO.c.y);
  });
  it("el puntaje se paga en créditos con tope, nunca negativos", () => {
    expect(creditosPorPuntaje(0)).toBe(0);
    expect(creditosPorPuntaje(12_600)).toBe(5);
    expect(creditosPorPuntaje(10_000_000)).toBe(150);
    expect(creditosPorPuntaje(-50)).toBe(0);
  });
  it("una partida larga sin tocar nada termina (la bola cae) y nunca se escapa de la mesa", () => {
    const m = nuevaPartida();
    for (let k = 0; k < 400 && !m.terminada; k++) {
      if (m.enCarril) {
        lanzar(m);
        m.salvadaHasta = 0;
      }
      avanzar(m, QUIETO, 16);
      expect(m.bola.p.x).toBeGreaterThan(0);
      expect(m.bola.p.x).toBeLessThan(400);
      expect(m.bola.p.y).toBeGreaterThan(-20);
    }
  });
  it("sin jugar, la partida termina sola (la bola salvada vale una vez por bola y nada la traba)", () => {
    const m = nuevaPartida();
    let t = 0;
    for (; t < 90_000 && !m.terminada; t += 16) {
      if (m.enCarril) lanzar(m);
      avanzar(m, QUIETO, 16);
    }
    expect(m.terminada).toBe(true);
    expect(t).toBeLessThan(60_000);
  });
  it("entre las aletas en reposo pasa la bola (el desagüe no queda tapado)", () => {
    const m = nuevaPartida();
    const [i, d] = m.aletas.map(punta);
    expect(d.x - i.x - 2 * ALETA_R).toBeGreaterThan(2 * BOLA_R + 2);
  });
  it("una bola soltada en cualquier lugar de la mesa se destraba antes de 1,2 s (como Space Cadet, medio segundo quieta)", () => {
    for (let x = 30; x <= 350; x += 40)
      for (let y = 240; y <= 640; y += 50) {
        const m = nuevaPartida();
        lanzar(m);
        m.salvadaHasta = 0;
        m.bola = { p: { x, y }, v: { x: 0, y: 0 } };
        let quieta = 0;
        let antes = { ...m.bola.p };
        for (let t = 0; t < 6000 && !m.enCarril && !m.terminada; t += 16) {
          avanzar(m, QUIETO, 16);
          const p = m.bola.p;
          quieta = Math.hypot(p.x - antes.x, p.y - antes.y) < 1 && m.guardada <= 0 ? quieta + 16 : 0;
          antes = { ...p };
          if (quieta >= 1200) throw new Error(`quieta ${quieta} ms en ${Math.round(p.x)},${Math.round(p.y)} (soltada en ${x},${y})`);
        }
      }
  });
  it("jugando al azar, la bola no se atrapa en ningún rincón (casi nunca hace falta destrabarla)", () => {
    // Semilla fija para que la prueba sea estable
    let s = 7;
    const azar = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const original = Math.random;
    Math.random = azar;
    try {
      let destrabes = 0;
      const lugares: Record<string, number> = {};
      for (let k = 0; k < 30; k++) {
        const m = nuevaPartida();
        let izq = false;
        let der = false;
        for (let t = 0; t < 60_000 && !m.terminada; t += 16) {
          if (m.enCarril) {
            m.carga = azar();
            lanzar(m);
          }
          if (azar() < 0.04) izq = !izq;
          if (azar() < 0.04) der = !der;
          if (avanzar(m, { izq, der, lanzar: false }, 16).includes("empuje")) {
            destrabes++;
            const key = `${Math.round(m.bola.p.x / 20)},${Math.round(m.bola.p.y / 20)}`;
            lugares[key] = (lugares[key] ?? 0) + 1;
          }
        }
      }
      expect(destrabes).toBeLessThan(20);
      expect(Math.max(0, ...Object.values(lugares))).toBeLessThan(8);
    } finally {
      Math.random = original;
    }
  });
});
