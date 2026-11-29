# V15 · Fase 1: vida enmascarada en las fotos — plan de implementación

> **Para quien ejecute:** SUB-SKILL REQUERIDA: superpowers:executing-plans (nativo, en la sesión principal). Pasos con casillas (`- [ ]`).

**Objetivo:** que cada foto de ambiente se mueva solo donde la vida real se movería (el brillo de las botellas, las luces de las máquinas, la lámpara, la cabina), sin video ni geometría.

**Arquitectura:** un cinemagraph con video no se puede: nuestros videos son travellings y no calzan cuadro a cuadro con la foto. En su lugar, una máscara en escala de grises sacada de la misma foto (las zonas brillantes y saturadas) dice qué se mueve, y el shader de DepthBackdrop anima solo esa zona con un estilo por apartado. La elección de estilo e intensidades es lógica pura (probada); el shader solo la aplica.

**Tecnología:** PIL (script), three ShaderMaterial (GLSL), Vitest.

**Spec:** el prompt V15 (fase 1) y docs/prompt-v14-inmersivo.md (reglas).

## Restricciones globales

- Todo es foto o luz: nada de geometría hecha a mano.
- Con movimiento reducido no se mueve nada (la foto queda quieta, igual de iluminada).
- Fuera de la vista, pausa (el lienzo ya pasa a `frameloop="never"` con la pestaña oculta).
- Por escena: menos de 3 MB en celular y menos de 8 MB en escritorio; la máscara pesa menos de 60 KB.
- 60 fps en escritorio y 50 o más en celular, medidos.
- Sin commit ni push sin autorización.

## Foco de revisión

- Una foto sin máscara (falta el archivo): la escena se ve como hoy, sin error.
- Movimiento reducido activado a mitad de la visita: la vida se detiene al instante.
- El estilo «luces» del casino titila pero no destella (sin pulsos de más de 3 por segundo, por fotosensibilidad).
- El nivel 1 (sin posproceso) también lleva la vida: es el mismo shader.
- La lámpara de la sala «respira», no parpadea: la variación de brillo es suave (menos de ±12 %).

---

### Tarea 1: máscaras desde las fotos

**Archivos:** crear `scripts/mascara-ambiente.py`; genera `public/fotos/ambiente/<foto>-vida.webp` para barra, casino, lounge y musica.

- [ ] La máscara es la luminancia por la saturación, con umbral suave (0,55 a 0,9), dilatada y desenfocada (radio 6 px), a 1024×576, normalizada. Cada archivo pesa menos de 60 KB.
- [ ] Verificar a ojo, sobre la foto: el bar marca botellas y lámparas; el casino, pantallas y marquesinas; la sala, la lámpara y las luces del fondo; la pista, el foco de la cabina.

### Tarea 2: estilos de vida (lógica pura, prueba primero)

**Archivos:** crear `src/components/world/foto/vida.ts`; prueba en `src/components/world/__tests__/vida.test.ts`.

**Produce:** `type EstiloVida = "brillo" | "luces" | "respira" | "pulso"`; `vidaUniforms(estilo: EstiloVida, reduce: boolean): { modo: number; fuerza: number; velocidad: number }`; `MAX_HZ_LUCES = 3`.

- [ ] Pruebas: con `reduce` la fuerza es 0 en todos los estilos; `respira` tiene fuerza ≤ 0,12; `luces` tiene velocidad ≤ `MAX_HZ_LUCES`; cada estilo da un `modo` distinto (0 a 3).
- [ ] Implementar y dejar las pruebas en verde.

### Tarea 3: el shader y las escenas

**Archivos:** modificar `src/components/world/DepthBackdrop.tsx` (uniformes `uVida`, `uModo`, `uFuerza`, `uVel`, `uTime`; props `vida?: EstiloVida`); `src/components/world/foto/fotoRoom.ts` (`FotoEscena.vida?: EstiloVida`); `escenas.ts` (bar «brillo», casino «luces», sala y juegos «respira», pista «pulso»); `FotoScene.tsx` (pasa el estilo y `reduce`).

- [ ] El fragment suma, solo donde la máscara lo permite:
  - brillo: un barrido diagonal lento;
  - luces: celdas que titilan y corren;
  - respira: un seno suave;
  - pulso: un latido.
- [ ] Sin máscara (textura que no carga), `uFuerza` = 0.
- [ ] `uTime` avanza en un `useFrame`.
- [ ] Verificar: dos capturas separadas por 0,6 s difieren solo dentro de la máscara; con `reducedMotion` son iguales.

### Tarea 4: verificación de cierre

- [ ] `npx vitest run`, `npx tsc --noEmit`, `node scripts/inventario-v14.mjs` (42 de 42).
- [ ] Build y servidor en 3105; Playwright completo.
- [ ] Fps a 1440×900 y 375×812 en bar, casino, sala y pista; capturas.
- [ ] Reporte. Sin commit hasta la autorización.
