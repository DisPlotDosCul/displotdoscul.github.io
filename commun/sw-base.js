// Hors-ligne commun aux petites applis du site. Chaque appli a son sw.js, qui donne APPLI = { cache, fichiers } puis importe ce fichier.
// Toujours la version en ligne d'abord ; la copie gardée sert seulement hors connexion.
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(APPLI.cache).then(function (c) { return c.addAll(APPLI.fichiers); }).catch(function () {}).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  var debut = APPLI.cache.replace(/v\d+$/, "");
  e.waitUntil(caches.keys().then(function (cles) {
    return Promise.all(cles.filter(function (k) { return k.indexOf(debut) === 0 && k !== APPLI.cache; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== self.location.origin) return;
  var cle = r.mode === "navigate" ? new Request("./") : r;
  e.respondWith(fetch(r.url, { cache: "no-cache", credentials: "same-origin" }).then(function (rep) {
    if (rep && rep.ok) { var copie = rep.clone(); caches.open(APPLI.cache).then(function (c) { c.put(cle, copie); }); }
    return rep;
  }).catch(function () {
    return caches.open(APPLI.cache).then(function (c) { return c.match(cle, { ignoreSearch: true }); }).then(function (m) { return m || Response.error(); });
  }));
});
