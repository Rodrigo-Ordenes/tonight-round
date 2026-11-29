import { describe, expect, it } from "vitest";
import { BAR_FOTO, CASINO_FOTO, ESCENA_BAR, JUEGOS_FOTO, MUSICA_FOTO, SALA_FOTO } from "../foto/escenas";
import { FOTO_H, FOTO_W, spotAt } from "../foto/fotoRoom";
import { hrefForView, resolveView, viewsOf } from "../vista";

// La vía fotorreal: el mundo es la foto real con relieve; cada estación, un punto de luz sobre un objeto de la foto
const ROOMS = { bar: BAR_FOTO, casino: CASINO_FOTO, sala: SALA_FOTO, musica: MUSICA_FOTO, juegos: JUEGOS_FOTO };

describe("apartados fotográficos", () => {
  it.each(Object.entries(ROOMS))("%s: cada vista tiene cámara y es un mundo de foto", (_, room) => {
    expect(room.foto).toBe(true);
    for (const v of viewsOf(room)) expect(room.viewpoints[v], v).toBeDefined();
  });

  it.each(Object.entries(ROOMS))("%s: los puntos quedan dentro de lo que se ve desde el centro (con margen para su nombre)", (_, room) => {
    // Desde el centro se ve ~76 % del ancho de la foto en 16:10; el nombre de cada punto necesita aire a los lados
    for (const a of room.anchors) {
      expect(Math.abs(a.at[0]), a.id).toBeLessThanOrEqual(FOTO_W * 0.34);
      expect(Math.abs(a.at[1]), a.id).toBeLessThanOrEqual(FOTO_H * 0.36);
    }
  });

  it.each(Object.entries(ROOMS))("%s: al acercarse, el cuadro no muestra el borde de la foto", (_, room) => {
    for (const [v, vp] of Object.entries(room.viewpoints)) {
      const dist = vp.position[2] - vp.target[2];
      const halfH = dist * Math.tan(((vp.fov / 2) * Math.PI) / 180);
      const halfW = halfH * (16 / 10);
      // El cuadro (a la distancia del objeto) cabe dentro de la foto, en pantallas de hasta 16:10
      expect(Math.abs(vp.position[0]) + halfW, `${v} ancho`).toBeLessThanOrEqual(FOTO_W / 2 + 0.01);
      expect(Math.abs(vp.position[1]) + halfH, `${v} alto`).toBeLessThanOrEqual(FOTO_H / 2 + 0.01);
    }
  });

  it("el bar sigue con sus URL de hoy, y Sin alcohol y el Diccionario se abren sobre la carta", () => {
    for (const v of ["preparar", "sinalcohol", "recetario", "piscolometro", "diccionario"]) {
      expect(resolveView(BAR_FOTO, "/bar", `?ver=${v}`)).toBe(v);
      expect(hrefForView(BAR_FOTO, v)).toBe(`/bar?ver=${v}`);
    }
    expect(BAR_FOTO.viewpoints.sinalcohol).toEqual(BAR_FOTO.viewpoints.recetario);
    const copa = ESCENA_BAR.spots.find((s) => s.id === "piscolometro")!;
    expect(spotAt(copa)[0]).toBeLessThan(0); // la copa está a la izquierda de la foto
  });

  it("el casino lleva cada mesa a su página y la persona se acerca a ella", () => {
    for (const m of ["blackjack", "ruleta", "frutillita", "tragamonedas", "tragabar", "jackpot", "flipper", "luces"]) {
      expect(resolveView(CASINO_FOTO, `/casino/${m}`)).toBe(m);
      expect(CASINO_FOTO.viewpoints[m].position[2]).toBeLessThan(CASINO_FOTO.viewpoints.piso.position[2]);
    }
  });
});

import { cercaPara, focoPara, latido } from "../foto/fotoRoom";
import { ESCENA_CASINO } from "../foto/escenas";

describe("foco, primer plano y latido (V15, fases 2 a 4)", () => {
  it("en el centro todo está nítido; en una estación, el foco va a la profundidad de su objeto", () => {
    expect(focoPara(ESCENA_BAR, "barra").amount).toBe(0);
    const copa = ESCENA_BAR.spots.find((s) => s.id === "piscolometro")!;
    expect(focoPara(ESCENA_BAR, "piscolometro")).toEqual({ d: copa.d, amount: 1 });
    // Las pestañas del Recetario enfocan la contrabarra
    expect(focoPara(ESCENA_BAR, "sinalcohol").d).toBe(ESCENA_BAR.spots.find((s) => s.id === "recetario")!.d);
    expect(focoPara(ESCENA_BAR, null).amount).toBe(0);
  });
  it("el primer plano corresponde a la estación (y a sus vistas alias); sin foto de cerca, no hay", () => {
    expect(cercaPara(ESCENA_BAR, "piscolometro")).toBe("barra-copa");
    expect(cercaPara(ESCENA_BAR, "diccionario")).toBe("barra-contra");
    expect(cercaPara(ESCENA_BAR, "tiempo")).toBeNull();
    // Las mesas del casino se funden a su propia foto; las máquinas ya están en la foto del casino
    expect(cercaPara(ESCENA_CASINO, "blackjack")).toBe("casino-blackjack");
    expect(cercaPara(ESCENA_CASINO, "ruleta")).toBe("casino-ruleta");
    expect(cercaPara(ESCENA_CASINO, "jackpot")).toBeNull();
    expect(cercaPara(ESCENA_BAR, "barra")).toBeNull();
  });
  it("el latido golpea en cada tiempo y se apaga antes del siguiente", () => {
    expect(latido(3)).toBeCloseTo(1);
    expect(latido(3.5)).toBeLessThan(0.15);
    expect(latido(3.99)).toBeLessThan(0.02);
    for (const b of [0, 0.2, 1.7, 9.3]) {
      expect(latido(b)).toBeGreaterThanOrEqual(0);
      expect(latido(b)).toBeLessThanOrEqual(1);
    }
  });
});
