import { describe, expect, it } from "vitest";
import { BAR_ROOM, COUNTER_TOP, ESTACIONES_BARRA, VISTAS_RECETARIO } from "../bar/barRoom";
import { hrefForView, parentOf, resolveView, viewsOf } from "../vista";

// El bar en primera persona (fase 1): las URL de hoy siguen valiendo y cada vista tiene dónde poner la cámara
describe("bar en 3D", () => {
  it("cada vista del bar tiene su punto de vista", () => {
    for (const v of viewsOf(BAR_ROOM)) expect(BAR_ROOM.viewpoints[v], v).toBeDefined();
  });

  it("las URL de hoy dan su vista y vuelven a la barra", () => {
    for (const v of ["preparar", "sinalcohol", "recetario", "piscolometro", "diccionario"]) {
      expect(resolveView(BAR_ROOM, "/bar", `?ver=${v}`)).toBe(v);
      expect(parentOf(BAR_ROOM, v)).toBe("barra");
      expect(hrefForView(BAR_ROOM, v)).toBe(`/bar?ver=${v}`);
    }
  });

  it("«Sin alcohol» y el Diccionario se abren sobre la carta del Recetario", () => {
    for (const v of VISTAS_RECETARIO) expect(BAR_ROOM.viewpoints[v]).toEqual(BAR_ROOM.viewpoints.recetario);
  });

  it("las estaciones están sobre la cubierta, separadas y con su ancla", () => {
    const ids = BAR_ROOM.anchors.map((a) => a.id);
    expect(ids).toEqual(["preparar", "recetario", "piscolometro", "tiempo", "mitos"]);
    for (const a of BAR_ROOM.anchors) expect(a.at[1] - a.size[1] / 2).toBeCloseTo(COUNTER_TOP, 5);
    const xs = ESTACIONES_BARRA.map((e) => e.x);
    for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeGreaterThan(0.6);
  });

  it("de cerca, la cámara mira su estación desde delante y por encima de la barra", () => {
    for (const e of ESTACIONES_BARRA) {
      const vp = BAR_ROOM.viewpoints[e.id];
      if (!vp) continue;
      expect(vp.position[0]).toBeCloseTo(e.x);
      expect(vp.position[1]).toBeGreaterThan(COUNTER_TOP);
      expect(vp.position[2]).toBeGreaterThan(vp.target[2]);
    }
  });
});
