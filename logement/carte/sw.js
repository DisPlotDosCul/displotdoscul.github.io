// Carte logement, appli installable. Après un changement dans cette liste : augmenter le numéro de version.
var APPLI = { cache: "cartelogement-v1", fichiers: ["./", "manifest.webmanifest", "../../commun/installer.js?v=1", "base.json", "cells.json", "transit.json", "promenades.json", "archi.json"] };
importScripts("../../commun/sw-base.js");
