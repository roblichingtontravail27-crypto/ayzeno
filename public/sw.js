/**
 * AYZENO — Service Worker PWA haute vitesse & haute fiabilité (v35)
 * - Cache-First instantané pour /_next/static/*, /assets/*, /logo/*, /images/*
 * - Ignore les requêtes Range & vidéos MP4/WebM (lecture fluide garantie sur iPhone Safari)
 * - Network-First avec timeout 4.5s + secours hors-ligne pour les pages HTML
 * - Exclut toujours /api/* et les origines externes (Supabase, Kobara)
 */
const CACHE_NAME = "ayzeno-pwa-v36";
const STATIC_CACHE = "ayzeno-static-v36";
const NAV_TIMEOUT_MS = 4500;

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

function fetchWithTimeout(request, timeoutMs) {
  return new Promise(function (resolve, reject) {
    const timer = setTimeout(function () {
      reject(new Error("network_timeout"));
    }, timeoutMs);
    fetch(request)
      .then(function (res) {
        clearTimeout(timer);
        resolve(res);
      })
      .catch(function (err) {
        clearTimeout(timer);
        reject(err);
      });
  });
}

self.addEventListener("fetch", function (event) {
  const req = event.request;
  if (req.method !== "GET") return;
  // Ne jamais intercepter les requêtes Range (streaming vidéo iPhone Safari / Android)
  if (req.headers.has("range")) return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;
  if (url.pathname.startsWith("/promos/") || /\.(mp4|webm|mov)$/i.test(url.pathname)) return;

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

  // 2) Network-First avec timeout 4.5s pour les pages (rapide même sur 3G/4G lent + fallback hors-ligne)
  event.respondWith(
    fetchWithTimeout(req, NAV_TIMEOUT_MS)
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
