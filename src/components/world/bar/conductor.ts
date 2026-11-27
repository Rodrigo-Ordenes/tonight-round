import { useSyncExternalStore } from "react";

/*
 * Si quien mira el bar maneja. Lo decide BarSection (rol en la sala) y lo lee la escena 3D, que vive en otro árbol de
 * React (el lienzo): para quien maneja, la contrabarra muestra jugos, aguas y bebidas, nunca botellas de alcohol.
 */

let driver = false;
const subs = new Set<() => void>();

export function setBarDriver(v: boolean) {
  if (v === driver) return;
  driver = v;
  subs.forEach((f) => f());
}

export function useBarDriver(): boolean {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => driver,
    () => false,
  );
}
