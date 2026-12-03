const V = "homenergy-v3";
const FILES = ["./", "./index.html", "./manifest.webmanifest", "./apple-touch-icon.png", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(V).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Primero intenta la red (así ves las actualizaciones al momento).
// Si no hay internet, o tarda más de 2.5 s, usa la copia guardada en el teléfono.
// Las peticiones a otros sitios (clima, estado de la red) van directo a internet.
function netFirst(r) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (res) => { if (!done && res) { done = true; resolve(res); } };
    const t = setTimeout(() => { caches.match(r, { ignoreSearch: true }).then(finish); }, 2500);
    fetch(r)
      .then((x) => {
        clearTimeout(t);
        if (x && x.ok) { const cp = x.clone(); caches.open(V).then((c) => c.put(r, cp)); }
        finish(x);
      })
      .catch(() => {
        clearTimeout(t);
        caches.match(r, { ignoreSearch: true })
          .then((h) => h || caches.match("./index.html"))
          .then((h) => { if (!done) { done = true; resolve(h || Response.error()); } });
      });
  });
}

self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (u.origin !== location.origin) return;
  if (u.pathname.endsWith("estado-red.json")) return; // siempre directo a la red
  e.respondWith(netFirst(r));
});
