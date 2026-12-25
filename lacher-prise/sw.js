// Test Lâcher-prise, appli installable. Après un changement dans cette liste : augmenter le numéro de version.
var APPLI = { cache: "lacherprise-v1", fichiers: ["./", "manifest.webmanifest", "../commun/installer.js?v=1", "icone-192.png", "icone-512.png", "icone.svg"] };
importScripts("../commun/sw-base.js");
