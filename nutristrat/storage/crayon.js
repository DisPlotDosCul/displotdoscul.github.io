// @ts-check
// Notes du crayon à idées, gardées sur l'appareil, et ce que la tâche du soir en a fait.
import { lire, ecrire } from "./kv.js";
import { PREFIXE_NOTE } from "../platform/administratrice.js";

/**
 * @typedef {Object} Note
 * @property {string} id identifiant dans la collection partagée (« nutristrat_… »)
 * @property {string} t le texte
 * @property {string} d date de création (ISO)
 * @property {string} maj date de dernière modification (ISO)
 * @property {string} w où elle a été écrite (écran, thème, largeur)
 * @property {boolean} envoyee transmise à la tâche du soir
 */

/** @typedef {Record<string, { maj?: string, statut?: string }>} Suivi */

/** Ce que la tâche du soir peut répondre pour une note (voir outils/notes-claude-traitees.json). */
export const STATUTS = { fait: "faite ✓", deja_fait: "déjà faite ✓", question: "question posée", a_voir: "à voir ensemble", ignore: "mise de côté" };

/** @param {string} iso date de création @returns {string} identifiant de la note */
export function idNote(iso) { return PREFIXE_NOTE + iso.replace(/\D/g, ""); }

/**
 * @param {Note} n
 * @param {Suivi} suivi
 * @returns {string} le statut donné par la tâche, seulement si elle a vu la dernière version de la note
 */
export function statutNote(n, suivi) {
  const x = suivi[n.id];
  if (!x || typeof x.statut !== "string" || !(x.statut in STATUTS)) return "";
  return String(x.maj || "") >= n.maj ? x.statut : "";
}

/** @returns {{ notes: Note[], retraits: string[] }} */
export function chargerNotes() {
  const v = lire("crayon") ?? {};
  const notes = Array.isArray(v.notes) ? v.notes.filter((/** @type {any} */ n) => n && typeof n.t === "string" && typeof n.id === "string" && typeof n.maj === "string") : [];
  const retraits = Array.isArray(v.retraits) ? v.retraits.filter((/** @type {any} */ x) => typeof x === "string") : [];
  return { notes, retraits };
}

/** @param {{ notes: Note[], retraits: string[] }} etat */
export function garderNotes(etat) {
  ecrire("crayon", { notes: etat.notes.slice(-200), retraits: etat.retraits.slice(-200) });
}
