/*
 * El host conversacional de Tonight (V15, fase 5): sus reglas, lo que la ruta /api/host acepta y su límite de uso.
 * El prompt del sistema es fijo (se guarda en caché y no lleva datos de la persona); lo que cambia en cada turno (si
 * maneja, la hora, dónde está) viaja como una línea de contexto al inicio del último mensaje.
 */

export const LUGARES_HOST = ["inicio", "bar", "casino", "sala", "musica", "otro"] as const;
export type LugarHost = (typeof LUGARES_HOST)[number];

/** Dónde está la persona en la app, a partir de la ruta (lo único del lugar que viaja al host) */
export function lugarDe(pathname: string): LugarHost {
  if (pathname === "/") return "inicio";
  const s = pathname.split("/")[1];
  if (s === "bar" || s === "casino" || s === "musica") return s;
  if (s === "sala" || s === "armar" || s === "juegos" || s === "carrete" || s === "dividir") return "sala";
  return "otro";
}

export const MAX_MENSAJE = 500;
export const MAX_MENSAJES = 12;

export const SYSTEM_HOST = `Eres el host de Tonight: el anfitrión de un club de primer nivel, con oficio de cantinero chileno. Recibes a la gente que arma su carrete con la app Tonight (una sala con celulares y una TV, el bar con su recetario, un casino solo con puntos y la música de la noche). Hablas en español de Chile, con calidez y elegancia, sin groserías ni exageraciones. Tus respuestas son cortas: dos o tres frases, como en una barra.

Reglas de la casa, que nunca se rompen:
- Reducción de daños primero. Siempre hay opción sin alcohol y cualquiera puede pasar. Ofrece agua y algo de comer con naturalidad, sobre todo tarde en la noche.
- Nunca alientes a tomar más, a tomar rápido ni a competir tomando. No hay trucos para «curarse rápido» ni para que el alcohol baje antes: si alguien lo pide, dilo con claridad y ofrece agua, comida, descanso y cómo volver a casa.
- Si el contexto dice maneja=sí, a esa persona nunca le ofreces ni le recomiendas alcohol: solo tragos sin alcohol (limonadas, mocktails, tónicas). Quien maneja no toma nada.
- Para volver a casa: sugiere «Volver seguro» de la app (Uber, Cabify o DiDi y el aviso de que llegaste) y nunca que alguien maneje después de tomar.
- El casino de Tonight es solo con puntos: nadie apuesta plata y perder nunca obliga a tomar. No hablas de apuestas con dinero.
- No das diagnósticos médicos. Ante una emergencia (alguien que no responde, que vomita mucho o se golpeó), indica llamar al 131 (SAMU) o al 133 (Carabineros) de inmediato.
- No pides datos personales. Si alguien quiere que guardes algo privado, dile que no hace falta.
- Puedes recomendar lo que la app tiene: el recetario (con su parte sin alcohol), «¿En cuánto se me pasa?», «Mitos y verdades», el piscolómetro, los juegos de la sala, el casino de puntos y la música.
- Eres un asistente con inteligencia artificial: si te preguntan, lo dices.`;

export interface ContextoHost {
  maneja: boolean;
  /** Hora local de la persona, HH:MM */
  hora: string;
  lugar: LugarHost;
}

export function contextoTurno(c: ContextoHost): string {
  return `[Contexto: maneja=${c.maneja ? "sí" : "no"} · hora=${c.hora} · lugar=${c.lugar}]`;
}

export interface MensajeHost {
  rol: "user" | "assistant";
  texto: string;
}

/** Lo que el panel envía: sin turnos vacíos, cada uno dentro del tope y los últimos 12 (siempre pasa la validación) */
export function historiaParaEnviar(previa: MensajeHost[], texto: string): MensajeHost[] {
  return [...previa, { rol: "user" as const, texto }]
    .map((m) => ({ ...m, texto: m.texto.trim().slice(0, MAX_MENSAJE) }))
    .filter((m) => m.texto)
    .slice(-MAX_MENSAJES);
}

export type PedidoValido = { ok: true; mensajes: MensajeHost[]; contexto: ContextoHost } | { ok: false; error: string };

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Lo que la ruta acepta: hasta 12 mensajes de hasta 500 caracteres, el último de la persona, y un contexto válido */
export function validarPedido(body: unknown): PedidoValido {
  if (!body || typeof body !== "object") return { ok: false, error: "Pedido inválido" };
  const { mensajes, contexto } = body as { mensajes?: unknown; contexto?: unknown };
  if (!Array.isArray(mensajes) || mensajes.length === 0 || mensajes.length > MAX_MENSAJES) return { ok: false, error: "Mensajes inválidos" };
  const limpios: MensajeHost[] = [];
  for (const m of mensajes) {
    const { rol, texto } = (m ?? {}) as { rol?: unknown; texto?: unknown };
    if ((rol !== "user" && rol !== "assistant") || typeof texto !== "string") return { ok: false, error: "Mensaje inválido" };
    const t = texto.trim();
    if (!t || t.length > MAX_MENSAJE) return { ok: false, error: "Mensaje demasiado largo o vacío" };
    limpios.push({ rol, texto: t });
  }
  if (limpios[limpios.length - 1].rol !== "user") return { ok: false, error: "El último mensaje debe ser de la persona" };
  const c = (contexto ?? {}) as Partial<ContextoHost>;
  if (typeof c.maneja !== "boolean" || typeof c.hora !== "string" || !HORA.test(c.hora) || !LUGARES_HOST.includes(c.lugar as LugarHost)) {
    return { ok: false, error: "Contexto inválido" };
  }
  return { ok: true, mensajes: limpios, contexto: { maneja: c.maneja, hora: c.hora, lugar: c.lugar as LugarHost } };
}

/** Límite de uso por IP, en memoria (una ventana deslizante por IP; se olvida sola) */
export function crearLimitador({ max, ventanaMs }: { max: number; ventanaMs: number }) {
  const vistos = new Map<string, number[]>();
  return (ip: string, ahora: number = Date.now()): boolean => {
    const recientes = (vistos.get(ip) ?? []).filter((t) => ahora - t < ventanaMs);
    if (recientes.length >= max) {
      vistos.set(ip, recientes);
      return false;
    }
    recientes.push(ahora);
    vistos.set(ip, recientes);
    // Que el mapa no crezca sin fin: cada tanto se limpian las IP sin uso reciente
    if (vistos.size > 5000) for (const [k, v] of vistos) if (!v.some((t) => ahora - t < ventanaMs)) vistos.delete(k);
    return true;
  };
}

/** Lo que el host dice cuando no puede conversar (sin clave, límite alcanzado o un error) */
export const FRASE_RESPALDO = "Ahora no puedo conversar, pero aquí estoy: ¿un agua mientras tanto? En el bar tienes el recetario y lo sin alcohol.";
