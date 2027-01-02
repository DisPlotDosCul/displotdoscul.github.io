// @ts-check
// Exclusions de la personne (aliments retirés, allergènes), gardées sur l'appareil seulement. Le régime vient du
// profil (« Vous mangez… ») : une seule réponse sert aux repères et aux exclusions.
import { lire, ecrire } from "./kv.js";
import { ALLERGENES } from "../engine/exclusions.js";
import { chargerProfil } from "./profil.js";

/** @typedef {import("../engine/exclusions.js").Exclusions} Exclusions */

const IDS = new Set(ALLERGENES.map((a) => a.id));

/** @returns {Exclusions} */
export function chargerExclusions() {
  const v = lire("exclusions") ?? {};
  return {
    aliments: new Set(Array.isArray(v.aliments) ? v.aliments.filter((/** @type {unknown} */ x) => Number.isInteger(x)) : []),
    regime: chargerProfil().alimentation,
    allergenes: new Set(Array.isArray(v.allergenes) ? v.allergenes.filter((/** @type {unknown} */ x) => typeof x === "string" && IDS.has(x)) : []),
  };
}

/** Enregistre les aliments retirés et les allergènes (le régime s'enregistre dans le profil). @param {Exclusions} ex */
export function garderExclusions(ex) {
  ecrire("exclusions", { aliments: [...ex.aliments].sort((a, b) => a - b), allergenes: ALLERGENES.map((a) => a.id).filter((id) => ex.allergenes.has(id)) });
}

/** Retire un aliment, ou le remet. @param {number} code @param {boolean} retirer */
export function retirerAliment(code, retirer) {
  const ex = chargerExclusions();
  if (retirer) ex.aliments.add(code); else ex.aliments.delete(code);
  garderExclusions(ex);
}
