"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Send, Volume2, VolumeX, X } from "lucide-react";
import Modal from "@/components/ui/Modal";
import HostNeonSvg from "@/components/gateway/club3d/HostNeonSvg";
import { audioEffects } from "@/lib/audioEffects";
import { FRASE_RESPALDO, historiaParaEnviar, lugarDe, MAX_MENSAJE, type MensajeHost } from "@/lib/host/reglas";
import { esHoraDeVolver } from "@/lib/volverSeguro";

/*
 * Conversar con el host (V15, fases 5 y 6). La persona le escribe y el host contesta corto, en vivo (la respuesta
 * llega por partes desde /api/host). Cada mensaje lleva solo el contexto que el host necesita para cuidarla: si
 * maneja, la hora y dónde está en la app; nada más sale del teléfono y nada se guarda en el servidor. La voz es
 * opcional (apagada por defecto, la del navegador en español) y el texto queda siempre a la vista como subtítulo.
 */

const VOZ_KEY = "tonight_host_voz";

const horaLocal = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

function hablar(texto: string) {
  try {
    if (audioEffects.isMuted() || !("speechSynthesis" in window)) return;
    const u = new SpeechSynthesisUtterance(texto);
    const voces = window.speechSynthesis.getVoices();
    u.voice = voces.find((v) => v.lang === "es-CL") ?? voces.find((v) => v.lang.startsWith("es")) ?? null;
    u.lang = u.voice?.lang ?? "es-CL";
    u.rate = 1.02;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch {
    /* sin voz: el texto ya está a la vista */
  }
}

export default function HostChat({ onClose, pathname, maneja }: { onClose: () => void; pathname: string; maneja: boolean }) {
  const [mensajes, setMensajes] = useState<MensajeHost[]>([]);
  const [borrador, setBorrador] = useState("");
  const [enCurso, setEnCurso] = useState(false);
  const [voz, setVoz] = useState(false);
  // Tarde en la noche, el host ofrece la vuelta a casa sin que se la pidan
  const [tarde] = useState(() => esHoraDeVolver(horaLocal()));
  const lista = useRef<HTMLOListElement>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    try {
      setVoz(localStorage.getItem(VOZ_KEY) === "1");
    } catch {
      /* sin almacenamiento */
    }
    return () => {
      abort.current?.abort();
      try {
        window.speechSynthesis?.cancel();
      } catch {
        /* nada */
      }
    };
  }, []);
  useEffect(() => {
    lista.current?.lastElementChild?.scrollIntoView({ block: "end" });
  }, [mensajes]);

  const toggleVoz = () => {
    const v = !voz;
    setVoz(v);
    try {
      localStorage.setItem(VOZ_KEY, v ? "1" : "0");
    } catch {
      /* solo por esta visita */
    }
    if (!v) window.speechSynthesis?.cancel();
  };

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    const texto = borrador.trim().slice(0, MAX_MENSAJE);
    if (!texto || enCurso) return;
    const historia = historiaParaEnviar(mensajes, texto);
    setMensajes([...mensajes, { rol: "user", texto }, { rol: "assistant", texto: "" }]);
    setBorrador("");
    setEnCurso(true);
    abort.current = new AbortController();
    let respuesta = "";
    const poner = (t: string) => setMensajes((ms) => [...ms.slice(0, -1), { rol: "assistant", texto: t }]);
    try {
      const res = await fetch("/api/host", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mensajes: historia, contexto: { maneja, hora: horaLocal(), lugar: lugarDe(pathname) } }),
        signal: abort.current.signal,
      });
      if ((res.headers.get("content-type") ?? "").includes("application/json")) {
        const j = (await res.json().catch(() => ({}))) as { texto?: string };
        respuesta = j.texto ?? FRASE_RESPALDO;
        poner(respuesta);
      } else if (res.body) {
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          respuesta += dec.decode(value, { stream: true });
          poner(respuesta);
        }
      }
    } catch {
      if (!respuesta) {
        respuesta = FRASE_RESPALDO;
        poner(respuesta);
      }
    }
    setEnCurso(false);
    if (voz && respuesta) hablar(respuesta);
  };

  return (
    <Modal label="Conversar con el host" onClose={onClose} className="flex items-end justify-center bg-night-950/70 backdrop-blur-sm lg:items-stretch lg:justify-end">
      <div className="relative flex max-h-[86dvh] w-full max-w-lg flex-col rounded-t-[20px] border border-white/10 bg-night-900 pb-[env(safe-area-inset-bottom,12px)] lg:h-[100dvh] lg:max-h-none lg:max-w-[420px] lg:rounded-none lg:rounded-l-[24px]">
        <header className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
          <HostNeonSvg className="h-12 w-auto shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-lg font-extrabold text-white">El host</h2>
            <p className="text-xs text-slate-400">Asistente con IA · no guarda la conversación</p>
          </div>
          <button type="button" onClick={toggleVoz} aria-pressed={voz} aria-label="Voz del host" className="flex h-11 w-11 items-center justify-center rounded-full bg-white/[0.06] text-slate-200">
            {voz ? <Volume2 className="h-5 w-5" aria-hidden /> : <VolumeX className="h-5 w-5" aria-hidden />}
          </button>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="flex h-11 w-11 items-center justify-center rounded-full bg-white/[0.06] text-slate-300">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </header>

        <ol ref={lista} aria-live="polite" aria-busy={enCurso} aria-label="La conversación" className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4">
          {mensajes.length === 0 && (
            <li className="rounded-2xl bg-white/[0.05] px-4 py-3 text-sm text-slate-200">
              Bienvenido. Pregúntame qué preparar, cómo armar la compra o cómo volver tranquilo. {maneja ? "Como manejas, te tengo lo mejor sin alcohol." : "Siempre hay algo sin alcohol."}
            </li>
          )}
          {tarde && (
            <li className="rounded-2xl border border-emerald-400/30 bg-emerald-400/[0.07] px-4 py-3 text-sm text-emerald-50">
              Ya es tarde. ¿Te ayudo a volver?{" "}
              <Link href="/seguridad" onClick={onClose} className="font-bold text-emerald-300 underline">
                Volver seguro
              </Link>
            </li>
          )}
          {mensajes.map((m, i) => (
            <li key={i} className={m.rol === "user" ? "ml-10 rounded-2xl bg-indigo-500/20 px-4 py-2.5 text-sm text-white" : "mr-6 rounded-2xl bg-white/[0.06] px-4 py-2.5 text-sm text-slate-100"}>
              <span className="sr-only">{m.rol === "user" ? "Tú: " : "El host: "}</span>
              {m.texto || (enCurso && i === mensajes.length - 1 ? "…" : "")}
            </li>
          ))}
        </ol>

        <form onSubmit={enviar} className="flex items-end gap-2 border-t border-white/10 px-3 py-3">
          <label className="flex-1">
            <input
              value={borrador}
              onChange={(e) => setBorrador(e.target.value)}
              aria-label="Tu mensaje para el host"
              maxLength={MAX_MENSAJE}
              enterKeyHint="send"
              autoComplete="off"
              placeholder="Escríbele al host…"
              className="min-h-[48px] w-full rounded-2xl border border-white/10 bg-night-950 px-4 text-base text-white placeholder:text-slate-500 outline-none focus:border-indigo-400"
            />
          </label>
          <button type="submit" disabled={enCurso || !borrador.trim()} aria-label="Enviar" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-500 text-night-950 disabled:opacity-40">
            <Send className="h-5 w-5" aria-hidden />
          </button>
        </form>
        <p className="px-4 pb-2 text-center text-[0.7rem] text-slate-500">
          <Link href="/" onClick={onClose} className="underline decoration-dotted">Volver a la entrada del club</Link>
        </p>
      </div>
    </Modal>
  );
}
