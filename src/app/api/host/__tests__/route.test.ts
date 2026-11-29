// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// El SDK simulado: transmite los trozos que diga `guion` y termina con el stop_reason indicado
const guion = { trozos: ["Hola, ", "¿un agua?"], stop: "end_turn" as string, llamadas: [] as unknown[] };
vi.mock("@anthropic-ai/sdk", () => {
  class APIError extends Error {
    status = 500;
  }
  class Anthropic {
    static APIError = APIError;
    messages = {
      stream: (params: unknown) => {
        guion.llamadas.push(params);
        const eventos = guion.trozos.map((text) => ({ type: "content_block_delta", delta: { type: "text_delta", text } }));
        return {
          async *[Symbol.asyncIterator]() {
            for (const e of eventos) yield e;
          },
          finalMessage: async () => ({ stop_reason: guion.stop }),
          abort: () => undefined,
        };
      },
    };
  }
  return { default: Anthropic };
});

const pedido = (texto = "¿Qué preparo con pisco y limón?", extra: Record<string, unknown> = {}) =>
  new Request("http://localhost/api/host", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": `200.1.1.${Math.floor(Math.random() * 250)}` },
    body: JSON.stringify({ mensajes: [{ rol: "user", texto }], contexto: { maneja: true, hora: "01:30", lugar: "bar" }, ...extra }),
  });

describe("POST /api/host", () => {
  beforeEach(() => {
    vi.resetModules();
    guion.trozos = ["Hola, ", "¿un agua?"];
    guion.stop = "end_turn";
    guion.llamadas = [];
  });
  afterEach(() => {
    delete process.env.ANTHROPIC_API_KEY;
  });

  it("sin clave en el servidor, el host responde con su frase de siempre (sin llamar al modelo)", async () => {
    const { POST } = await import("../route");
    const res = await POST(pedido());
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ respaldo: true });
    expect(guion.llamadas).toHaveLength(0);
  });

  it("con clave, transmite la respuesta del modelo y le pasa el contexto y las reglas", async () => {
    process.env.ANTHROPIC_API_KEY = "prueba";
    const { POST } = await import("../route");
    const res = await POST(pedido());
    expect(await res.text()).toBe("Hola, ¿un agua?");
    const p = guion.llamadas[0] as { model: string; messages: { content: string }[]; system: { text: string; cache_control: unknown }[] };
    expect(p.model).toBe("claude-haiku-5-5");
    expect(p.messages[0].content).toMatch(/^\[Contexto: maneja=sí · hora=01:30 · lugar=bar\]/);
    expect(p.system[0].text).toContain("maneja=sí");
    expect(p.system[0].cache_control).toEqual({ type: "ephemeral" });
  });

  it("si el modelo declina, el host agrega su frase de siempre", async () => {
    process.env.ANTHROPIC_API_KEY = "prueba";
    guion.trozos = [];
    guion.stop = "refusal";
    const { POST } = await import("../route");
    expect(await (await POST(pedido())).text()).toContain("¿un agua mientras tanto?");
  });

  it("un pedido inválido es 400 y no llama al modelo", async () => {
    process.env.ANTHROPIC_API_KEY = "prueba";
    const { POST } = await import("../route");
    const res = await POST(pedido("x".repeat(600)));
    expect(res.status).toBe(400);
    expect(guion.llamadas).toHaveLength(0);
  });

  it("pasado el límite de la IP, responde 429 con la frase de siempre", async () => {
    process.env.ANTHROPIC_API_KEY = "prueba";
    const { POST } = await import("../route");
    const mk = () =>
      new Request("http://localhost/api/host", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "200.9.9.9" },
        body: JSON.stringify({ mensajes: [{ rol: "user", texto: "hola" }], contexto: { maneja: false, hora: "22:00", lugar: "inicio" } }),
      });
    let ultimo = 0;
    for (let i = 0; i < 21; i++) ultimo = (await POST(mk())).status;
    expect(ultimo).toBe(429);
  });

  // Revisión de seguridad: que otro sitio no gaste la cuota y que el cuerpo no se lea entero antes de medirlo
  it("sin content-type JSON (un pedido «simple» desde otro sitio) es 415 y no llama al modelo", async () => {
    process.env.ANTHROPIC_API_KEY = "prueba";
    const { POST } = await import("../route");
    const res = await POST(
      new Request("http://localhost/api/host", {
        method: "POST",
        headers: { "content-type": "text/plain", "x-forwarded-for": "200.2.2.2" },
        body: JSON.stringify({ mensajes: [{ rol: "user", texto: "hola" }], contexto: { maneja: false, hora: "22:00", lugar: "inicio" } }),
      }),
    );
    expect(res.status).toBe(415);
    expect(guion.llamadas).toHaveLength(0);
  });

  it("un Origin de otro sitio es 403", async () => {
    process.env.ANTHROPIC_API_KEY = "prueba";
    const { POST } = await import("../route");
    const req = pedido();
    const res = await POST(new Request(req, { headers: { ...Object.fromEntries(req.headers), origin: "https://otro.example", host: "localhost" } }));
    expect(res.status).toBe(403);
    expect(guion.llamadas).toHaveLength(0);
  });

  it("un Content-Length enorme es 413 sin leer el cuerpo", async () => {
    const { POST } = await import("../route");
    const req = pedido();
    const res = await POST(new Request(req, { headers: { ...Object.fromEntries(req.headers), "content-length": "999999" } }));
    expect(res.status).toBe(413);
  });

  it("sin IP identificable (todos en un balde), el límite compartido es más holgado", async () => {
    process.env.ANTHROPIC_API_KEY = "prueba";
    const { POST } = await import("../route");
    const mk = () =>
      new Request("http://localhost/api/host", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mensajes: [{ rol: "user", texto: "hola" }], contexto: { maneja: false, hora: "22:00", lugar: "inicio" } }),
      });
    const estados: number[] = [];
    for (let i = 0; i < 40; i++) estados.push((await POST(mk())).status);
    expect(estados.every((s) => s === 200)).toBe(true);
  });
});
