import { describe, expect, it } from "vitest";
import { TEMA_BASE, temaDe } from "../temaApartado";

// V15, fase 8: la barra de estado del teléfono toma el tono del apartado
describe("temaDe", () => {
  it("cada apartado tiene su tono oscuro y el resto usa el de la casa", () => {
    expect(temaDe("/")).toBe(TEMA_BASE);
    expect(temaDe("/casino/ruleta")).not.toBe(TEMA_BASE);
    expect(temaDe("/bar")).not.toBe(temaDe("/casino"));
    expect(temaDe("/armar")).toBe(temaDe("/sala"));
    expect(temaDe("/seguridad")).toBe(TEMA_BASE);
  });

  it("todos son colores hex oscuros (la barra de estado lleva texto claro)", () => {
    for (const r of ["/", "/bar", "/casino", "/sala", "/musica", "/juegos"]) {
      const hex = temaDe(r);
      expect(hex).toMatch(/^#[0-9a-f]{6}$/i);
      const [r8, g8, b8] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
      expect(0.2126 * r8 + 0.7152 * g8 + 0.0722 * b8).toBeLessThan(40);
    }
  });
});
