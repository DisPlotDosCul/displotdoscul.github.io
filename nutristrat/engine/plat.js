// @ts-check
// Mon plat : les aliments choisis et leurs quantités, ce que l'ensemble apporte, et ce qu'il faut acheter.
// Fonctions pures : le stockage est dans storage/plat.js, l'affichage dans ui/vues/plat.js.
import { teneur, teneurColonne } from "./aliments.js";

/** @typedef {import("./aliments.js").Catalogue} Catalogue */
/** @typedef {import("./aliments.js").Aliment} Aliment */

/**
 * Un aliment du plat.
 * @typedef {Object} Element
 * @property {number} code code Ciqual
 * @property {number} g quantité en grammes, telle que l'aliment est décrit dans Ciqual (cuit ou cru)
 * @property {string} [nut] le nutriment pour lequel il a été choisi
 * @property {boolean} aiDeja la personne l'a déjà chez elle
 * @property {boolean} dansPanier coché dans la liste de courses
 */

/** Quantité maximale acceptée pour un aliment, en grammes. */
export const G_MAX = 5000;

/**
 * Nettoie un plat lu sur le téléphone : garde seulement des éléments valides, d'aliments qui existent, sans doublon.
 * @param {unknown} brut
 * @param {Set<number>} codes codes Ciqual connus
 * @param {Set<string>} nutriments identifiants de nutriments connus
 * @returns {Element[]}
 */
export function nettoyerPlat(brut, codes, nutriments) {
  if (!Array.isArray(brut)) return [];
  /** @type {Element[]} */
  const res = [];
  const vus = new Set();
  for (const x of brut) {
    if (!x || typeof x !== "object") continue;
    const code = Number(x.code), g = Number(x.g);
    if (!codes.has(code) || vus.has(code) || !(g > 0 && g <= G_MAX)) continue;
    vus.add(code);
    /** @type {Element} */
    const e = { code, g, aiDeja: x.aiDeja === true, dansPanier: x.dansPanier === true };
    if (typeof x.nut === "string" && nutriments.has(x.nut)) e.nut = x.nut;
    res.push(e);
  }
  return res;
}

/**
 * Total d'un nutriment dans le plat.
 * - `n` : somme des teneurs mesurées (traces et « moins de… » comptent pour 0) ;
 * - `inconnus` : aliments dont Ciqual ne connaît pas la teneur : le vrai total est alors « au moins n » ;
 * - `approches` : aliments à « traces » ou « moins de… » : le vrai total est un peu au-dessus de n ;
 * - `type` : "inconnu" si aucun aliment n'a de valeur.
 * @typedef {{ type: "mesure" | "inconnu", n: number, inconnus: number, approches: number }} Total
 */

/**
 * @param {Catalogue} cat
 * @param {{ code: number, g: number }[]} elements
 * @param {Map<number, Aliment>} parCode
 * @param {string} id nutriment
 * @param {string} [col] constituant à lire directement à la place du nutriment (limite de la vitamine A : rétinol)
 * @returns {Total}
 */
export function total(cat, elements, parCode, id, col) {
  let n = 0, inconnus = 0, approches = 0, connus = 0;
  for (const e of elements) {
    const al = parCode.get(e.code);
    if (!al) continue;
    const t = col ? teneurColonne(cat, al, col) : teneur(cat, al, id);
    if (t.type === "inconnu") { inconnus++; continue; }
    connus++;
    if (t.type === "mesure") n += (t.n * e.g) / 100;
    else approches++;
  }
  return { type: connus === 0 ? "inconnu" : "mesure", n, inconnus, approches };
}

/**
 * Le total du plat dépasse-t-il la limite de sécurité par jour du nutriment ?
 * Compté seulement sur les teneurs mesurées : c'est donc un minimum, l'alerte n'est jamais exagérée.
 * @param {Catalogue} cat
 * @param {{ code: number, g: number }[]} elements
 * @param {Map<number, Aliment>} parCode
 * @param {string} id
 * @returns {boolean}
 */
export function depasseLimitePlat(cat, elements, parCode, id) {
  const def = cat.nutriments[id];
  if (!def?.limite) return false;
  const t = total(cat, elements, parCode, id, def.limite.col);
  return t.type === "mesure" && t.n > def.limite.valeur;
}

/**
 * Les nutriments suivis : ceux pour lesquels les aliments ont été choisis, dans l'ordre du premier choix.
 * @param {{ nut?: string }[]} elements
 * @returns {string[]}
 */
export function nutrimentsSuivis(elements) {
  /** @type {string[]} */
  const res = [];
  for (const e of elements) if (e.nut && !res.includes(e.nut)) res.push(e.nut);
  return res;
}

/**
 * Ce qu'il faut acheter pour une quantité d'aliment : la forme sèche pour le riz, les pâtes, les lentilles et les
 * haricots choisis cuits (masse cuite ÷ rendement de cuisson), sinon l'aliment lui-même.
 * @param {Aliment} al
 * @param {number} g masse dans le plat
 * @param {{ regles: any[] }} achats data/achats.json
 * @returns {{ g: number, nom: string | null, rendement: number | null, detail?: string, source?: string }}
 */
export function aAcheter(al, g, achats) {
  for (const r of achats.regles) {
    if (new RegExp(r.motif, "iu").test(al.nom)) {
      if (!(r.rendement > 0)) throw new RangeError("aAcheter : rendement invalide pour " + r.motif);
      return { g: g / r.rendement, nom: r.achat, rendement: r.rendement, detail: r.detail, source: r.source };
    }
  }
  return { g, nom: null, rendement: null };
}
