// @ts-check
// Profil de la personne, gardé sur l'appareil seulement : rien n'est envoyé.
import { lire, ecrire } from "./kv.js";
import { nettoyerProfil } from "../engine/profil.js";

/** @typedef {import("../engine/profil.js").Profil} Profil */

/** @returns {Profil} */
export function chargerProfil() { return nettoyerProfil(lire("profil")); }

/** @param {Profil} p */
export function garderProfil(p) { ecrire("profil", nettoyerProfil(p)); }

export function effacerProfil() { ecrire("profil", undefined); }
