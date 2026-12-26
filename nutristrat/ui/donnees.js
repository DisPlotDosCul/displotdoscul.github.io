// @ts-check
// Chargement des données de l'explorateur, une seule fois par visite. Le service worker les garde pour le hors-ligne.
import { construireCatalogue } from "../engine/aliments.js";
import { reperesAdaptes } from "../engine/profil.js";
import { chargerProfil } from "../storage/profil.js";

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
 * @property {Record<string, any>} reperesOrigine repères de data/nutriments.json, avant adaptation au profil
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
        /** @type {Record<string, any>} */
        const reperesOrigine = {};
        for (const [id, def] of Object.entries(nutriments.nutriments)) if (/** @type {any} */ (def).repere) reperesOrigine[id] = /** @type {any} */ (def).repere;
        /** @type {Donnees} */
        const d = {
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
          reperesOrigine,
        };
        appliquerProfil(d);
        return d;
      })
      .catch((e) => { promesse = null; throw e; });
  }
  return promesse;
}

/**
 * Remplace les repères par ceux du profil (âge, repères femme ou homme, règles…), ou remet ceux d'origine.
 * Les écrans lisent def.repere au moment d'afficher : il suffit d'appeler cette fonction après un changement de profil.
 * @param {Donnees} d
 */
export function appliquerProfil(d) {
  const defs = d.nutriments.nutriments;
  /** @type {Record<string, any>} */
  const origine = {};
  for (const id of Object.keys(d.reperesOrigine)) origine[id] = { ...defs[id], repere: d.reperesOrigine[id] };
  const adaptes = reperesAdaptes(chargerProfil(), origine);
  for (const id of Object.keys(d.reperesOrigine)) defs[id].repere = adaptes[id] ?? d.reperesOrigine[id];
}
