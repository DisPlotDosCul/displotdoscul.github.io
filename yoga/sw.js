// Cartes de yoga, appli installable : elle marche aussi sans réseau.
// La page passe toujours par le réseau d'abord ; photos, voix et polices ne changent pas, on garde la copie déjà vue.
var CACHE = "yoga-v1";
var CORE = ["./", "manifest.webmanifest", "icone.svg", "icone-192.png", "icone-512.png", "a/_p.mp3",
  "polices/andika-400-latin.woff2", "polices/andika-700-latin.woff2"];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(CORE); }).catch(function () {}).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf("yoga-") === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== self.location.origin || r.headers.has("range")) return;
  var fixe = /\/yoga\/(a|img|polices)\//.test(u.pathname);
  var cle = r.mode === "navigate" ? new Request("./") : new Request(u.origin + u.pathname);
  function garder(res) { if (res && res.ok && res.status === 200) { var copie = res.clone(); caches.open(CACHE).then(function (c) { c.put(cle, copie); }); } return res; }
  if (fixe) {
    e.respondWith(caches.match(cle).then(function (m) { return m || fetch(r).then(garder); }));
    return;
  }
  e.respondWith(fetch(r.url, { cache: "no-cache", credentials: "same-origin" }).then(garder).catch(function () {
    return caches.match(cle).then(function (m) { return m || Response.error(); });
  }));
});
