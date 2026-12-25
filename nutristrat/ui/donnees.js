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
 * @property {any} achats data/achats.json
 * @property {any} cuisine data/cuisine.json (rôles des aliments, temps de cuisson, modèles, placard)
 * @property {any} retention data/retention.json (pertes à la cuisson, table USDA)
 * @property {Map<number, import("../engine/aliments.js").Aliment>} parCode
 * @property {Set<string>} ids identifiants des nutriments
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
    promesse = Promise.all(["aliments.json", "familles.json", "nutriments.json", "biodispo.json", "sources.json", "achats.json", "cuisine.json", "retention.json"].map(lireJson))
      .then(([table, familles, nutriments, biodispo, sources, achats, cuisine, retention]) => {
        const cat = construireCatalogue(table, familles, nutriments);
        return {
          cat,
          nutriments,
          familles,
          biodispo,
          sources: sources.sources,
          achats,
          cuisine,
          retention,
          parCode: new Map(cat.aliments.map((a) => [a.code, a])),
          ids: new Set(Object.keys(nutriments.nutriments)),
        };
      })
      .catch((e) => { promesse = null; throw e; });
  }
  return promesse;
}
