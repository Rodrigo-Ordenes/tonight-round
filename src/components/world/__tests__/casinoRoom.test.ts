import { describe, expect, it } from "vitest";
import { CASINO_ROOM, MESAS_PISO } from "../casino/casinoRoom";
import { hrefForView, parentOf, resolveView, viewsOf } from "../vista";

// El casino en primera persona (fase 2): cada mesa de hoy tiene su silla y su objeto en el piso
describe("casino en 3D", () => {
  it("cada vista tiene su punto de vista y cada mesa su ancla", () => {
    for (const v of viewsOf(CASINO_ROOM)) expect(CASINO_ROOM.viewpoints[v], v).toBeDefined();
    expect(CASINO_ROOM.anchors.map((a) => a.id).sort()).toEqual(["blackjack", "frutillita", "jackpot", "ruleta", "tragabar", "tragamonedas"]);
  });

  it("las URL de hoy dan su mesa y vuelven al piso", () => {
    for (const m of MESAS_PISO) {
      expect(resolveView(CASINO_ROOM, `/casino/${m.id}`)).toBe(m.id);
      expect(parentOf(CASINO_ROOM, m.id)).toBe("piso");
      expect(hrefForView(CASINO_ROOM, m.id)).toBe(`/casino/${m.id}`);
    }
    expect(resolveView(CASINO_ROOM, "/casino")).toBe("piso");
  });

  it("sentarse baja la cámara: en una mesa, a la altura de la silla mirando el paño; en una máquina, frente a la pantalla", () => {
    const piso = CASINO_ROOM.viewpoints.piso;
    for (const m of MESAS_PISO) {
      const s = m.seat;
      expect(s.position[1]).toBeLessThan(piso.position[1]);
      expect(s.position[0]).toBeCloseTo(m.at[0]);
      if (m.tipo === "mesa") expect(s.target[1]).toBeLessThan(s.position[1]);
      else expect(s.target[1]).toBeCloseTo(s.position[1]);
    }
  });

  it("las máquinas quedan en fila al fondo, sin tocarse", () => {
    const maq = MESAS_PISO.filter((m) => m.tipo === "maquina");
    expect(maq).toHaveLength(4);
    for (let i = 1; i < maq.length; i++) expect(maq[i].at[0] - maq[i - 1].at[0]).toBeGreaterThan(maq[i].size[0]);
  });
});
