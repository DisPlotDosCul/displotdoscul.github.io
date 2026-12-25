// @ts-check
// Préférences de la personne, gardées sur l'appareil.
import { lire, ecrire } from "./kv.js";

/** @typedef {"auto" | "jour" | "crepuscule"} ChoixTheme */

/** @type {ChoixTheme[]} */
export const CHOIX_THEME = ["auto", "jour", "crepuscule"];

/** @returns {boolean} vrai si la personne a masqué le bandeau « Installer l'appli » */
export function installationMasquee() { return lire("installationMasquee") === true; }
export function masquerInstallation() { ecrire("installationMasquee", true); }

/** @returns {ChoixTheme} */
export function choixTheme() {
  const v = lire("theme");
  return CHOIX_THEME.includes(v) ? v : "auto";
}

/** @param {ChoixTheme} v */
export function enregistrerTheme(v) {
  ecrire("theme", CHOIX_THEME.includes(v) ? v : "auto");
}

// ---------- Réglages de l'explorateur de nutriments ----------
/**
 * @typedef {Object} ReglagesExplorateur
 * @property {"portion" | "100g" | "100kcal"} base
 * @property {"toutes" | "vegetale" | "animale"} origine
 * @property {boolean} inclureACuire
 * @property {string} groupe "" pour tous les groupes d'aliments
 */

/** @type {ReglagesExplorateur} */
const REGLAGES_PAR_DEFAUT = { base: "portion", origine: "toutes", inclureACuire: false, groupe: "" };

/** @returns {ReglagesExplorateur} */
export function reglagesExplorateur() {
  const v = lire("explorateur") ?? {};
  return {
    base: ["portion", "100g", "100kcal"].includes(v.base) ? v.base : REGLAGES_PAR_DEFAUT.base,
    origine: ["toutes", "vegetale", "animale"].includes(v.origine) ? v.origine : REGLAGES_PAR_DEFAUT.origine,
    inclureACuire: v.inclureACuire === true,
    groupe: typeof v.groupe === "string" ? v.groupe : "",
  };
}

/** @param {ReglagesExplorateur} r */
export function enregistrerReglagesExplorateur(r) {
  ecrire("explorateur", r);
}
