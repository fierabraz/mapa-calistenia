// Service worker: la app abre sin conexión y recuerda el mapa y las fotos que ya has visto.
const VERSION = "v13";
const SHELL = "shell-" + VERSION;
const RUNTIME = "runtime-" + VERSION;
const TILES = "tiles-" + VERSION;
const SHELL_FILES = ["./", "index.html", "styles.css?v=13", "app.js?v=13", "i18n.js?v=13", "config.js", "manifest.webmanifest",
  "vendor/maplibre-gl.js", "vendor/maplibre-gl.css", "vendor/supabase.js", "icons/icon-192.png", "icons/icon-512.png"];
const MAX_TILES = 3000;

self.addEventListener("install", e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(SHELL_FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => ![SHELL, RUNTIME, TILES].includes(k)).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function trim(name, max) {
  const c = await caches.open(name); const keys = await c.keys();
  for (let i = 0; i < keys.length - max; i++) await c.delete(keys[i]);
}
// Primero la red (para recibir actualizaciones) y, si no hay conexión, la copia guardada.
async function networkFirst(req, cacheName) {
  const c = await caches.open(cacheName);
  // "no-cache": siempre pregunta al servidor si hay versión nueva (evita los 10 min de caché de GitHub Pages).
  try { const res = await fetch(req, { cache: "no-cache" }); if (res.ok) c.put(req, res.clone()); return res; }
  catch (e) { const hit = await c.match(req, { ignoreSearch: true }); if (hit) return hit; throw e; }
}
// Primero la copia guardada y, en segundo plano, se actualiza.
async function staleWhileRevalidate(req, cacheName, max) {
  const c = await caches.open(cacheName); const hit = await c.match(req);
  const net = fetch(req).then(res => { if (res.ok || res.type === "opaque") { c.put(req, res.clone()); if (max) trim(cacheName, max); } return res; }).catch(() => hit);
  return hit || net;
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    if (req.mode === "navigate") { e.respondWith(networkFirst(req, SHELL).catch(() => caches.match("index.html"))); return; }
    e.respondWith(networkFirst(req, SHELL)); return;
  }
  if (url.hostname === "tiles.openfreemap.org") { e.respondWith(staleWhileRevalidate(req, TILES, MAX_TILES)); return; }
  if (url.hostname.endsWith("fonts.googleapis.com") || url.hostname.endsWith("fonts.gstatic.com")) { e.respondWith(staleWhileRevalidate(req, RUNTIME)); return; }
  if (url.pathname.includes("/storage/v1/object/public/")) { e.respondWith(staleWhileRevalidate(req, RUNTIME, 600)); return; }
});
