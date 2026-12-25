// @ts-check
// Messages courts sur la biodisponibilité (data/biodispo.json) : ils accompagnent une teneur sans jamais la corriger.

/** @typedef {import("./aliments.js").Aliment} Aliment */

/**
 * @typedef {Object} Message
 * @property {string} id
 * @property {string} message
 * @property {string} solidite niveau de preuve, en mots simples
 * @property {string} source identifiant dans data/sources.json
 */

/**
 * Une règle vise-t-elle cet aliment ? « familles » et « motif » doivent correspondre tous les deux s'ils sont
 * présents ; avec « familles_ou », la famille OU le motif suffit.
 * @param {any} r
 * @param {Aliment} al
 * @returns {boolean}
 */
export function regleVise(r, al) {
  const motifOk = r.motif ? new RegExp(r.motif, "iu").test(al.nom) : null;
  if (r.familles_ou) return r.familles_ou.includes(al.famille) || motifOk === true;
  if (r.familles && !r.familles.includes(al.famille)) return false;
  return motifOk !== false;
}

/**
 * Messages à afficher pour un aliment et un nutriment.
 * @param {{ regles: any[] }} donnees data/biodispo.json
 * @param {Aliment} al
 * @param {string} id identifiant du nutriment
 * @returns {Message[]}
 */
export function messages(donnees, al, id) {
  return donnees.regles
    .filter((r) => r.nutriments.includes(id) && regleVise(r, al))
    .map((r) => ({ id: r.id, message: r.message, solidite: r.solidite, source: r.source }));
}

/**
 * Consignes de préparation de sécurité pour un aliment (haricots rouges secs…), quel que soit le nutriment.
 * @param {{ preparation: any[] }} donnees
 * @param {Aliment} al
 * @returns {Message[]}
 */
export function consignes(donnees, al) {
  return donnees.preparation
    .filter((r) => regleVise(r, al))
    .map((r) => ({ id: r.id, message: r.message, solidite: r.solidite, source: r.source }));
}
