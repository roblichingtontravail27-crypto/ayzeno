/**
 * AYZENO — Service Worker PWA (v13 — Clean URLs / Zéro redirection 308)
 * Compatible 100 % Vercel cleanUrls : met en cache "/" (jamais /index.html),
 * exclut /api/* et les origines externes (Supabase, Google Fonts).
 */
const CACHE_NAME = "ayzeno-pwa-v13";
const CORE_ASSETS = [
  "/",
  "/manifest.webmanifest",
  "/assets/ayzeno-logo.jpg",
  "/assets/icon-192.png",
  "/assets/icon-512.png",
  "/assets/games/free-fire/cover.jpg",
  "/assets/games/meru/cover.jpg",
  "/assets/games/meru/meru-card.jpg",
  "/css/tokens.css",
  "/css/base.css",
  "/css/layout.css",
  "/css/components.css",
  "/css/home.css",
  "/css/topup.css",
  "/css/meru.css",
  "/css/account.css",
  "/css/auth.css",
  "/css/admin.css",
  "/js/supabase-config.js",
  "/js/auth.js",
  "/js/storage.js",
  "/js/router.js",
  "/js/topup.js",
  "/js/meru.js",
  "/js/home.js",
  "/js/views.js",
  "/js/admin.js",
  "/js/pwa.js",
  "/js/app.js",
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
              // Ne jamais bloquer l'installation du SW pour un asset optionnel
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
  if (url.pathname.startsWith("/api/")) return;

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
