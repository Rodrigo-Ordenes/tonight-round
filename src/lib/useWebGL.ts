"use client";

import { useEffect, useState } from "react";

let cache: boolean | null = null;

/** ¿El equipo dibuja WebGL? Se pregunta una vez por visita (y se suelta el contexto de prueba) */
export function tieneWebGL(): boolean {
  if (cache !== null) return cache;
  try {
    const c = document.createElement("canvas");
    const gl = (c.getContext("webgl2") || c.getContext("webgl")) as WebGLRenderingContext | null;
    cache = !!gl;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    cache = false;
  }
  return cache;
}

/** false en el servidor y en el primer render; después, si hay WebGL */
export function useWebGL() {
  const [ok, setOk] = useState(false);
  useEffect(() => setOk(tieneWebGL()), []);
  return ok;
}
