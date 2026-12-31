/**
 * AYZENO — Service Worker PWA (v16 — Next.js App Router compatible)
 * Exclut /api/* et les origines externes (Supabase, Google Fonts).
 */
const CACHE_NAME = "ayzeno-pwa-v29";
const CORE_ASSETS = [
  "/",
  "/manifest.webmanifest",
  "/assets/ayzeno-logo.jpg",
  "/assets/icon-192.png",
  "/assets/icon-512.png",
  "/assets/games/meru/meru-card.jpg",
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return Promise.all(
        CORE_ASSETS.map(function (assetUrl) {
          return fetch(assetUrl, { cache: "reload" })
            .then(function (res) {
              if (res && res.ok && !res.redirected) {
                return cache.put(assetUrl, res);
              }
            })
            .catch(function () {
              // Ignorer un asset optionnel pendant l'installation
            });
        })
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys
          .filter(function (key) {
            return key !== CACHE_NAME;
          })
          .map(function (key) {
            return caches.delete(key);
          })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener("fetch", function (event) {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/_next/")) return;

  event.respondWith(
    fetch(req)
      .then(function (networkRes) {
        if (networkRes && networkRes.status === 200 && !networkRes.redirected) {
          const copy = networkRes.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(req, copy);
          });
        }
        return networkRes;
      })
      .catch(function () {
        return caches.match(req).then(function (cached) {
          if (cached) return cached;
          if (req.mode === "navigate") {
            return caches.match("/");
          }
          return new Response("", { status: 503, statusText: "Offline" });
        });
      })
  );
});
