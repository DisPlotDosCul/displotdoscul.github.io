// NutriStrat hors-ligne : tous les fichiers de l'appli sont gardés au premier passage, puis servis depuis le
// téléphone (cache d'abord), même sans réseau.
// À CHAQUE MODIFICATION D'UN FICHIER DE L'APPLI : augmenter VERSION. Le nouveau service worker recharge alors
// tout depuis le site, et l'appli à jour s'affiche à la prochaine ouverture.
// Le test tests/sw.test.js vérifie que la liste FICHIERS contient bien tous les fichiers de l'appli.
var VERSION = "2026-12-26.5";
var CACHE = "nutristrat-" + VERSION;
var FICHIERS = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "icones/icone.svg",
  "icones/icone-192.png",
  "icones/icone-512.png",
  "icones/icone-masquable-512.png",
  "polices/andika-400-latin.woff2",
  "polices/andika-400-latin-ext.woff2",
  "polices/andika-700-latin.woff2",
  "polices/andika-700-latin-ext.woff2",
  "ui/theme.css",
  "ui/base.css",
  "ui/app.js",
  "ui/installer.js",
  "ui/html.js",
  "ui/personnes.js",
  "ui/donnees.js",
  "ui/plat-etat.js",
  "ui/vues/cuisiner.js",
  "ui/vues/comprendre.js",
  "ui/vues/chercher.js",
  "ui/vues/outils.js",
  "ui/vues/a-propos.js",
  "ui/vues/profil.js",
  "ui/vues/exclusions.js",
  "ui/vues/nutriment.js",
  "ui/vues/aliment.js",
  "ui/vues/plat.js",
  "ui/vues/courses.js",
  "ui/vues/recette.js",
  "ui/crayon.js",
  "engine/nombres.js",
  "engine/cg.js",
  "engine/aliments.js",
  "engine/classement.js",
  "engine/affichage.js",
  "engine/biodispo.js",
  "engine/plat.js",
  "engine/recette.js",
  "engine/exclusions.js",
  "engine/profil.js",
  "data/aliments.json",
  "data/familles.json",
  "data/nutriments.json",
  "data/biodispo.json",
  "data/sources.json",
  "data/achats.json",
  "data/cuisine.json",
  "data/retention.json",
  "storage/kv.js",
  "storage/preferences.js",
  "storage/plat.js",
  "storage/crayon.js",
  "storage/profil.js",
  "storage/exclusions.js",
  "platform/web.js",
  "platform/administratrice.js",
  "platform/chiffrement.js",
  "platform/dictee.js"
];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(FICHIERS.map(function (f) { return new Request(f, { cache: "reload" }); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (cles) {
    return Promise.all(cles.filter(function (k) { return k.indexOf("nutristrat-") === 0 && k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener("fetch", function (e) {
  var r = e.request;
  if (r.method !== "GET") return;
  var u = new URL(r.url);
  if (u.origin !== self.location.origin || u.pathname.indexOf(new URL("./", self.location).pathname) !== 0) return;
  // outils/ n'est pas dans l'appli : le suivi des notes du crayon doit toujours venir du site, jamais d'une copie gardée.
  if (u.pathname.indexOf(new URL("./outils/", self.location).pathname) === 0) return;
  // L'appli n'a qu'une page : toute navigation reçoit la coquille, la route est dans l'ancre (#/outils…).
  var cle = r.mode === "navigate" ? "./" : r;
  e.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(cle, { ignoreSearch: true }).then(function (trouve) {
      if (trouve) return trouve;
      return fetch(r).then(function (rep) {
        if (rep && rep.ok && rep.type === "basic") c.put(r, rep.clone());
        return rep;
      });
    });
  }));
});
