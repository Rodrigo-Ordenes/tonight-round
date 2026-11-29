import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/gateway/club3d/clubAudio", () => ({ clubAudio: {} }));
vi.mock("@/lib/audioEffects", () => ({ audioEffects: { isMuted: () => false } }));
import { placeFor } from "../SoundScape";
import { ZONAS_CLUB } from "@/components/gateway/club3d/zonas";

// Qué suena en cada apartado: el casino tiene su lounge; la pista, el club abierto; lo demás, el club de fondo
describe("el sonido por apartado", () => {
  it("el casino y sus mesas suenan a casino", () => {
    for (const p of ["/casino", "/casino/blackjack", "/casino/frutillita"]) expect(placeFor(p).style).toBe("casino");
  });
  it("en la pista suena el club abierto, frente a la cabina", () => {
    const p = placeFor("/musica");
    expect(p).toMatchObject({ style: "club", depth: 2 });
    expect(ZONAS_CLUB[p.zone].id).toBe("musica");
  });
  it("en el bar, la sala y lo demás, el club de fondo", () => {
    for (const r of ["/bar", "/sala", "/armar", "/juegos", "/tiempo"]) expect(placeFor(r)).toMatchObject({ style: "club", depth: 1 });
  });
});
