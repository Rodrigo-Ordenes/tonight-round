import { punta, ALETA_R, BOLA_R } from "@/lib/flipper/fisica";
import { BLANCOS, BOLA_EN_CARRIL, CARRILES, COMPUERTA, GOMAS, GOMAS_TRI, LETRAS, MESA_H, MESA_W, PARACHOQUES, PAREDES, POZO, type Partida } from "@/lib/flipper/mesa";

/*
 * El dibujo de la mesa del flipper «La noche», en canvas 2D: el paño (pintarFondo, una vez), las luces que cambian con
 * la jugada (dibujarLuces) y las piezas que se mueven (dibujarPiezas). En 3D, el paño y las luces son la textura de la
 * mesa y las piezas son mallas; sin WebGL, se dibuja todo aquí.
 */

export const ORO = "#E4B853";
export const ORO_CLARO = "#FCD98A";
export const NEON = "#67AAFF";
export const MORADO = "#B93EF3";

/** Lámparas del paño: columnas que corren en espera y se encienden con la jugada */
export const LAMPARAS: { x: number; y: number; c: "oro" | "neon" | "morado"; grupo: "izq" | "der" | "centro" }[] = [
  ...[0, 1, 2, 3, 4].map((i) => ({ x: 82, y: 290 + i * 22, c: "oro" as const, grupo: "izq" as const })),
  ...[0, 1, 2, 3, 4].map((i) => ({ x: 312, y: 300 + i * 22, c: "neon" as const, grupo: "der" as const })),
  ...[0, 1, 2, 3, 4, 5].map((i) => ({ x: 115 + i * 30, y: 380, c: "morado" as const, grupo: "centro" as const })),
];

/** El paño y todo lo que no se mueve, pintado una vez a la resolución de la pantalla */
export function pintarFondo(escala: number, paredes = true): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.round(MESA_W * escala);
  c.height = Math.round(MESA_H * escala);
  const g = c.getContext("2d")!;
  g.scale(escala, escala);

  // Paño impreso, como una mesa real: cielo de noche índigo arriba, morado al medio y rojo de casino abajo
  const fondo = g.createLinearGradient(0, 0, 0, MESA_H);
  fondo.addColorStop(0, "#1c1a5e");
  fondo.addColorStop(0.42, "#3b1460");
  fondo.addColorStop(0.75, "#5c1130");
  fondo.addColorStop(1, "#2a0710");
  g.fillStyle = fondo;
  g.fillRect(0, 0, MESA_W, MESA_H);
  const halo = g.createRadialGradient(200, 150, 10, 200, 150, 320);
  halo.addColorStop(0, "rgba(228,184,83,0.22)");
  halo.addColorStop(1, "rgba(228,184,83,0)");
  g.fillStyle = halo;
  g.fillRect(0, 0, MESA_W, MESA_H);

  // Trama de rombos del paño, apenas visible (como la impresión de una mesa real)
  g.save();
  g.strokeStyle = "rgba(228,184,83,0.05)";
  g.lineWidth = 1;
  for (let k = -MESA_H; k < MESA_W + MESA_H; k += 22) {
    g.beginPath();
    g.moveTo(k, 0);
    g.lineTo(k - MESA_H * 0.6, MESA_H);
    g.moveTo(k, 0);
    g.lineTo(k + MESA_H * 0.6, MESA_H);
    g.stroke();
  }
  g.restore();

  // El horizonte de la ciudad de noche, en neón, bajo el arco
  g.save();
  g.beginPath();
  g.arc(202, 200, 186, Math.PI, 2 * Math.PI);
  g.lineTo(388, 236);
  g.lineTo(16, 236);
  g.closePath();
  g.clip();
  const cielo = g.createLinearGradient(0, 20, 0, 236);
  cielo.addColorStop(0, "rgba(58,16,90,0.55)");
  cielo.addColorStop(1, "rgba(16,6,24,0)");
  g.fillStyle = cielo;
  g.fillRect(0, 0, MESA_W, 236);
  const edificios = [
    [30, 70], [52, 110], [78, 60], [98, 130], [126, 90], [150, 150], [176, 100], [204, 170], [232, 120], [256, 85], [282, 140], [306, 95], [330, 115], [352, 70],
  ];
  g.fillStyle = "rgba(10,4,14,0.9)";
  g.strokeStyle = "rgba(185,62,243,0.55)";
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(16, 236);
  for (const [x, h] of edificios) {
    g.lineTo(x - 11, 236 - h * 0.62);
    g.lineTo(x + 11, 236 - h * 0.62);
  }
  g.lineTo(388, 236);
  g.closePath();
  g.fill();
  g.stroke();
  // Ventanas encendidas
  for (const [x, h] of edificios)
    for (let yy = 236 - h * 0.62 + 6; yy < 230; yy += 9)
      for (const dx of [-6, 0, 6]) if ((x * 7 + yy * 3 + dx * 11) % 5 < 2) {
        g.fillStyle = (x + yy) % 3 ? "rgba(252,217,138,0.5)" : "rgba(103,170,255,0.5)";
        g.fillRect(x + dx - 1.5, yy, 3, 3);
      }
  g.restore();

  // Chevrones de la pista de baile hacia el centro
  for (let k = 0; k < 4; k++) {
    g.strokeStyle = `rgba(103,170,255,${0.08 + k * 0.04})`;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(150, 540 - k * 14);
    g.lineTo(190, 520 - k * 14);
    g.lineTo(230, 540 - k * 14);
    g.stroke();
  }

  // Columnas de lámparas (apagadas; el dibujo las enciende)
  for (const l of LAMPARAS) {
    g.fillStyle = "rgba(0,0,0,0.5)";
    g.beginPath();
    g.arc(l.x, l.y, 5.5, 0, Math.PI * 2);
    g.fill();
    // Insertos de vidrio de color: se ven aunque estén apagados, como en una mesa real
    g.fillStyle = l.c === "oro" ? "rgba(252,217,138,0.38)" : l.c === "neon" ? "rgba(120,190,255,0.38)" : "rgba(214,110,255,0.38)";
    g.beginPath();
    g.arc(l.x, l.y, 4.5, 0, Math.PI * 2);
    g.fill();
  }

  // Rosetón central (la bola de espejos de la pista): anillos y rayos de luz
  g.save();
  g.translate(190, 446);
  for (let i = 0; i < 24; i++) {
    g.rotate((Math.PI * 2) / 24);
    const ray = g.createLinearGradient(0, 0, 0, -150);
    ray.addColorStop(0, i % 2 ? "rgba(214,110,255,0.42)" : "rgba(120,190,255,0.38)");
    ray.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = ray;
    g.beginPath();
    g.moveTo(-5, 0);
    g.lineTo(5, 0);
    g.lineTo(20, -150);
    g.lineTo(-20, -150);
    g.closePath();
    g.fill();
  }
  for (const [r, a] of [
    [64, 0.35],
    [46, 0.22],
    [30, 0.5],
  ] as const) {
    g.strokeStyle = `rgba(228,184,83,${a})`;
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.stroke();
  }
  // Las lámparas apagadas alrededor de la pista
  for (let i = 0; i < 12; i++) {
    const t = (i / 12) * Math.PI * 2;
    g.fillStyle = "rgba(252,217,138,0.4)";
    g.beginPath();
    g.arc(Math.cos(t) * 46, Math.sin(t) * 46, 4, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();

  // Flechas de inserto hacia los carriles y hacia la pista
  const flecha = (x: number, y: number, ang: number, color: string) => {
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, -12);
    g.lineTo(9, 6);
    g.lineTo(0, 1);
    g.lineTo(-9, 6);
    g.closePath();
    g.fill();
    g.restore();
  };
  for (const [x, y, a] of [
    [100, 420, -0.5],
    [280, 420, 0.5],
    [190, 520, 0],
    [190, 548, 0],
  ] as const)
    flecha(x, y, a, "rgba(120,190,255,0.55)");

  // Letrero de la mesa
  g.textAlign = "center";
  g.fillStyle = "rgba(252,217,138,0.5)";
  g.font = "700 11px ui-sans-serif, system-ui";
  g.fillText("L A   P I S T A", 190, 486);
  g.font = "800 22px ui-sans-serif, system-ui";
  g.fillStyle = "rgba(252,217,138,0.12)";
  g.fillText("TONIGHT", 190, 600);

  // Base de los parachoques
  for (const p of PARACHOQUES) {
    g.fillStyle = "rgba(0,0,0,0.55)";
    g.beginPath();
    g.arc(p.c.x + 3, p.c.y + 5, p.r + 4, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "rgba(228,184,83,0.55)";
    g.lineWidth = 2;
    g.beginPath();
    g.arc(p.c.x, p.c.y, p.r + 3, 0, Math.PI * 2);
    g.stroke();
  }

  // Gomas: triángulos rellenos con la goma blanca del lado que patea
  for (const [a, b, c] of GOMAS_TRI.map((v) => v.map((q) => [q.x, q.y] as const))) {
    const tri = g.createLinearGradient(a[0], a[1], c[0], c[1]);
    tri.addColorStop(0, "#5a1420");
    tri.addColorStop(1, "#2a0a10");
    g.fillStyle = tri;
    g.beginPath();
    g.moveTo(a[0], a[1]);
    g.lineTo(b[0], b[1]);
    g.lineTo(c[0], c[1]);
    g.closePath();
    g.fill();
  }

  // Plásticos de colores sobre las gomas (translúcidos, con su filo)
  for (const [pts, col] of [
    [[[60, 462], [60, 510], [86, 530]], "rgba(103,170,255,0.32)"],
    [[[316, 462], [316, 510], [290, 530]], "rgba(185,62,243,0.32)"],
  ] as const) {
    g.fillStyle = col;
    g.strokeStyle = "rgba(255,255,255,0.35)";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    g.lineTo(pts[1][0], pts[1][1]);
    g.lineTo(pts[2][0], pts[2][1]);
    g.closePath();
    g.fill();
    g.stroke();
  }
  // Carriles interiores: rieles cromados junto a las guías
  g.strokeStyle = "rgba(201,203,212,0.55)";
  g.lineWidth = 2;
  for (const [a, b] of [
    [[30, 590], [100, 634]],
    [[346, 590], [276, 634]],
  ] as const) {
    g.beginPath();
    g.moveTo(a[0], a[1]);
    g.lineTo(b[0], b[1]);
    g.stroke();
  }

  // Paredes: filo dorado con brillo, sobre una sombra
  const pared = (lw: number, color: string | CanvasGradient, blur = 0, sombra = "transparent") => {
    g.save();
    g.lineCap = "round";
    g.lineJoin = "round";
    g.lineWidth = lw;
    g.strokeStyle = color;
    g.shadowBlur = blur;
    g.shadowColor = sombra;
    for (const s of PAREDES) {
      g.beginPath();
      g.moveTo(s.a.x, s.a.y);
      g.lineTo(s.b.x, s.b.y);
      g.stroke();
    }
    g.restore();
  };
  if (!paredes) return c;
  pared(9, "rgba(0,0,0,0.6)");
  const oro = g.createLinearGradient(0, 0, MESA_W, MESA_H);
  oro.addColorStop(0, ORO_CLARO);
  oro.addColorStop(0.5, ORO);
  oro.addColorStop(1, "#8d6a00");
  pared(4.5, oro, 10, "rgba(228,184,83,0.55)");
  pared(1.2, "rgba(255,248,225,0.7)");
  // La compuerta, plateada
  g.strokeStyle = "#c9cbd4";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(COMPUERTA.a.x, COMPUERTA.a.y);
  g.lineTo(COMPUERTA.b.x, COMPUERTA.b.y);
  g.stroke();
  // Carril de lanzamiento: un riel cromado
  const riel = g.createLinearGradient(364, 0, 392, 0);
  riel.addColorStop(0, "rgba(255,255,255,0.03)");
  riel.addColorStop(0.5, "rgba(255,255,255,0.09)");
  riel.addColorStop(1, "rgba(255,255,255,0.03)");
  g.fillStyle = riel;
  g.fillRect(366, 232, 24, 528);
  return c;
}

/** Las luces del paño: la pista, las lámparas, N·O·C·H·E, el multiplicador y la bola salvada */
export function dibujarLuces(g: CanvasRenderingContext2D, m: Partida) {
  // Lámparas de la pista (se encienden al guardar la bola) y su anillo
  const pozoLuz = Math.min(1, m.luz.pozo / 600);
  for (let i = 0; i < 12; i++) {
    const t = (i / 12) * Math.PI * 2 + m.reloj / 900;
    const on = pozoLuz > 0 || (Math.floor(m.reloj / 160) + i) % 12 === 0;
    if (!on) continue;
    g.fillStyle = pozoLuz > 0 ? `rgba(252,217,138,${0.5 + pozoLuz * 0.5})` : "rgba(185,62,243,0.7)";
    g.beginPath();
    g.arc(POZO.c.x + Math.cos(t) * 46, POZO.c.y + Math.sin(t) * 46, 4, 0, Math.PI * 2);
    g.fill();
  }
  const hoyo = g.createRadialGradient(POZO.c.x, POZO.c.y, 2, POZO.c.x, POZO.c.y, POZO.r + 6);
  hoyo.addColorStop(0, "#000");
  hoyo.addColorStop(0.7, "#120408");
  hoyo.addColorStop(1, pozoLuz > 0 ? `rgba(252,217,138,${pozoLuz})` : "rgba(228,184,83,0.6)");
  g.fillStyle = hoyo;
  g.beginPath();
  g.arc(POZO.c.x, POZO.c.y, POZO.r + 4, 0, Math.PI * 2);
  g.fill();

  // Lámparas: corren en espera; con la bola en juego se encienden según la jugada
  const enEspera = m.enCarril;
  LAMPARAS.forEach((l, i) => {
    const corre = Math.floor(m.reloj / 110) % 6 === i % 6;
    const on =
      (enEspera && corre) ||
      (l.grupo === "izq" && m.blancos.filter(Boolean).length > (i % 5) * 0.6) ||
      (l.grupo === "der" && m.multiplicador - 1 > i % 5) ||
      (l.grupo === "centro" && (m.luz.pozo > 0 || m.luz.noche > 0 || m.luz.parachoques.some((x) => x > 0)) && corre);
    if (!on) return;
    const col = l.c === "oro" ? "252,217,138" : l.c === "neon" ? "103,170,255" : "185,62,243";
    const glow = g.createRadialGradient(l.x, l.y, 1, l.x, l.y, 12);
    glow.addColorStop(0, `rgba(${col},0.9)`);
    glow.addColorStop(0.4, `rgba(${col},0.35)`);
    glow.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = glow;
    g.beginPath();
    g.arc(l.x, l.y, 12, 0, Math.PI * 2);
    g.fill();
  });

  // Carriles: N·O·C·H·E
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = "800 15px ui-sans-serif, system-ui";
  const noche = m.luz.noche > 0 && Math.floor(m.luz.noche / 120) % 2 === 0;
  CARRILES.forEach((c, i) => {
    const on = m.carriles[i] || noche;
    if (on) {
      const glow = g.createRadialGradient(c.x, c.y + 32, 2, c.x, c.y + 32, 22);
      glow.addColorStop(0, "rgba(252,217,138,0.55)");
      glow.addColorStop(1, "rgba(252,217,138,0)");
      g.fillStyle = glow;
      g.fillRect(c.x - 22, c.y + 10, 44, 44);
    }
    g.fillStyle = on ? ORO_CLARO : "rgba(252,217,138,0.22)";
    g.fillText(LETRAS[i], c.x, c.y + 32);
  });

  // Multiplicador y bola salvada
  g.font = "800 11px ui-sans-serif, system-ui";
  [2, 3, 4, 5].forEach((x, i) => {
    const on = m.multiplicador >= x;
    g.fillStyle = on ? ORO_CLARO : "rgba(252,217,138,0.18)";
    g.fillText(`${x}×`, 148 + i * 28, 572);
  });
  const salvando = !m.enCarril && m.reloj < m.salvadaHasta;
  g.fillStyle = salvando && Math.floor(m.reloj / 250) % 2 === 0 ? NEON : "rgba(103,170,255,0.18)";
  g.font = "800 9px ui-sans-serif, system-ui";
  g.fillText("TE LA DEVUELVO", 190, 712);

}

/** Las piezas que se mueven (modo 2D): blancos, gomas, parachoques, lanzador, aletas y la bola */
export function dibujarPiezas(g: CanvasRenderingContext2D, m: Partida, estela: { x: number; y: number }[], reduce: boolean) {
  // Blancos que caen
  BLANCOS.forEach((s, i) => {
    const caido = m.blancos[i];
    g.fillStyle = caido ? "rgba(255,255,255,0.08)" : "#d4182c";
    g.strokeStyle = caido ? "transparent" : ORO_CLARO;
    g.lineWidth = 1;
    g.beginPath();
    g.roundRect(s.a.x - 4, s.a.y, 8, s.b.y - s.a.y, 2);
    g.fill();
    if (!caido) g.stroke();
  });

  // Gomas: destello al patear
  GOMAS.forEach((s, i) => {
    const l = Math.min(1, m.luz.gomas[i] / 160);
    g.strokeStyle = l > 0 ? `rgba(255,255,255,${0.6 + 0.4 * l})` : "rgba(245,240,230,0.75)";
    g.lineWidth = 4;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(s.a.x, s.a.y);
    g.lineTo(s.b.x, s.b.y);
    g.stroke();
    if (l > 0) {
      g.strokeStyle = `rgba(185,62,243,${0.5 * l})`;
      g.lineWidth = 12;
      g.stroke();
    }
  });

  // Parachoques: bolas de espejo con su destello
  PARACHOQUES.forEach((p, i) => {
    const l = Math.min(1, m.luz.parachoques[i] / 180);
    if (l > 0) {
      const glow = g.createRadialGradient(p.c.x, p.c.y, p.r * 0.6, p.c.x, p.c.y, p.r * 2.4);
      glow.addColorStop(0, `rgba(185,62,243,${0.55 * l})`);
      glow.addColorStop(1, "rgba(185,62,243,0)");
      g.fillStyle = glow;
      g.beginPath();
      g.arc(p.c.x, p.c.y, p.r * 2.4, 0, Math.PI * 2);
      g.fill();
    }
    const cap = g.createRadialGradient(p.c.x - 7, p.c.y - 8, 2, p.c.x, p.c.y, p.r);
    const tono = [MORADO, NEON, "#e4b853"][i % 3];
    cap.addColorStop(0, "#ffffff");
    cap.addColorStop(0.3, l > 0 ? "#ffffff" : "#d9dbe4");
    cap.addColorStop(1, l > 0 ? tono : "#43444e");
    g.fillStyle = cap;
    g.beginPath();
    g.arc(p.c.x, p.c.y, p.r, 0, Math.PI * 2);
    g.fill();
    // Espejitos
    g.save();
    g.beginPath();
    g.arc(p.c.x, p.c.y, p.r, 0, Math.PI * 2);
    g.clip();
    g.strokeStyle = "rgba(0,0,0,0.22)";
    g.lineWidth = 1;
    for (let k = -p.r; k <= p.r; k += 6) {
      g.beginPath();
      g.moveTo(p.c.x + k, p.c.y - p.r);
      g.lineTo(p.c.x + k, p.c.y + p.r);
      g.moveTo(p.c.x - p.r, p.c.y + k);
      g.lineTo(p.c.x + p.r, p.c.y + k);
      g.stroke();
    }
    g.restore();
    // Anillo de color del parachoques y su valor
    g.strokeStyle = [MORADO, NEON, ORO][i % 3];
    g.lineWidth = 3;
    g.beginPath();
    g.arc(p.c.x, p.c.y, p.r - 1.5, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = "rgba(10,4,14,0.75)";
    g.beginPath();
    g.arc(p.c.x, p.c.y, 9, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = l > 0 ? "#fff" : ORO_CLARO;
    g.font = "800 8px ui-sans-serif, system-ui";
    g.fillText("100", p.c.x, p.c.y + 0.5);
  });

  // Lanzador: el resorte se comprime con la carga
  const comp = m.enCarril ? m.carga : 0;
  const top = BOLA_EN_CARRIL.y + BOLA_R + 2 + comp * 24;
  g.fillStyle = "#c9cbd4";
  g.fillRect(372, top, 12, 6);
  g.strokeStyle = "rgba(201,203,212,0.8)";
  g.lineWidth = 1.5;
  g.beginPath();
  const vueltas = 7;
  for (let k = 0; k <= vueltas * 2; k++) {
    const y = top + 6 + (k / (vueltas * 2)) * (MESA_H - top - 8);
    g.lineTo(k % 2 ? 384 : 372, y);
  }
  g.stroke();

  // Aletas: goma blanca con filo rojo y eje dorado
  for (const f of m.aletas) {
    const t = punta(f);
    g.lineCap = "round";
    g.strokeStyle = "rgba(0,0,0,0.5)";
    g.lineWidth = ALETA_R * 2 + 4;
    g.beginPath();
    g.moveTo(f.pivote.x + 3, f.pivote.y + 5);
    g.lineTo(t.x + 3, t.y + 5);
    g.stroke();
    g.strokeStyle = "#d4182c";
    g.lineWidth = ALETA_R * 2 + 2;
    g.beginPath();
    g.moveTo(f.pivote.x, f.pivote.y);
    g.lineTo(t.x, t.y);
    g.stroke();
    g.strokeStyle = "#f5f0e6";
    g.lineWidth = ALETA_R * 2 - 4;
    g.stroke();
    g.fillStyle = ORO;
    g.beginPath();
    g.arc(f.pivote.x, f.pivote.y, 4, 0, Math.PI * 2);
    g.fill();
  }

  // Estela y bola cromada
  const b = m.bola.p;
  if (!reduce) {
    estela.forEach((p, i) => {
      const a = (i + 1) / (estela.length + 1);
      g.fillStyle = `rgba(103,170,255,${0.18 * a})`;
      g.beginPath();
      g.arc(p.x, p.y, BOLA_R * (0.5 + 0.5 * a), 0, Math.PI * 2);
      g.fill();
    });
  }
  g.fillStyle = "rgba(0,0,0,0.45)";
  g.beginPath();
  g.ellipse(b.x + 4, b.y + 6, BOLA_R, BOLA_R * 0.8, 0, 0, Math.PI * 2);
  g.fill();
  const cromo = g.createRadialGradient(b.x - 3, b.y - 4, 1, b.x, b.y, BOLA_R);
  cromo.addColorStop(0, "#ffffff");
  cromo.addColorStop(0.3, "#e9eef7");
  cromo.addColorStop(0.75, "#7b7f8c");
  cromo.addColorStop(1, "#2b2d35");
  g.fillStyle = cromo;
  g.beginPath();
  g.arc(b.x, b.y, BOLA_R, 0, Math.PI * 2);
  g.fill();
  // Reflejo del neón de la mesa en la bola
  g.fillStyle = "rgba(185,62,243,0.35)";
  g.beginPath();
  g.arc(b.x + 3, b.y + 4, BOLA_R * 0.35, 0, Math.PI * 2);
  g.fill();
}

/** Todo en 2D (sin WebGL) */
export function dibujar(g: CanvasRenderingContext2D, m: Partida, fondo: HTMLCanvasElement, escala: number, estela: { x: number; y: number }[], reduce: boolean) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(fondo, 0, 0);
  g.setTransform(escala, 0, 0, escala, 0, 0);
  dibujarLuces(g, m);
  dibujarPiezas(g, m, estela, reduce);
}
