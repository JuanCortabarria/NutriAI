/*
 * Nutri AI service worker — Phase 1 baseline.
 * Provides the installability requirement (a fetch handler) and takes control
 * immediately. Offline caching for the grocery list is layered on in a later
 * phase; for now requests pass through to the network unchanged.
 */
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", () => {
  // Network passthrough (no respondWith yet).
});
