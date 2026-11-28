/*
 * Volver seguro conectado (V15, fase 7): los enlaces para pedir el viaje y el destino guardado en el teléfono.
 * Uber documenta un enlace universal que abre la app con el destino puesto; Cabify y DiDi no publican uno con destino,
 * así que se abre su sitio oficial (que lleva a la app) y la app copia el destino para pegarlo. El destino vive solo
 * en este teléfono (localStorage): nunca viaja al servidor.
 */

export const DESTINO_KEY = "tonight_mi_destino";
export const DESTINO_MAX = 120;

export interface EnlaceViaje {
  app: "Uber" | "Cabify" | "DiDi";
  href: string;
  /** La app no recibe el destino por el enlace: se copia para pegarlo */
  copiaDestino: boolean;
}

export function limpiarDestino(texto: string): string {
  return texto.replace(/\s+/g, " ").trim().slice(0, DESTINO_MAX);
}

export function enlacesViaje(destino: string, pais: string): EnlaceViaje[] {
  const d = limpiarDestino(destino);
  const uber = `https://m.uber.com/ul/?action=setPickup&pickup=my_location${d ? `&dropoff%5Bformatted_address%5D=${encodeURIComponent(d)}` : ""}`;
  const enlaces: EnlaceViaje[] = [{ app: "Uber", href: uber, copiaDestino: false }];
  if (pais === "CL") {
    enlaces.push({ app: "Cabify", href: "https://cabify.com/cl", copiaDestino: true });
    enlaces.push({ app: "DiDi", href: "https://web.didiglobal.com/cl/", copiaDestino: true });
  } else if (pais === "MX") {
    enlaces.push({ app: "DiDi", href: "https://web.didiglobal.com/mx/", copiaDestino: true });
  }
  return enlaces;
}

/** De 01:00 a 06:59 el host ofrece la vuelta a casa sin que se la pidan */
export function esHoraDeVolver(hora: string): boolean {
  const h = Number(hora.slice(0, 2));
  return h >= 1 && h < 7;
}
