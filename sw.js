/* Месяцы работы — service worker: каркас сайта живёт офлайн.
   Свои файлы — кэш-первым, сеть обновляет кэш в фоне (stale-while-revalidate).
   Чужое (API Всемирного банка, курсы, поиск) — только сеть: сайт и так
   честно деградирует без сети, не тащим устаревшие курсы из кэша. */
const VER = "tp-sw-v5";
const SHELL = [
  "./", "./index.html", "./data.js", "./manifest.webmanifest",
  "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VER).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VER).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return; // чужие API — мимо св
  e.respondWith((async () => {
    const cache = await caches.open(VER);
    const hit = await cache.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(r => {
      if (r && r.ok) cache.put(e.request, r.clone());
      return r;
    }).catch(() => null);
    return hit || (await net) ||
      new Response("Офлайн: каркас в кэше, но этот файл ещё не кэшировался. Появится сеть — всё догрузится.",
        { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  })());
});
