// @ts-check
// Chargement des données de l'explorateur, une seule fois par visite. Le service worker les garde pour le hors-ligne.
import { construireCatalogue } from "../engine/aliments.js";

/**
 * @typedef {Object} Donnees
 * @property {import("../engine/aliments.js").Catalogue} cat
 * @property {any} nutriments data/nutriments.json (catégories et définitions)
 * @property {any} familles data/familles.json
 * @property {any} biodispo data/biodispo.json
 * @property {Record<string, { titre: string, url: string, url2?: string, note?: string }>} sources
 */

/** @type {Promise<Donnees> | null} */
let promesse = null;

/** @param {string} fichier */
async function lireJson(fichier) {
  const rep = await fetch(new URL("../data/" + fichier, import.meta.url));
  if (!rep.ok) throw new Error("Impossible de lire " + fichier + " (" + rep.status + ")");
  return rep.json();
}

/** @returns {Promise<Donnees>} */
export function chargerDonnees() {
  if (!promesse) {
    promesse = Promise.all(["aliments.json", "familles.json", "nutriments.json", "biodispo.json", "sources.json"].map(lireJson))
      .then(([table, familles, nutriments, biodispo, sources]) => ({
        cat: construireCatalogue(table, familles, nutriments),
        nutriments,
        familles,
        biodispo,
        sources: sources.sources,
      }))
      .catch((e) => { promesse = null; throw e; });
  }
  return promesse;
}
