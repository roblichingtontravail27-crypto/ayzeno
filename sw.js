/**
 * AYZENO — Service Worker PWA (Stratégie Network-First)
 * Permet l'installation native PWA sur Android, Chrome et Edge tout en servant
 * toujours la version la plus récente en ligne (sans bloquer Supabase).
 */
const CACHE_NAME = "ayzeno-pwa-v4";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./assets/ayzeno-logo.jpg",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/games/free-fire/cover.jpg",
  "./assets/games/blood-strike/cover.jpg",
  "./assets/games/pubg/cover.jpg",
  "./assets/games/roblox/cover.jpg",
  "./assets/games/efootball/cover.jpg",
  "./assets/games/meru/cover.jpg",
  "./css/tokens.css",
  "./css/base.css",
  "./css/layout.css",
  "./css/components.css",
  "./css/home.css",
  "./css/topup.css",
  "./css/meru.css",
  "./css/account.css",
  "./css/auth.css",
  "./css/admin.css",
  "./js/supabase-config.js",
  "./js/auth.js",
  "./js/storage.js",
  "./js/router.js",
  "./js/topup.js",
  "./js/meru.js",
  "./js/home.js",
  "./js/views.js",
  "./js/admin.js",
  "./js/pwa.js",
  "./js/app.js",
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(function (cache) {
        return cache.addAll(CORE_ASSETS);
      })
      .catch(function () {
        // Ignorer les erreurs partielles hors ligne à l'installation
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
  // Ne jamais mettre en cache les appels API externes (Supabase, Google Fonts, etc.)
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(req)
      .then(function (networkRes) {
        if (networkRes && networkRes.status === 200) {
          const copy = networkRes.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(req, copy);
          });
        }
        return networkRes;
      })
      .catch(function () {
        return caches.match(req).then(function (cached) {
          return cached || caches.match("./index.html");
        });
      })
  );
});
