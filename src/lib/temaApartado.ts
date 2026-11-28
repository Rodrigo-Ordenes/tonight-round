/*
 * El color de la barra de estado por apartado (V15, fase 8): en la PWA instalada y en el navegador del teléfono, la
 * franja de arriba toma el tono oscuro del lugar donde estás. Siempre oscuro: el texto del sistema va en claro.
 */

export const TEMA_BASE = "#090a0d";

const TEMAS: Record<string, string> = {
  bar: "#0e0b14",
  casino: "#160709",
  sala: "#0b0a16",
  armar: "#0b0a16",
  dividir: "#0b0a16",
  juegos: "#0b0a16",
  carrete: "#0b0a16",
  musica: "#060f1a",
};

export function temaDe(pathname: string): string {
  return TEMAS[pathname.split("/")[1] ?? ""] ?? TEMA_BASE;
}
