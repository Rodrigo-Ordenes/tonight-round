import { describe, expect, it } from "vitest";
import { DESTINO_MAX, enlacesViaje, esHoraDeVolver, limpiarDestino } from "../volverSeguro";

// V15, fase 7: Volver seguro conectado
describe("Volver seguro", () => {
  it("Uber abre con el destino ya puesto (enlace universal documentado)", () => {
    const [uber] = enlacesViaje("Av. Providencia 1234, Santiago", "CL");
    expect(uber.app).toBe("Uber");
    expect(uber.href).toBe(
      "https://m.uber.com/ul/?action=setPickup&pickup=my_location&dropoff%5Bformatted_address%5D=Av.%20Providencia%201234%2C%20Santiago",
    );
    expect(uber.copiaDestino).toBe(false);
  });

  it("sin destino, Uber abre igual (solo con el punto de partida)", () => {
    expect(enlacesViaje("", "CL")[0].href).toBe("https://m.uber.com/ul/?action=setPickup&pickup=my_location");
  });

  it("en Chile están Uber, Cabify y DiDi; Cabify y DiDi abren su sitio oficial y copian el destino", () => {
    const e = enlacesViaje("Casa", "CL");
    expect(e.map((x) => x.app)).toEqual(["Uber", "Cabify", "DiDi"]);
    expect(e[1]).toMatchObject({ href: "https://cabify.com/cl", copiaDestino: true });
    expect(e[2]).toMatchObject({ href: "https://web.didiglobal.com/cl/", copiaDestino: true });
  });

  it("en México, Uber y DiDi; en otros países, Uber", () => {
    expect(enlacesViaje("x", "MX").map((x) => x.app)).toEqual(["Uber", "DiDi"]);
    expect(enlacesViaje("x", "US").map((x) => x.app)).toEqual(["Uber"]);
  });

  it("el destino se limpia: sin espacios de más, sin saltos de línea y con tope", () => {
    expect(limpiarDestino("  Casa \n de  mamá ")).toBe("Casa de mamá");
    expect(limpiarDestino("x".repeat(500))).toHaveLength(DESTINO_MAX);
  });

  it("es hora de volver de 01:00 a 06:59", () => {
    expect(esHoraDeVolver("00:59")).toBe(false);
    expect(esHoraDeVolver("01:00")).toBe(true);
    expect(esHoraDeVolver("04:30")).toBe(true);
    expect(esHoraDeVolver("06:59")).toBe(true);
    expect(esHoraDeVolver("07:00")).toBe(false);
    expect(esHoraDeVolver("22:15")).toBe(false);
  });
});
