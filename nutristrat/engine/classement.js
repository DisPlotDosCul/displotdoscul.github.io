// @ts-check
// Classement des aliments selon un nutriment choisi.
// Par défaut, par portion réaliste : c'est la base la plus proche de ce qu'on mange vraiment (rapport de recherche
// du 25/12/2026). Pour 100 g et pour 100 kcal sont proposés en bascule, avec leurs pièges affichés.
import { teneur, teneurColonne } from "./aliments.js";
import { arrondir } from "./nombres.js";

/** @typedef {import("./aliments.js").Aliment} Aliment */
/** @typedef {import("./aliments.js").Catalogue} Catalogue */
/** @typedef {import("./aliments.js").Teneur} Teneur */
/** @typedef {"portion" | "100g" | "100kcal"} Base */

/** @type {Base[]} */
export const BASES = ["portion", "100g", "100kcal"];

/**
 * Sous ce nombre de kcal pour 100 g (eaux, thé, café…), la vue « pour 100 kcal » n'a pas de sens :
 * il faudrait boire plus d'un litre. Ces aliments sont retirés de cette vue, et comptés.
 */
export const KCAL_MIN_POUR_100 = 10;

/** Seuils des repères, appliqués au pourcentage affiché (arrondi à 5 %) : jamais de badge qui contredit le chiffre. */
export const NIVEAUX = Object.freeze({ bon: 15, eleve: 30 });

/**
 * La référence d'un nutriment pour calculer un pourcentage : son repère ANSES, ou sa limite par jour
 * pour les nutriments à limiter (sodium, sel). Aucun pourcentage si aucune des deux n'existe.
 * @param {any} def définition du nutriment (data/nutriments.json)
 * @returns {{ valeur: number, sorte: "repere" | "limite" } | null}
 */
export function reference(def) {
  if (def.limiter) return def.limite ? { valeur: def.limite.valeur, sorte: "limite" } : null;
  return def.repere ? { valeur: def.repere.valeur, sorte: "repere" } : null;
}

/**
 * Pourcentage arrondi à 5 %, comme il sera affiché. 0 veut dire « moins de 5 % ».
 * @param {number} p pourcentage en pleine précision
 * @returns {number}
 */
export function pourcentArrondi(p) {
  if (!Number.isFinite(p) || p < 0) throw new RangeError("pourcentArrondi : pourcentage positif attendu, reçu " + p);
  return arrondir(p / 5, 0) * 5;
}

/**
 * @param {number} p pourcentage en pleine précision
 * @returns {"eleve" | "bon" | null}
 */
export function niveau(p) {
  const r = pourcentArrondi(p);
  if (r >= NIVEAUX.eleve) return "eleve";
  if (r >= NIVEAUX.bon) return "bon";
  return null;
}

/**
 * Normalise un texte pour la recherche : sans accents, sans majuscules, « œ » lu « oe ».
 * @param {string} s
 * @returns {string}
 */
export function normaliser(s) {
  return s.toLowerCase().replace(/œ/g, "oe").replace(/æ/g, "ae").normalize("NFD").replace(/\p{M}/gu, "");
}

/**
 * Masse d'aliment (g) qui correspond à la base choisie, ou null si on ne peut pas la calculer.
 * @param {Catalogue} cat
 * @param {Aliment} al
 * @param {Base} base
 * @param {Record<number, number>} [portions] portions choisies par la personne, par code Ciqual
 * @returns {number | null}
 */
export function massePourBase(cat, al, base, portions) {
  if (base === "100g") return 100;
  if (base === "portion") return portions?.[al.code] ?? al.portion.g;
  const kcal = teneurColonne(cat, al, "energie_kcal");
  if (kcal.type !== "mesure" || kcal.n < KCAL_MIN_POUR_100) return null;
  return (100 / kcal.n) * 100;
}

/**
 * @typedef {Object} Ligne
 * @property {Aliment} aliment
 * @property {Teneur} teneur teneur pour 100 g
 * @property {number | null} masse masse d'aliment pour la base (g)
 * @property {number | null} quantite quantité de nutriment dans cette masse (mesures seulement ; borne haute pour « < x »)
 * @property {number | null} pourcent part de la référence, en pleine précision
 * @property {"eleve" | "bon" | null} niveau seulement par portion, et seulement pour un repère (pas pour une limite)
 * @property {boolean} depasseLimite la portion dépasse à elle seule la limite de sécurité par jour
 */

/**
 * @typedef {Object} Options
 * @property {Base} [base="portion"]
 * @property {string[]} [groupes] groupes d'aliments à garder (tous si vide)
 * @property {"toutes" | "vegetale" | "animale"} [origine="toutes"]
 * @property {boolean} [inclureACuire=false] garder les formes crues, sèches ou à reconstituer, avant préparation
 * @property {string} [texte] recherche dans le nom
 * @property {Record<number, number>} [portions] portions choisies par la personne
 * @property {(al: Aliment) => boolean} [garder] exclusions de la personne (aliments retirés, régime, allergènes)
 */

/**
 * @typedef {Object} Classement
 * @property {string} id
 * @property {any} def
 * @property {{ valeur: number, sorte: "repere" | "limite" } | null} reference
 * @property {Base} base
 * @property {Ligne[]} mesures aliments chiffrés, du plus riche au moins riche pour la base choisie
 * @property {Ligne[]} approchees « traces » et « moins de x », jamais classés comme des mesures (ordre alphabétique)
 * @property {number} inconnus aliments sans valeur dans Ciqual pour ce nutriment
 * @property {number} sansEnergie aliments retirés de la vue « pour 100 kcal » (énergie inconnue ou trop faible)
 * @property {number} total aliments qui passent les filtres
 * @property {number} exclus aliments retirés par les exclusions de la personne (comptés avant la recherche par nom)
 */

/**
 * La quantité d'un constituant dans une masse d'aliment dépasse-t-elle la limite de sécurité par jour du nutriment ?
 * La limite peut viser un autre constituant (vitamine A : le rétinol seulement).
 * @param {Catalogue} cat
 * @param {Aliment} al
 * @param {any} def
 * @param {string} id
 * @param {number} masse
 * @returns {boolean}
 */
export function depasseLimite(cat, al, def, id, masse) {
  if (!def.limite) return false;
  const t = def.limite.col ? teneurColonne(cat, al, def.limite.col) : teneur(cat, al, id);
  if (t.type !== "mesure") return false;
  return (t.n * masse) / 100 > def.limite.valeur;
}

/**
 * Classe les aliments selon un nutriment.
 * @param {Catalogue} cat
 * @param {string} id identifiant du nutriment (data/nutriments.json)
 * @param {Options} [options]
 * @returns {Classement}
 */
export function classer(cat, id, options = {}) {
  const def = cat.nutriments[id];
  if (!def) throw new Error("classer : nutriment inconnu « " + id + " »");
  const base = options.base ?? "portion";
  if (!BASES.includes(base)) throw new Error("classer : base inconnue « " + base + " »");
  const ref = reference(def);
  const groupes = options.groupes?.length ? new Set(options.groupes) : null;
  const origine = options.origine ?? "toutes";
  const texte = options.texte ? normaliser(options.texte.trim()) : "";
  const mots = texte ? texte.split(/\s+/) : [];

  /** @type {Ligne[]} */
  const mesures = [];
  /** @type {Ligne[]} */
  const approchees = [];
  let inconnus = 0, sansEnergie = 0, total = 0, exclus = 0;

  for (const al of cat.aliments) {
    if (groupes && !groupes.has(al.groupe)) continue;
    if (origine !== "toutes" && al.origine !== origine) continue;
    if (al.aCuire && !options.inclureACuire) continue;
    if (options.garder && !options.garder(al)) { exclus++; continue; }
    if (mots.length) {
      const nom = normaliser(al.nom);
      if (!mots.every((m) => nom.includes(m))) continue;
    }
    total++;
    const t = teneur(cat, al, id);
    if (t.type === "inconnu") { inconnus++; continue; }
    const masse = massePourBase(cat, al, base, options.portions);
    if (masse === null) { sansEnergie++; continue; }
    if (t.type === "traces") {
      approchees.push({ aliment: al, teneur: t, masse, quantite: null, pourcent: null, niveau: null, depasseLimite: false });
      continue;
    }
    const quantite = (t.n * masse) / 100;
    if (t.type === "max") {
      approchees.push({ aliment: al, teneur: t, masse, quantite, pourcent: null, niveau: null, depasseLimite: false });
      continue;
    }
    const pourcent = ref ? (quantite / ref.valeur) * 100 : null;
    mesures.push({
      aliment: al,
      teneur: t,
      masse,
      quantite,
      pourcent,
      niveau: base === "portion" && ref?.sorte === "repere" && pourcent !== null ? niveau(pourcent) : null,
      depasseLimite: base === "portion" ? depasseLimite(cat, al, def, id, masse) : false,
    });
  }
  mesures.sort((a, b) => /** @type {number} */ (b.quantite) - /** @type {number} */ (a.quantite) || a.aliment.nom.localeCompare(b.aliment.nom, "fr"));
  approchees.sort((a, b) => a.aliment.nom.localeCompare(b.aliment.nom, "fr"));
  return { id, def, reference: ref, base, mesures, approchees, inconnus, sansEnergie, total, exclus };
}

/**
 * Combien d'aliments ont une valeur connue (mesure, traces ou « < x ») pour chaque nutriment, tous aliments
 * confondus, formes crues comprises. Sert à prévenir quand un nutriment est peu renseigné (vitamine K2, iode…).
 * @param {Catalogue} cat
 * @param {string} id
 * @returns {{ connus: number, total: number }}
 */
export function couverture(cat, id) {
  let connus = 0;
  for (const al of cat.aliments) if (teneur(cat, al, id).type !== "inconnu") connus++;
  return { connus, total: cat.aliments.length };
}
