// @ts-check
// Mon plat, gardé sur le téléphone. Le contenu est nettoyé à la lecture (engine/plat.js) : un aliment qui
// disparaîtrait d'une future version de la table est simplement retiré.
import { lire, ecrire } from "./kv.js";

const CLE = "plat";

/** @typedef {import("../engine/plat.js").Element} Element */

/** @type {Set<() => void>} */
const abonnes = new Set();

/** @returns {unknown} le plat brut, à nettoyer avec nettoyerPlat */
export function lirePlatBrut() {
  const v = lire(CLE);
  return v && typeof v === "object" ? v.elements : undefined;
}

/** @param {Element[]} elements */
export function enregistrerPlat(elements) {
  ecrire(CLE, { version: 1, elements });
  for (const f of abonnes) f();
}

/** @param {() => void} f appelée à chaque modification du plat */
export function quandPlatChange(f) { abonnes.add(f); }

/** @returns {number} nombre d'aliments dans le plat, sans nettoyage (pour un badge) */
export function tailleDuPlat() {
  const b = lirePlatBrut();
  return Array.isArray(b) ? b.length : 0;
}
