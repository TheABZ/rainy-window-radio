"use strict";

const scope = self.registration.scope;
const cachePrefix = "rainy-window-radio:" + scope + ":";
const cacheName = cachePrefix + "4";
const home = new URL("./", scope).href;
const index = new URL("index.html", scope).href;
const assets = new Set([
  "css/style.css?v=4",
  "js/audio-engine.js?v=4",
  "js/canvas-scene.js?v=4",
  "js/main.js?v=4",
  "manifest.webmanifest",
  "icons/radio-192.png",
  "icons/radio-512.png"
].map(path => new URL(path, scope).href));

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    const requests = [index, ...assets].map(url => new Request(url, { cache: "reload" }));
    await cache.addAll(requests);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(cachePrefix) && name !== cacheName)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const { request } = event;
  if (request.method !== "GET") return;
  if (request.mode === "navigate") {
    const url = new URL(request.url);
    url.search = "";
    if (url.href !== home && url.href !== index) return;
    event.respondWith(fetch(request).catch(async () => {
      const cache = await caches.open(cacheName);
      return (await cache.match(index)) ?? Response.error();
    }));
  } else if (assets.has(request.url)) {
    event.respondWith((async () => {
      const cache = await caches.open(cacheName);
      return (await cache.match(request)) ?? fetch(request);
    })());
  }
});
