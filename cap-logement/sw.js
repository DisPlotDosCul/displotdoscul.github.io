// Cap Logement (version publique), appli installable : la page reste disponible sans réseau.
// Toujours la version en ligne d'abord ; la copie gardée sert seulement hors connexion.
var CACHE = "cap-logement-v1";
var CORE = ["./", "manifest.webmanifest", "../logement/icons/icon-192.png", "../logement/icons/icon-512.png"];
self.addEventListener("install", function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){ return c.addAll(CORE); }).catch(function(){}).then(function(){ return self.skipWaiting(); }));
});
self.addEventListener("activate", function(e){
  e.waitUntil(caches.keys().then(function(keys){ return Promise.all(keys.filter(function(k){ return k.indexOf("cap-logement-") === 0 && k !== CACHE; }).map(function(k){ return caches.delete(k); })); }).then(function(){ return self.clients.claim(); }));
});
self.addEventListener("fetch", function(e){
  var r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== self.location.origin) return;
  var page = r.mode === "navigate";
  var key = page ? new Request("./") : r;
  e.respondWith(fetch(r.url, { cache:"no-cache", credentials:"same-origin" }).then(function(res){
    if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function(c){ c.put(key, copy); }); }
    return res;
  }).catch(function(){
    return caches.match(key, { ignoreSearch:true }).then(function(m){ return m || Response.error(); });
  }));
});
