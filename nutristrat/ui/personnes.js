// @ts-check
// Nombre de personnes, partagé par la recette et la liste de courses. Le plat choisi dans l'explorateur est la part
// d'une personne : les quantités sont multipliées, les apports restent donnés pour une part.
import { PERSONNES_MAX } from "../engine/recette.js";
import { reglagesRecette, enregistrerReglagesRecette } from "../storage/preferences.js";
import { annoncer } from "./html.js";

/** « 1 personne », « 3 personnes ». @param {number} n */
export function textePersonnes(n) {
  return `${n} personne${n > 1 ? "s" : ""}`;
}

/** @returns {number} */
export function personnes() {
  return reglagesRecette().personnes;
}

/**
 * Le compteur « − 2 personnes + ».
 * @param {number} n
 * @returns {string} HTML
 */
export function compteurPersonnes(n) {
  return `<div class="compteur" role="group" aria-label="Nombre de personnes">
      <button type="button" class="bouton-rond" data-personnes="-1" aria-label="Une personne de moins"${n <= 1 ? " disabled" : ""}>−</button>
      <span class="compteur-valeur">Pour <strong>${textePersonnes(n)}</strong></span>
      <button type="button" class="bouton-rond" data-personnes="1" aria-label="Une personne de plus"${n >= PERSONNES_MAX ? " disabled" : ""}>+</button>
    </div>`;
}

/**
 * Branche les boutons du compteur : enregistre le nouveau nombre puis appelle `apres`.
 * @param {HTMLElement} el
 * @param {(n: number) => void} apres
 */
export function brancherCompteur(el, apres) {
  el.querySelectorAll("[data-personnes]").forEach((b) => b.addEventListener("click", () => {
    const r = reglagesRecette();
    const n = Math.min(PERSONNES_MAX, Math.max(1, r.personnes + Number(/** @type {HTMLElement} */ (b).dataset.personnes)));
    if (n === r.personnes) return;
    enregistrerReglagesRecette({ ...r, personnes: n });
    apres(n);
    annoncer(`Quantités pour ${textePersonnes(n)}.`);
  }));
}
