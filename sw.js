"use strict";

// Bump this revision whenever the app shell changes or is rolled back.
const REVISION = "v5.2.0";
const SHELL_MARKER = '<meta name="mygym-version" content="5.2.0">';
const SCOPE = new URL(self.registration.scope);
const PREFIX = `mygym:${SCOPE.pathname}:`;
const CACHE = PREFIX + REVISION;
const LEGACY_CACHE = "mygym-v4-video-20260907";
const INDEX = new URL("index.html", SCOPE).href;
const CORE = [
  "index.html", "manifest.webmanifest", "brand-logo.png", "icon-192.png",
  "icon-512.png", "icon.svg", "motion.js", "motion.css", "demonstrations.js", "studio.js", "studio.css", "v5-storage.js", "v5-health.js", "v5-training.js", "v5.css",
  "v5-health.css", "v5-training.css"
].map(path => new URL(path, SCOPE).href);

self.addEventListener("install", event => {
  // A partial deployment must not activate: keep the previous working shell.
  event.waitUntil((async () => {
    const requests = CORE.map(url=>new Request(url,{cache:"reload"}));
    const responses = await Promise.all(requests.map(request=>fetch(request)));
    if(responses.some(response=>!response.ok))throw Error("App shell incomplete");
    const shell = responses[CORE.indexOf(INDEX)];
    if(SHELL_MARKER && !(await shell.clone().text()).includes(SHELL_MARKER)){
      throw Error("App shell version mismatch");
    }
    const cache=await caches.open(CACHE);
    await Promise.all(requests.map((request,i)=>cache.put(request,responses[i])));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key !== CACHE &&
      (key.startsWith(PREFIX) || key === LEGACY_CACHE)).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // No caching of external video, thumbnails, or arbitrary third-party requests.
  if (url.origin !== SCOPE.origin || !url.pathname.startsWith(SCOPE.pathname)) return;
  const navigation = request.mode === "navigate" &&
    (url.pathname === SCOPE.pathname || url.pathname === new URL(INDEX).pathname);
  if (!navigation && !CORE.includes(url.href)) return;
  // Serve a coherent revision rather than mixing fresh HTML with cached scripts.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(navigation ? INDEX : request);
    return cached || fetch(request);
  })());
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil((async () => {
    const list = await self.clients.matchAll({type: "window", includeUncontrolled: true});
    const app = list.find(client => {
      const url = new URL(client.url);
      return url.origin === SCOPE.origin && url.pathname.startsWith(SCOPE.pathname);
    });
    if (app) return app.focus();
    return self.clients.openWindow(SCOPE.href);
  })());
});
