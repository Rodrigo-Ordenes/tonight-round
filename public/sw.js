/* Tonight service worker: funciona sin señal en quinchos, parcelas y subterráneos.
 * - Páginas: red primero, caché como respaldo (y la portada si no hay nada).
 * - Assets estáticos de Next: caché primero (tienen hash en el nombre).
 * - /api: nunca se cachea; la cola offline del cliente reenvía las acciones al volver la red. */
const VERSION = "tonight-v15-2";
// En un servidor local no hay caché offline: este service worker se retira solo y recarga las pestañas (uno viejo podía
// dejar la página en negro al cambiar de vista, con archivos de otra compilación o pedidos que el navegador no dejaba pasar)
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(self.location.hostname) || self.location.hostname.endsWith(".localhost");
if (LOCAL) {
  self.addEventListener("install", () => self.skipWaiting());
  self.addEventListener("activate", (event) => {
    event.waitUntil(
      caches
        .keys()
        .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
        .then(() => self.registration.unregister())
        .then(() => self.clients.matchAll({ type: "window" }))
        .then((wins) => wins.forEach((w) => w.navigate(w.url)))
    );
  });
}
// Volver seguro (con los teléfonos de emergencia) también funciona sin señal
const PAGES = ["/", "/bar", "/sala", "/casino", "/juegos", "/armar", "/dividir", "/musica", "/seguridad"];

self.addEventListener("install", (event) => {
  if (LOCAL) return;
  event.waitUntil(
    caches
      .open(VERSION)
      .then((c) => Promise.allSettled(PAGES.map((p) => c.add(new Request(p, { cache: "reload" })))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  if (LOCAL) return;
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (LOCAL) return;
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (url.pathname.startsWith("/_next/static/") || url.pathname === "/icon.svg") {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(VERSION).then((c) => c.put(req, copy));
            }
            return res;
          })
      )
    );
    return;
  }

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match("/")))
    );
  }
});
