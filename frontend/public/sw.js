/* Rootline service worker: keeps the rights card, the emergency screen and the home shell working offline.
   Network first for pages, falling back to the last cached copy. API calls are never cached here except
   the rights card, which is fixed, versioned content. */
const CACHE = "rootline-v1";
const LOCALES = ["en", "es", "bn", "ht", "ar"];
const PRECACHE = LOCALES.flatMap((l) => [`/${l}/encounter`, `/${l}/emergency`, `/${l}/home`]);

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(PRECACHE.map((u) => c.add(u)))));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const cacheable = req.mode === "navigate" || url.pathname.startsWith("/_next/static") || url.pathname.startsWith("/api/rights-card");
  if (!cacheable) return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match(`/${url.pathname.split("/")[1] || "en"}/encounter`))),
  );
});
