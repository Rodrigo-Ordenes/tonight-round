import { describe, expect, it } from "vitest";
import { ESTILOS_VIDA, MAX_HZ_LUCES, vidaUniforms } from "../foto/vida";

// La vida de las fotos: qué se mueve, cuánto y qué tan rápido, según el lugar
describe("vida de las fotos", () => {
  it("con movimiento reducido nada se mueve", () => {
    for (const e of ESTILOS_VIDA) expect(vidaUniforms(e, true).fuerza).toBe(0);
  });
  it("la lámpara respira, no parpadea (menos de ±12 %)", () => {
    expect(vidaUniforms("respira", false).fuerza).toBeLessThanOrEqual(0.12);
  });
  it("las luces del casino titilan sin destellar (≤ 3 por segundo)", () => {
    expect(MAX_HZ_LUCES).toBeLessThanOrEqual(3);
    expect(vidaUniforms("luces", false).velocidad).toBeLessThanOrEqual(MAX_HZ_LUCES);
  });
  it("cada estilo es distinto y se mueve sin movimiento reducido", () => {
    const modos = ESTILOS_VIDA.map((e) => vidaUniforms(e, false).modo);
    expect(new Set(modos).size).toBe(ESTILOS_VIDA.length);
    for (const e of ESTILOS_VIDA) expect(vidaUniforms(e, false).fuerza).toBeGreaterThan(0);
  });
});
