import { describe, expect, it } from "vitest";
import { ANILLO_LUZ, apostar, APUESTA_MAX, girarLuces, pagoLuces, retornoDe, ritmoLuz, SIMBOLOS_LUZ, totalApostado } from "../luces";

describe("la de luces", () => {
  it("el anillo tiene 24 lámparas y todos los símbolos, con menos lámparas los que pagan más", () => {
    expect(ANILLO_LUZ).toHaveLength(24);
    const cuenta = (id: string) => ANILLO_LUZ.filter((x) => x === id).length;
    for (const s of SIMBOLOS_LUZ) expect(cuenta(s.id)).toBeGreaterThan(0);
    expect(cuenta("cereza")).toBeGreaterThan(cuenta("logo"));
  });
  it("ningún símbolo devuelve más de lo apostado en promedio (la casa gana un poco)", () => {
    for (const s of SIMBOLOS_LUZ) {
      expect(retornoDe(s.id)).toBeLessThan(1);
      expect(retornoDe(s.id)).toBeGreaterThan(0.7);
    }
  });
  it("cada botón sube la apuesta de su símbolo hasta 9", () => {
    let a = {};
    for (let i = 0; i < 12; i++) a = apostar(a, "campana");
    expect(a).toEqual({ campana: APUESTA_MAX });
    expect(totalApostado(apostar(a, "cereza"))).toBe(10);
  });
  it("paga la apuesta del símbolo donde se detuvo la luz, por su valor", () => {
    const i = ANILLO_LUZ.indexOf("disco");
    expect(pagoLuces({ disco: 2, cereza: 5 }, i)).toBe(40);
    expect(pagoLuces({ cereza: 5 }, i)).toBe(0);
  });
  it("la luz da tres vueltas y termina en la lámpara elegida", () => {
    const { lampara, pasos } = girarLuces(() => 0.5, 7);
    expect(lampara).toBe(12);
    expect((7 + pasos) % 24).toBe(12);
    expect(pasos).toBeGreaterThanOrEqual(72);
  });
  it("la luz arranca rápida y frena al final", () => {
    expect(ritmoLuz(0, 80)).toBeLessThan(ritmoLuz(79, 80));
    expect(ritmoLuz(79, 80)).toBeGreaterThan(300);
  });
});
