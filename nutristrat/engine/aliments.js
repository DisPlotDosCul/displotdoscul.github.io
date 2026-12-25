// @ts-check
// Aliments de la table Ciqual 2025 (ANSES) : lecture des teneurs telles que Ciqual les donne, sans rien inventer.
// « - » (inconnu) reste inconnu, jamais 0 ; « traces » et « < x » restent à part, jamais classés comme des mesures.
// Fonctions pures : elles reçoivent les données déjà chargées (data/*.json) et ne touchent ni à la page ni au stockage.

/**
 * Une teneur pour 100 g de partie comestible, dans l'unité du nutriment.
 * - mesure : valeur mesurée ou calculée par Ciqual
 * - traces : présent, mais trop peu pour être chiffré
 * - max : moins de `n` (seuil de détection du laboratoire) ; `n` est une borne haute, pas une mesure
 * - inconnu : Ciqual n'a pas de valeur
 * @typedef {{ type: "mesure", n: number, confiance: string, col: string }
 *   | { type: "traces", confiance: string, col: string }
 *   | { type: "max", n: number, confiance: string, col: string }
 *   | { type: "inconnu", col: string }} Teneur
 */

/**
 * @typedef {Object} Portion
 * @property {number} g masse en grammes
 * @property {"officiel" | "estimé" | "provisoire"} statut
 * @property {string} [source] identifiant dans data/sources.json
 * @property {string} [detail]
 * @property {string} [mesure] mesure ménagère (« ≈ 1 cuillère à soupe »)
 */

/**
 * @typedef {Object} Aliment
 * @property {number} code code Ciqual
 * @property {string} nom
 * @property {string} famille
 * @property {string} groupe
 * @property {"vegetale" | "animale" | "autre"} origine
 * @property {Portion} portion
 * @property {boolean} petiteQuantite mangé en petite quantité (épices, herbes, condiments…)
 * @property {boolean} aCuire forme crue, sèche ou à reconstituer, avant préparation
 * @property {(number | string | null)[]} v valeurs brutes, dans l'ordre des constituants
 * @property {string} q codes de confiance, un caractère par constituant (« - » si aucun)
 */

/**
 * @typedef {Object} Catalogue
 * @property {Aliment[]} aliments
 * @property {Map<string, number>} index position de chaque constituant dans `v` et `q`
 * @property {Record<string, any>} nutriments définitions de data/nutriments.json
 */

/**
 * Lit une valeur brute de Ciqual telle que l'import l'a écrite : nombre, null (« - »), "t" (traces) ou "<x".
 * @param {number | string | null | undefined} brut
 * @returns {{ type: "mesure", n: number } | { type: "traces" } | { type: "max", n: number } | { type: "inconnu" }}
 */
export function lireValeur(brut) {
  if (brut === null || brut === undefined) return { type: "inconnu" };
  if (typeof brut === "number") {
    if (!Number.isFinite(brut) || brut < 0) throw new RangeError("lireValeur : teneur invalide " + brut);
    return { type: "mesure", n: brut };
  }
  if (brut === "t") return { type: "traces" };
  const m = /^<\s*(\d+(?:\.\d+)?)$/.exec(brut);
  if (m) return { type: "max", n: Number(m[1]) };
  throw new RangeError("lireValeur : valeur inattendue « " + brut + " »");
}

/**
 * Applique les règles « par_nom » de data/familles.json : pour chaque propriété, la première règle qui correspond
 * (motif sur le nom, et famille si la règle en donne) et qui fournit cette propriété l'emporte.
 * @param {string} nom
 * @param {string} famille
 * @param {any[]} regles
 * @returns {Record<string, any>}
 */
export function proprietesParNom(nom, famille, regles) {
  /** @type {Record<string, any>} */
  const res = {};
  for (const r of regles) {
    if (r.familles && !r.familles.includes(famille)) continue;
    if (!new RegExp(r.motif, "iu").test(nom)) continue;
    for (const [k, val] of Object.entries(r)) {
      if (k === "motif" || k === "familles") continue;
      if (!(k in res)) res[k] = val;
    }
  }
  return res;
}

/**
 * Construit le catalogue des aliments à partir des fichiers de données.
 * @param {{ constituants: string[], aliments: { c: number, n: string, f: string, v: any[], q: string }[] }} table data/aliments.json
 * @param {{ familles: Record<string, any>, par_nom: any[] }} familles data/familles.json
 * @param {{ nutriments: Record<string, any> }} nutriments data/nutriments.json
 * @returns {Catalogue}
 */
export function construireCatalogue(table, familles, nutriments) {
  const index = new Map(table.constituants.map((id, i) => [id, i]));
  /** @type {Aliment[]} */
  const aliments = [];
  for (const a of table.aliments) {
    const fam = familles.familles[a.f];
    if (!fam) throw new Error("construireCatalogue : famille inconnue « " + a.f + " » pour " + a.n);
    if (a.v.length !== table.constituants.length || a.q.length !== table.constituants.length)
      throw new Error("construireCatalogue : nombre de valeurs incorrect pour " + a.n);
    const p = proprietesParNom(a.n, a.f, familles.par_nom);
    if (p.exclure) continue;
    /** @type {Portion} */
    const portion = { g: fam.g, statut: fam.statut };
    if (fam.source) portion.source = fam.source;
    if (fam.detail) portion.detail = fam.detail;
    if (fam.mesure) portion.mesure = fam.mesure;
    if (p.g !== undefined) {
      // Une portion propre à l'aliment remplace toute la portion de la famille, source comprise.
      portion.g = p.g;
      portion.statut = p.statut ?? "provisoire";
      delete portion.source; delete portion.detail; delete portion.mesure;
      if (p.source) portion.source = p.source;
      if (p.detail) portion.detail = p.detail;
    }
    if (p.mesure) portion.mesure = p.mesure;
    if (p.mesure === null) delete portion.mesure;
    aliments.push({
      code: a.c,
      nom: a.n,
      famille: a.f,
      groupe: fam.groupe,
      origine: p.origine ?? fam.origine,
      portion,
      petiteQuantite: p.petite_quantite ?? fam.petite_quantite ?? false,
      aCuire: p.a_cuire ?? fam.a_cuire ?? false,
      v: a.v,
      q: a.q,
    });
  }
  return { aliments, index, nutriments: nutriments.nutriments };
}

/**
 * Teneur brute d'un constituant de Ciqual pour 100 g.
 * @param {Catalogue} cat
 * @param {Aliment} al
 * @param {string} col identifiant du constituant (data/aliments.json)
 * @returns {Teneur}
 */
export function teneurColonne(cat, al, col) {
  const i = cat.index.get(col);
  if (i === undefined) throw new Error("teneurColonne : constituant inconnu « " + col + " »");
  const v = lireValeur(al.v[i]);
  const confiance = al.q[i] === "-" ? "" : al.q[i];
  if (v.type === "inconnu") return { type: "inconnu", col };
  if (v.type === "traces") return { type: "traces", confiance, col };
  return { type: v.type, n: v.n, confiance, col };
}

/** Ordre des codes de confiance de Ciqual, du meilleur au moins bon ; une somme prend le moins bon. */
const ORDRE_CONFIANCE = "ABCD";

/**
 * @param {string[]} codes
 * @returns {string}
 */
function moinsBon(codes) {
  let pire = -1;
  for (const c of codes) pire = Math.max(pire, ORDRE_CONFIANCE.indexOf(c));
  return pire < 0 ? "" : ORDRE_CONFIANCE[pire];
}

/**
 * Teneur d'un nutriment de l'explorateur pour 100 g, selon sa définition dans data/nutriments.json :
 * - `col` : le constituant de Ciqual ; si sa teneur est inconnue et qu'un `repli` existe, on prend le repli
 *   (ex. vitamine E : alpha-tocophérol, sinon vitamine E totale) ;
 * - `somme` : addition de plusieurs constituants (EPA + DHA). Une seule partie inconnue rend la somme inconnue ;
 *   des parties « < x » donnent une borne haute ; des traces comptent pour 0 à côté d'une mesure ;
 * - `facteur` : conversion d'unité (g → mg = 1000).
 * @param {Catalogue} cat
 * @param {Aliment} al
 * @param {string} id identifiant du nutriment
 * @returns {Teneur}
 */
export function teneur(cat, al, id) {
  const def = cat.nutriments[id];
  if (!def) throw new Error("teneur : nutriment inconnu « " + id + " »");
  const facteur = def.facteur ?? 1;
  /** @type {Teneur} */
  let t;
  if (def.somme) {
    const parts = def.somme.map((/** @type {string} */ c) => teneurColonne(cat, al, c));
    const col = def.somme.join("+");
    if (parts.some((/** @type {Teneur} */ p) => p.type === "inconnu")) t = { type: "inconnu", col };
    else {
      const confiance = moinsBon(parts.map((/** @type {any} */ p) => p.confiance));
      const chiffrees = parts.filter((/** @type {Teneur} */ p) => p.type === "mesure" || p.type === "max");
      if (chiffrees.length === 0) t = { type: "traces", confiance, col };
      else {
        const n = chiffrees.reduce((/** @type {number} */ s, /** @type {any} */ p) => s + p.n, 0);
        const borne = parts.some((/** @type {Teneur} */ p) => p.type === "max");
        t = borne ? { type: "max", n, confiance, col } : { type: "mesure", n, confiance, col };
      }
    }
  } else {
    t = teneurColonne(cat, al, def.col);
    if (t.type === "inconnu" && def.repli) t = teneurColonne(cat, al, def.repli);
  }
  if ((t.type === "mesure" || t.type === "max") && facteur !== 1) t = { ...t, n: t.n * facteur };
  return t;
}
