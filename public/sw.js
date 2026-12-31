/**
 * AYZENO — Service Worker PWA haute vitesse (v30)
 * - Cache-First instantané pour /_next/static/*, /assets/*, /logo/*, /images/*
 * - Network-First avec secours hors-ligne pour les pages HTML
 * - Exclut toujours /api/* et les origines externes (Supabase, Kobara)
 */
const CACHE_NAME = "ayzeno-pwa-v30";
const STATIC_CACHE = "ayzeno-static-v30";

const CORE_ASSETS = [
  "/",
  "/manifest.webmanifest",
  "/assets/ayzeno-logo.jpg",
  "/assets/icon-192.png",
  "/assets/icon-512.png",
  "/assets/games/meru/meru-card.jpg",
  "/logo/freefire.webp",
  "/logo/mobile.webp",
  "/logo/bloodstrike.webp",
  "/logo/roblox.png",
  "/logo/moncash.png",
  "/logo/natcash.png",
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(STATIC_CACHE).then(function (cache) {
      return Promise.all(
        CORE_ASSETS.map(function (assetUrl) {
          return fetch(assetUrl, { cache: "reload" })
            .then(function (res) {
              if (res && res.ok && !res.redirected) {
                return cache.put(assetUrl, res);
              }
            })
            .catch(function () {});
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
            return key !== CACHE_NAME && key !== STATIC_CACHE;
          })
          .map(function (key) {
            return caches.delete(key);
          })
      );
    })
  );
  self.clients.claim();
});

function isImmutableStaticAsset(pathname) {
  return (
    pathname.startsWith("/_next/static/") ||
    pathname.startsWith("/assets/") ||
    pathname.startsWith("/logo/") ||
    pathname.startsWith("/images/") ||
    pathname === "/manifest.webmanifest"
  );
}

self.addEventListener("fetch", function (event) {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  // 1) Cache-First instantané pour les chunks JS/CSS immuables et images locales
  if (isImmutableStaticAsset(url.pathname)) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(function (cache) {
        return cache.match(req).then(function (cached) {
          if (cached) return cached;
          return fetch(req).then(function (networkRes) {
            if (networkRes && networkRes.status === 200 && !networkRes.redirected) {
              cache.put(req, networkRes.clone());
            }
            return networkRes;
          });
        });
      })
    );
    return;
  }

  // 2) Network-First pour les pages (données toujours fraîches + fallback cache)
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
