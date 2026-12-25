// @ts-check
// Charge glycémique (CG) : CG = IG × glucides disponibles (g) / 100.
// Aucune valeur n'est estimée ici : l'IG et les glucides viennent des données sourcées.
import { arrondir, enFrancais } from "./nombres.js";

/** Seuils par portion, appliqués à la valeur affichée (1 décimale). */
export const SEUILS = Object.freeze({ basse: 10, elevee: 20 });

/**
 * CG d'une quantité de glucides disponibles, pour un IG mesuré.
 * @param {number} ig indice glycémique mesuré (référence glucose = 100)
 * @param {number} glucidesG glucides disponibles, en grammes
 * @returns {number} CG en pleine précision
 */
export function cg(ig, glucidesG) {
  if (!Number.isFinite(ig) || ig < 0) throw new RangeError("cg : IG positif attendu, reçu " + ig);
  if (!Number.isFinite(glucidesG) || glucidesG < 0) throw new RangeError("cg : glucides positifs attendus, reçu " + glucidesG);
  return (ig * glucidesG) / 100;
}

/**
 * Grammes de glucides disponibles dans une masse d'aliment.
 * @param {number} glucidesPour100g glucides disponibles pour 100 g, dans l'état où l'IG a été mesuré
 * @param {number} masseG masse dans ce même état, en grammes
 * @returns {number}
 */
export function glucidesDans(glucidesPour100g, masseG) {
  if (!Number.isFinite(glucidesPour100g) || glucidesPour100g < 0 || glucidesPour100g > 100)
    throw new RangeError("glucidesDans : 0 à 100 g pour 100 g attendus, reçu " + glucidesPour100g);
  if (!Number.isFinite(masseG) || masseG < 0) throw new RangeError("glucidesDans : masse positive attendue, reçu " + masseG);
  return (glucidesPour100g * masseG) / 100;
}

/** @typedef {"basse" | "moderee" | "elevee"} CategorieCG */

/**
 * Catégorie d'une CG par portion, décidée sur la valeur affichée pour que badge et chiffre ne se contredisent jamais :
 * 10,0 ou moins = basse ; 10,1 à 19,9 = modérée ; 20,0 ou plus = élevée.
 * @param {number} valeur CG en pleine précision
 * @returns {CategorieCG}
 */
export function categorie(valeur) {
  const affichee = arrondir(valeur, 1);
  if (affichee <= SEUILS.basse) return "basse";
  if (affichee < SEUILS.elevee) return "moderee";
  return "elevee";
}

/** Libellés affichés des catégories. */
export const LIBELLES = Object.freeze({ basse: "basse", moderee: "modérée", elevee: "élevée" });

/**
 * Ce que le badge affiche pour une CG : la valeur à 1 décimale et sa catégorie.
 * @param {number} valeur
 * @returns {{ texte: string, categorie: CategorieCG, libelle: string }}
 */
export function badge(valeur) {
  const c = categorie(valeur);
  return { texte: enFrancais(valeur, 1), categorie: c, libelle: LIBELLES[c] };
}
