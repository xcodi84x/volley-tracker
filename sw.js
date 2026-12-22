/* Tiene sul dispositivo le pagine dell'app, così si apre anche senza rete. Solo le pagine: mai analisi o video. */
const CACHE = "vt-7115fd05c0", FILES = ["./", "index.html", "analisi.html", "db.js", "tablet.js", "manifest.webmanifest", "icon-180.png"];
addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => skipWaiting())));
addEventListener("activate", e => e.waitUntil(caches.keys().then(K => Promise.all(K.filter(k => k.startsWith("vt-") && k !== CACHE).map(k => caches.delete(k)))).then(() => clients.claim())));
addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
