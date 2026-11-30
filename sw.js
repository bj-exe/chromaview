// ChromaView service worker – everything is local, so the app runs with no connection.
// Bump CACHE for each release and keep versioned script URLs in sync with index.html.
const CACHE = "chromaview-v34";
const INDEX = new URL("index.html", self.registration.scope).href;
const CORE = ["index.html", "style.css?v=34", "app.js?v=34", "manifest.json", "fonts/TitanOne-Regular.ttf",
  "icons/logo.png", "icons/logo-128.png", "icons/favicon-64.png", "icons/qr.svg?v=34",
  "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png",
  "data/color-names.js?v=14.29.0", "data/color-names-LICENSE.txt"]
  .map(path => new URL(path, self.registration.scope).href);

self.addEventListener("install", (e) => {
  // Fetch the whole release afresh before allowing it to take over.
  e.waitUntil(caches.open(CACHE)
    .then(cache => cache.addAll(CORE.map(url => new Request(url, { cache: "reload" }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith("chromaview-") && key !== CACHE)
        .map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const isAppNavigation = req.mode === "navigate"
    && url.origin === self.location.origin
    && (url.pathname === new URL(self.registration.scope).pathname || url.pathname === new URL(INDEX).pathname);
  const key = isAppNavigation ? INDEX : req.url;
  if (!CORE.includes(key)) return;
  e.respondWith(caches.open(CACHE).then(cache => cache.match(key)).then(hit => hit ?? fetch(req)));
});
