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
