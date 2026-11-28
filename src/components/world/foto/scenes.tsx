"use client";

import { makeFotoScene } from "./FotoScene";
import { ESCENA_BAR, ESCENA_CASINO, ESCENA_JUEGOS, ESCENA_MUSICA, ESCENA_SALA } from "./escenas";

// Las escenas se cargan aparte (con three.js) solo si el equipo da para el 3D; cada una con el tono de su lugar
export const BarFotoScene = makeFotoScene(ESCENA_BAR, "#d9a2ff");
export const CasinoFotoScene = makeFotoScene(ESCENA_CASINO, "#F2C230");
export const SalaFotoScene = makeFotoScene(ESCENA_SALA, "#ffd59a");
export const MusicaFotoScene = makeFotoScene(ESCENA_MUSICA, "#8fb8ff");
export const JuegosFotoScene = makeFotoScene(ESCENA_JUEGOS, "#ffd59a");
