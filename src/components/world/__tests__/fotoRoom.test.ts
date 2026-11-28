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
    for (const m of ["blackjack", "ruleta", "frutillita", "tragamonedas", "tragabar", "jackpot"]) {
      expect(resolveView(CASINO_FOTO, `/casino/${m}`)).toBe(m);
      expect(CASINO_FOTO.viewpoints[m].position[2]).toBeLessThan(CASINO_FOTO.viewpoints.piso.position[2]);
    }
  });
});
