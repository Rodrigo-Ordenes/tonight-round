import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { clientKey } from "@/lib/rateLimit";
import { contextoTurno, crearLimitador, FRASE_RESPALDO, SYSTEM_HOST, validarPedido } from "@/lib/host/reglas";

/*
 * El host conversacional (V15, fase 5). El navegador solo habla con esta ruta (la CSP no cambia); la ruta habla con
 * Claude Haiku 5.5 con la clave del servidor (ANTHROPIC_API_KEY, que configura quien despliega). Respuestas cortas
 * en streaming. Sin clave, con el límite alcanzado, con un error o si el modelo declina, el host vuelve a sus frases
 * de siempre: la app nunca depende de esto. No se guarda ninguna conversación.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MODEL = "claude-haiku-5-5";
const MAX_BODY = 12_000;
// 20 mensajes cada 10 minutos por persona: una conversación de barra, no un chat infinito. Sin IP identificable
// (todos llegan por el mismo proxy) el balde común es más holgado, y un tope global por hora acota el gasto total.
const pasaPersona = crearLimitador({ max: 20, ventanaMs: 10 * 60_000 });
const pasaComun = crearLimitador({ max: 400, ventanaMs: 10 * 60_000 });
const pasaTotal = crearLimitador({ max: 1500, ventanaMs: 60 * 60_000 });
const pasa = (key: string) => (key === "shared" ? pasaComun(key) : pasaPersona(key)) && pasaTotal("todos");

/** El pedido viene de una página de este mismo sitio (sin Origin, que es un cliente fuera del navegador, se acepta: lo acota el límite) */
function mismoOrigen(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  let host: string;
  try {
    host = new URL(origin).host;
  } catch {
    return false;
  }
  const propios = [req.headers.get("x-forwarded-host"), req.headers.get("host"), new URL(req.url).host].filter(Boolean);
  return propios.includes(host);
}

const hayCredenciales = () => !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);

/** Lee el cuerpo hasta MAX_BODY bytes (aunque llegue sin Content-Length); más que eso, null */
async function leerAcotado(req: Request): Promise<string | null> {
  if (!req.body) return "";
  const reader = req.body.getReader();
  const partes: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { value, done } = await reader.read().catch(() => ({ value: undefined, done: true as const }));
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BODY) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    partes.push(value);
  }
  return Buffer.concat(partes).toString("utf8");
}

export async function POST(req: Request) {
  // Solo JSON (obliga al navegador a una verificación previa que otro sitio no pasa) y solo desde este sitio
  if (!(req.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) return NextResponse.json({ error: "unsupported" }, { status: 415 });
  if (!mismoOrigen(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return NextResponse.json({ error: "too_large" }, { status: 413 });
  const raw = await leerAcotado(req);
  if (raw === null) return NextResponse.json({ error: "too_large" }, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const pedido = validarPedido(body);
  if (!pedido.ok) return NextResponse.json({ error: pedido.error }, { status: 400 });
  if (!pasa(clientKey(req.headers))) return NextResponse.json({ respaldo: true, texto: FRASE_RESPALDO }, { status: 429 });
  if (!hayCredenciales()) return NextResponse.json({ respaldo: true, texto: FRASE_RESPALDO });

  const ultimo = pedido.mensajes.length - 1;
  const messages: Anthropic.MessageParam[] = pedido.mensajes.map((m, i) => ({
    role: m.rol,
    content: i === ultimo ? `${contextoTurno(pedido.contexto)}\n${m.texto}` : m.texto,
  }));

  const client = new Anthropic();
  const stream = client.messages.stream({
    model: MODEL,
    max_tokens: 400,
    // Respuestas de barra: rápidas y cortas (sin razonamiento extendido, esfuerzo bajo)
    thinking: { type: "disabled" },
    output_config: { effort: "low" },
    system: [{ type: "text", text: SYSTEM_HOST, cache_control: { type: "ephemeral" } }],
    messages,
  });

  const enc = new TextEncoder();
  const salida = new ReadableStream<Uint8Array>({
    async start(ctrl) {
      let escribio = false;
      try {
        for await (const ev of stream) {
          if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") {
            escribio = true;
            ctrl.enqueue(enc.encode(ev.delta.text));
          }
        }
        const final = await stream.finalMessage();
        // Si el modelo declina (o no dijo nada), el host vuelve a su frase de siempre
        if (final.stop_reason === "refusal" || !escribio) ctrl.enqueue(enc.encode(escribio ? `\n${FRASE_RESPALDO}` : FRASE_RESPALDO));
      } catch (err) {
        // Un error de la API (límite, caída, credencial) nunca rompe la conversación ni filtra detalles
        if (err instanceof Anthropic.APIError) console.warn(`host: error ${err.status} de la API`);
        else console.warn("host: error inesperado");
        ctrl.enqueue(enc.encode(escribio ? "" : FRASE_RESPALDO));
      }
      ctrl.close();
    },
    cancel() {
      stream.abort();
    },
  });
  return new Response(salida, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
}
