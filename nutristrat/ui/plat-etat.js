// @ts-check
// Lecture et modification de « Mon plat », partagées par l'explorateur, la fiche, le plat et la liste de courses.
import { nettoyerPlat, G_MAX } from "../engine/plat.js";
import { lirePlatBrut, enregistrerPlat } from "../storage/plat.js";

/** @typedef {import("./donnees.js").Donnees} Donnees */
/** @typedef {import("../engine/plat.js").Element} Element */

/** @param {Donnees} d @returns {Element[]} */
export function platActuel(d) {
  return nettoyerPlat(lirePlatBrut(), new Set(d.parCode.keys()), d.ids);
}

/** @param {Donnees} d @param {number} code @returns {Element | undefined} */
export function elementDuPlat(d, code) {
  return platActuel(d).find((e) => e.code === code);
}

/**
 * Ajoute un aliment, ou change sa quantité s'il y est déjà.
 * @param {Donnees} d @param {number} code @param {number} g @param {string} [nut]
 */
export function mettreDansLePlat(d, code, g, nut) {
  if (!(g > 0 && g <= G_MAX)) throw new RangeError("mettreDansLePlat : quantité invalide " + g);
  const plat = platActuel(d);
  const e = plat.find((x) => x.code === code);
  if (e) { e.g = g; if (nut && !e.nut) e.nut = nut; }
  else plat.push({ code, g, aiDeja: false, dansPanier: false, ...(nut ? { nut } : {}) });
  enregistrerPlat(plat);
}

/** @param {Donnees} d @param {number} code @param {Partial<Element>} changements */
export function modifierElement(d, code, changements) {
  const plat = platActuel(d);
  const e = plat.find((x) => x.code === code);
  if (!e) return;
  Object.assign(e, changements);
  enregistrerPlat(plat);
}

/** @param {Donnees} d @param {number} code */
export function retirerDuPlat(d, code) {
  enregistrerPlat(platActuel(d).filter((x) => x.code !== code));
}

export function viderLePlat() {
  enregistrerPlat([]);
}
