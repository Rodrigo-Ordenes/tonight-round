import { MAPAS } from "../apartados";
import type { WorldMap } from "../types";
import { type FotoEscena, fotoRoom } from "./fotoRoom";

/*
 * Los apartados fotográficos: cada estación sobre un objeto real de su foto. Las profundidades (`d`) se leyeron del mapa
 * de cada foto (public/fotos/ambiente/<foto>-depth.webp) en el mismo punto.
 */

/** El bar: el mesón con la contrabarra iluminada (cuadro del original 4K del video del bar, Pexels 5498710) */
export const ESCENA_BAR: FotoEscena = {
  foto: "barra",
  vida: "brillo",
  spots: [
    { id: "preparar", u: 0.5, v: 0.62, d: 0.478, cerca: "barra-bandeja" }, // la bandeja con botellas y frascos
    { id: "recetario", u: 0.8, v: 0.36, d: 0.192, cerca: "barra-contra" }, // la contrabarra
    { id: "piscolometro", u: 0.31, v: 0.47, d: 0.31, cerca: "barra-copa" }, // la copa servida
    { id: "tiempo", u: 0.21, v: 0.37, d: 0.0 }, // el fondo del mesón, bajo las lámparas
    { id: "mitos", u: 0.38, v: 0.63, d: 0.4, cerca: "barra-copa" }, // los posavasos, junto a la copa
  ],
  alias: { sinalcohol: "recetario", diccionario: "recetario" },
};

/** El casino: la fila de máquinas y el piso (foto de ambiente del casino) */
export const ESCENA_CASINO: FotoEscena = {
  foto: "casino",
  vida: "luces",
  tempo: "casino",
  spots: [
    { id: "frutillita", u: 0.34, v: 0.55, d: 0.659 },
    { id: "tragamonedas", u: 0.51, v: 0.62, d: 0.467 },
    { id: "tragabar", u: 0.73, v: 0.74, d: 0.192 },
    { id: "jackpot", u: 0.83, v: 0.68, d: 0.012 },
    { id: "blackjack", u: 0.66, v: 0.47, d: 0.02, cerca: "casino-blackjack" }, // al acercarse, su mesa (Pexels 6664144)
    { id: "ruleta", u: 0.8, v: 0.5, d: 0.012, cerca: "casino-ruleta" },
    { id: "flipper", u: 0.72, v: 0.3, d: 0.094 }, // al fondo, bajo las luces del techo
    { id: "luces", u: 0.6, v: 0.36, d: 0.075 }, // al fondo, la maquinita de luces // al acercarse, la rueda (Pexels 7594187)
  ],
};

/** La sala: el lounge VIP (cuadro del video de la sala, Pexels 31631562) */
export const ESCENA_SALA: FotoEscena = {
  foto: "lounge",
  vida: "respira",
  spots: [
    { id: "crear", u: 0.52, v: 0.62, d: 0.4 }, // la mesa con su lámpara
    { id: "entrar", u: 0.52, v: 0.62, d: 0.4 },
    { id: "compra", u: 0.72, v: 0.17, d: 0.075 }, // la contrabarra del fondo
    { id: "codigo", u: 0.2, v: 0.33, d: 0.122 }, // la entrada, tras el vidrio
    { id: "juegos", u: 0.3, v: 0.7, d: 0.51 },
    { id: "volver", u: 0.82, v: 0.47, d: 0.075 }, // el pasillo de salida
    { id: "cuenta", u: 0.66, v: 0.7, d: 0.45 }, // el plato: la cuenta de la mesa
  ],
};

/** La pista: la cabina del DJ (foto de ambiente de la música) */
export const ESCENA_MUSICA: FotoEscena = {
  foto: "musica",
  vida: "pulso",
  spots: [
    { id: "sonar", u: 0.65, v: 0.56, d: 0.137 },
    { id: "pausa", u: 0.65, v: 0.56, d: 0.137 },
    { id: "fila", u: 0.46, v: 0.47, d: 0.047 },
    { id: "tu", u: 0.28, v: 0.42, d: 0.094 },
    { id: "dj", u: 0.78, v: 0.3, d: 0.251 },
  ],
};

/** Juegos de la sala: el mismo lounge, sin vistas propias (sus opciones llevan a otras páginas) */
const JUEGOS: WorldMap = { id: "juegos", home: "inicio", routes: [{ path: "/juegos", view: "inicio" }], parents: {} };
export const ESCENA_JUEGOS: FotoEscena = {
  foto: "lounge",
  vida: "respira",
  spots: [
    { id: "crear", u: 0.52, v: 0.62, d: 0.4 },
    { id: "codigo", u: 0.2, v: 0.33, d: 0.122 },
    { id: "casino", u: 0.72, v: 0.17, d: 0.075 },
  ],
};

export const BAR_FOTO = fotoRoom(MAPAS.bar, ESCENA_BAR);
export const CASINO_FOTO = fotoRoom(MAPAS.casino, ESCENA_CASINO);
export const SALA_FOTO = fotoRoom(MAPAS.sala, ESCENA_SALA);
export const MUSICA_FOTO = fotoRoom(MAPAS.musica, ESCENA_MUSICA);
export const JUEGOS_FOTO = fotoRoom(JUEGOS, ESCENA_JUEGOS);
