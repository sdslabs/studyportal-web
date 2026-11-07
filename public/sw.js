const CACHE_NAME = "studyportal-v1";
const STATIC_ASSETS = [
  "/",
  "/manifest.webmanifest",
  "/brand/studyportal-192.png",
  "/brand/studyportal-512.png",
  "/brand/studyportal-maskable-192.png",
  "/brand/studyportal-maskable-512.png",
  "/brand/apple-touch-icon.png",
  "/brand/favicon-32.png",
  "/brand/favicon.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);

  // Skip API, external S3 PDF storage, and OAuth endpoints
  if (
    url.pathname.startsWith("/api") ||
    url.hostname.includes("s3") ||
    url.hostname.includes("amazonaws") ||
    url.pathname.includes("/auth/")
  ) {
    return;
  }

  // Network-first strategy with offline cache fallback
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});

