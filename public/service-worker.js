// XO ET — Service Worker (PWA offline support + caching)
// v14: Flush v13 caches, add push & notificationclick handlers for installed PWA notifications.
const CACHE_NAME = "xoet-v14";
const STATIC_ASSETS = [
  "/",
  "/manifest.json",
  "/favicon.png",
  "/icon-192.png",
  "/icon-512.png",
];

async function offlineSpaFallback() {
  const rootCached = await caches.match("/");
  if (rootCached) return rootCached;
  const indexCached = await caches.match("/index.html");
  if (indexCached) return indexCached;
  return new Response(
    '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>XOET Offline</title></head><body style="background:#0A0D14;color:#F8FAFC;font-family:sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;text-align:center"><h2 style="margin:0 0 8px">You are offline</h2><p style="color:#94A3B8;font-size:14px;margin:0 0 18px">Reconnect to the internet to play live XOET matches.</p><button onclick="location.reload()" style="background:#00D2FF;color:#04131A;border:none;border-radius:10px;padding:10px 20px;font-weight:700;cursor:pointer">Retry</button></body></html>',
    {
      status: 503,
      statusText: "Service Unavailable",
      headers: { "Content-Type": "text/html; charset=utf-8" },
    }
  );
}

// Install — pre-cache essential static assets individually so one missing file never breaks install
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        STATIC_ASSETS.map((asset) =>
          cache.add(asset).catch((err) => {
            console.warn("[SW] Pre-cache skipped for:", asset, err);
          })
        )
      )
    )
  );
  self.skipWaiting();
});

// Message — allow client app to activate waiting worker immediately
self.addEventListener("message", (event) => {
  if (event?.data?.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

// Activate — clean up ALL old caches aggressively, then claim clients
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

// Fetch — network-first for everything important, with safe SPA & offline fallbacks
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  // Skip non-GET requests
  if (event.request.method !== "GET") return;

  // Skip cross-origin requests entirely (API servers, WebSocket, CDNs)
  if (url.origin !== self.location.origin) return;

  // Skip API and admin routes
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/admin/")) return;

  // Skip audio/video files entirely — let the browser handle them directly
  if (url.pathname.match(/\.(wav|mp3|ogg|mp4|webm|m4a)$/i)) return;

  const acceptHeader =
    (event.request.headers && typeof event.request.headers.get === "function"
      ? event.request.headers.get("accept")
      : "") || "";
  const isSpaHtmlRequest =
    event.request.mode === "navigate" ||
    (acceptHeader.includes("text/html") &&
      !url.pathname.startsWith("/_expo/static/") &&
      !url.pathname.match(/\.[a-z0-9]+$/i));

  // For navigation / HTML SPA requests: network-first with cached / offlineSpaFallback
  if (isSpaHtmlRequest) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(event.request, clone).catch(() => {}))
              .catch(() => {});
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(event.request);
          if (cached) return cached;
          return offlineSpaFallback();
        })
    );
    return;
  }

  // Content-hashed Expo static assets (JS/CSS/media/fonts) are immutable: serve CACHE-FIRST
  // for instant loads. HTML navigation stays network-first so new deploys always update cleanly.
  if (url.pathname.startsWith("/_expo/static/")) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(event.request).then((cached) => {
          if (cached) {
            const ct = (cached.headers.get("content-type") || "").toLowerCase();
            if (!ct.includes("text/html")) return cached;
          }
          return fetch(event.request)
            .then((response) => {
              const ct = (response.headers.get("content-type") || "").toLowerCase();
              if (ct.includes("text/html")) {
                return new Response("", { status: 404, statusText: "Chunk Not Found" });
              }
              if (response && response.status === 200) {
                cache.put(event.request, response.clone()).catch(() => {});
              }
              return response;
            })
            .catch(() => new Response("", { status: 503, statusText: "Service Unavailable" }));
        })
      )
    );
    return;
  }

  // Non-hashed JS and CSS files: NETWORK-FIRST to stay fresh.
  if (url.pathname.match(/\.(js|css)$/)) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const ct = (response.headers.get("content-type") || "").toLowerCase();
          if (ct.includes("text/html")) {
            return new Response("", { status: 404, statusText: "Asset Not Found" });
          }
          if (response && response.status === 200) {
            const clone = response.clone();
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(event.request, clone).catch(() => {}))
              .catch(() => {});
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(event.request);
          if (cached) {
            const ct = (cached.headers.get("content-type") || "").toLowerCase();
            if (!ct.includes("text/html")) return cached;
          }
          return new Response("", { status: 503, statusText: "Service Unavailable" });
        })
    );
    return;
  }

  // For images and fonts: cache-first (these rarely change)
  if (url.pathname.match(/\.(png|jpg|jpeg|svg|woff2?|ttf|eot|ico|webp|gif)$/i)) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(event.request).then((cached) => {
          if (cached) return cached;
          return fetch(event.request)
            .then((response) => {
              if (response && response.status === 200) {
                cache.put(event.request, response.clone()).catch(() => {});
              }
              return response;
            })
            .catch(() => new Response("", { status: 503, statusText: "Service Unavailable" }));
        })
      )
    );
    return;
  }

  // Default: network-first, serving offlineSpaFallback for extensionless SPA routes
  event.respondWith(
    fetch(event.request).catch(async () => {
      const cached = await caches.match(event.request);
      if (cached) return cached;
      if (!url.pathname.split("/").pop()?.includes(".")) {
        return offlineSpaFallback();
      }
      return new Response("", { status: 503, statusText: "Service Unavailable" });
    })
  );
});

// Show phone/OS notification when a push message arrives (for installed PWA)
self.addEventListener("push", (event) => {
  let payload = { title: "XO Ethiopia", body: "You have a new update.", url: "/home/gameplay", tag: "xoet-push" };
  try {
    if (event.data) {
      const parsed = event.data.json();
      payload = {
        title: parsed.title || payload.title,
        body: parsed.body || parsed.message || payload.body,
        url: parsed.url || payload.url,
        tag: parsed.tag || payload.tag,
      };
    }
  } catch {
    try {
      const txt = event.data && event.data.text();
      if (txt) payload.body = txt;
    } catch {}
  }
  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag: payload.tag,
      data: { url: payload.url },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "/home/gameplay";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientsList) => {
      for (const client of clientsList) {
        if ("focus" in client) {
          client.focus();
          if ("navigate" in client) client.navigate(targetUrl).catch(() => {});
          return;
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
    })
  );
});
