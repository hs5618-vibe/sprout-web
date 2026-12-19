// Keeps a full copy of the app on the phone, so it opens with no signal.
// VERSION is set by `npm run stamp`, so phones pick up every change.
const VERSION = "83a0ea5014";
const CACHE = `sprout-${VERSION}`;
const FILES = ["./", "app.js", "messages.js", "pace.js", "plant.js", "store.js", "ui.js", "style.css",
  "manifest.webmanifest", "icons/180.png", "icons/192.png", "icons/512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE)
    .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: "reload" }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((key) => key.startsWith("sprout-") && key !== CACHE).map((key) => caches.delete(key))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return;
  const key = request.mode === "navigate" ? "./" : request;
  event.respondWith(caches.open(CACHE).then((cache) => cache.match(key)).then((hit) => hit ?? fetch(request)));
});
