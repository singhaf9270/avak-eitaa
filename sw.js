const CACHE_NAME = "avak-eitaa-pro-shell-v20";
const CORE_SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icon.png",
  "./icon-192.png",
  "./avak-core.js",
  "./avak-version.js",
  "./avak-live-video.js",
  "./avak-ui.css",
  "./assets/index-DTAzLTwU.js",
  "./assets/index-Bw0NYBt-.css"
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Keep the installed app shell available offline. A failed optional icon
    // must not prevent the essential HTML/JS/CSS from being cached.
    const essential = [
      "./",
      "./index.html",
      "./avak-core.js",
      "./avak-version.js",
      "./avak-live-video.js",
      "./avak-ui.css",
      "./assets/index-DTAzLTwU.js",
      "./assets/index-Bw0NYBt-.css"
    ];
    await cache.addAll(essential);
    await Promise.all(
      ["./manifest.json", "./icon.png", "./icon-192.png"].map(async (url) => {
        try { await cache.add(url); } catch (_) {}
      })
    );
  })());
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("avak-eitaa-pro-shell-") && key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (url.origin !== self.location.origin) return;

  if (url.pathname.endsWith("/update-manifest.json")) {
    event.respondWith(fetch(req, { cache: "no-store" }));
    return;
  }

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match("./index.html")) || Response.error();
      })
    );
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(req);
    if (cached) return cached;
    try {
      const response = await fetch(req);
      if (response && response.status === 200 && response.type === "basic") {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(req, response.clone());
      }
      return response;
    } catch (_) {
      return Response.error();
    }
  })());
});
