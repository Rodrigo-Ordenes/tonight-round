"use client";

import React from "react";
import { type StageOption } from "./SectionStage";
import WorldSectionStage from "@/components/world/WorldSectionStage";
import LiveGameHost from "@/components/live/LiveGameHost";
import { useActiveCode } from "@/lib/useActiveCode";
import { useCarreteStore } from "@/store/useCarreteStore";

/**
 * Apartado Casino: una sala de juego dentro del gran bar, con su propia luz. Paño rojo, oro, amarillo y negro (no el
 * neón de la casa; el rojo es de las mesas y las fichas, nunca de una pérdida), el host en oro de crupier, y el piso:
 * el blackjack y la ruleta al frente, la fila de máquinas al fondo. Con el 3D, elegir una mesa te sienta en ella;
 * abajo, todas las mesas (y, con sala, en la TV con los celulares).
 * Solo puntos: nadie apuesta plata.
 */
export default function CasinoSection() {
  const { code } = useActiveCode();
  const store = useCarreteStore(code);

  const options: StageOption[] = [
    { id: "blackjack", label: "Blackjack", hint: "Mano a mano contra el host", icon: "🂡", href: "/casino/blackjack" },
    { id: "ruleta", label: "La ruleta", hint: "Fichas en el paño y a girar", icon: "🎡", href: "/casino/ruleta" },
    { id: "frutillita", label: "La Frutillita", hint: "La máquina de la casa, con su vuelta", icon: "🍓", href: "/casino/frutillita" },
    { id: "tragamonedas", label: "Tragamonedas", hint: "Tres rodillos, la clásica", icon: "🎰", href: "/casino/tragamonedas" },
    { id: "tragabar", label: "Tragabar", hint: "La máquina con los tragos de la casa", icon: "🍹", href: "/casino/tragabar" },
    { id: "jackpot", label: "El jackpot", hint: "El pozo que crece con cada tirada", icon: "💰", href: "/casino/jackpot" },
    { id: "flipper", label: "El flipper", hint: "La noche: aletas, parachoques y la pista", icon: "🕹️", href: "/casino/flipper" },
    { id: "luces", label: "La de luces", hint: "La maquinita de feria: la luz corre y se detiene", icon: "💡", href: "/casino/luces" },
    { id: "mesas", label: "Todas las mesas", hint: "Aquí mismo o en la TV con los celulares de tu sala", icon: "📺", onSelect: () => document.getElementById("mesas")?.scrollIntoView({ behavior: "smooth", block: "start" }) },
  ];
  const lines = store.isSolo
    ? ["Pasa a la mesa: aquí se juega solo por puntos, nadie apuesta plata.", "Blackjack, ruleta o la Frutillita: tú eliges la mesa.", "Con sala, la TV es el paño y cada celular juega su mano."]
    : [`Sala ${code}: la TV es el paño y cada celular juega su mano.`, "Solo puntos: perder nunca obliga a tomar.", "Blackjack, ruleta o la Frutillita: tú eliges la mesa."];

  return (
    <WorldSectionStage id="casino" video="juegos" theme="casino" sound="chip" eyebrow="Casino Night · solo puntos" title="El casino" lines={lines} options={options}>
      <div id="mesas" className="casino-felt relative -mx-4 scroll-mt-20 rounded-t-[2rem] px-4 pb-14 pt-10 sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10">
        <LiveGameHost store={store} only="casino" />
      </div>
    </WorldSectionStage>
  );
}
