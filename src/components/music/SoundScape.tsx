"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { clubAudio } from "@/components/gateway/club3d/clubAudio";
import { ZONAS_CLUB } from "@/components/gateway/club3d/zonas";
import { MUTE_EVENT } from "@/components/ui/AudioEffects";
import { audioEffects } from "@/lib/audioEffects";
import { useMusicDeck } from "@/lib/musicDeck";

/*
 * El sonido de la noche, de un apartado a otro sin cortes. Si la persona encendió el sonido en la entrada, sigue
 * sonando al recorrer: en la pista, abierto como frente a la cabina del DJ; en el bar, la sala y lo demás, de fondo;
 * en el casino pasa (con un fundido) a un lounge de casino. Si pone su propia música, el club se calla y manda la
 * suya; si la apaga, el club vuelve. Respeta el silencio general de la app. La portada maneja su propio sonido (la
 * puerta que se abre al entrar), así que aquí no se toca.
 */

export const SOUND_KEY = "tonight_club_sound";
/** Aviso de que la persona encendió o apagó el sonido del club (lo emite la portada) */
export const SOUND_EVENT = "tonight-club-sound";

const DJ = ZONAS_CLUB.findIndex((z) => z.id === "musica");
const BAR = ZONAS_CLUB.findIndex((z) => z.id === "bar");

function soundOn(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) === "1";
  } catch {
    return false;
  }
}

/** Dónde suena y cómo, según la ruta */
export function placeFor(pathname: string): { style: "club" | "casino"; depth: number; zone: number } {
  if (pathname.startsWith("/casino")) return { style: "casino", depth: 1, zone: 0 };
  if (pathname.startsWith("/musica")) return { style: "club", depth: 2, zone: DJ };
  return { style: "club", depth: 1, zone: BAR };
}

export default function SoundScape() {
  const pathname = usePathname() ?? "/";
  const deck = useMusicDeck();

  useEffect(() => {
    if (pathname === "/") return; // la entrada lleva su propio sonido
    let alive = true;
    const sync = () => {
      if (!alive) return;
      // La música de la persona manda; el silencio general también
      if (!soundOn() || deck.on || audioEffects.isMuted()) {
        clubAudio.stop();
        return;
      }
      const p = placeFor(pathname);
      clubAudio.setStyle(p.style);
      clubAudio.setPlace(p.depth, p.zone, 0);
      // Sonar exige un toque previo: tras recorrer la app ya lo hubo; si no, arranca con el primero
      const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
      const go = () => void clubAudio.start().then(() => clubAudio.setPlace(p.depth, p.zone, 0)).catch(() => undefined);
      if (!ua || ua.hasBeenActive) go();
      else window.addEventListener("pointerdown", go, { once: true });
    };
    sync();
    window.addEventListener(MUTE_EVENT, sync);
    window.addEventListener(SOUND_EVENT, sync);
    return () => {
      alive = false;
      window.removeEventListener(MUTE_EVENT, sync);
      window.removeEventListener(SOUND_EVENT, sync);
    };
  }, [pathname, deck.on]);

  return null;
}
