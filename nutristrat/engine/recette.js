// @ts-check
// Générateur de recettes : à partir de « Mon plat » (aliments et quantités choisis pour leurs nutriments), d'un temps
// limite et du placard de la personne, propose jusqu'à trois recettes (bol, poêlée, plaque au four, velouté, salade…).
// Tout est calculé par des règles écrites et sourcées (data/cuisine.json, data/retention.json, data/sources.json),
// sans tirage au hasard : les mêmes choix donnent toujours les mêmes recettes.
// Fonctions pures : elles reçoivent les données déjà chargées et ne touchent ni à la page ni au stockage.
import { teneur } from "./aliments.js";
import { aAcheter } from "./plat.js";

/** @typedef {import("./aliments.js").Aliment} Aliment */
/** @typedef {import("./aliments.js").Catalogue} Catalogue */

// ---------------------------------------------------------------------------------------------------------------
// Repères chiffrés, avec leur origine (voir le rapport « Science du goût et cuisson », règles 12 à 20).

/** Sel par plat principal, sel des ingrédients compris (choix d'après le repère OMS de 5 g par jour). */
export const BUDGET_SEL_G = 1.5;
/** Grammes de sel dans une cuillère à café : 2 330 mg de sodium (ACL 2023) × 2,5 (OMS : 1 g de sel = 400 mg). */
export const SEL_G_PAR_CAC = (2330 * 2.5) / 1000;
/** Jus de citron ou vinaigre en finition : environ 1 mL pour 100 g de plat (calcul d'après Hara 2023). */
export const ACIDE_ML_POUR_100G = 1;
/** Une cuillère à café d'huile pèse environ 4,5 g (calcul) ; 3 g suffisent pour les caroténoïdes (Goltz 2012). */
export const HUILE_G_PAR_CAC = 4.5;
/** Matière grasse minimale avec des légumes orange, rouges ou vert foncé (Goltz 2012). */
export const GRAS_MIN_CAROTENOIDES_G = 3;
/** Nombre de personnes proposé au plus. */
export const PERSONNES_MAX = 8;
/** Moutarde en poudre sur un chou cuit : 1 g pour 200 g (Okunade 2018). */
export const MOUTARDE_G_POUR_200G = 1;
/** Repos de l'ail écrasé avant la chaleur, en minutes (Linus Pauling Institute). */
export const REPOS_AIL_MIN = 10;
/** Légumes amers à partir de cette part du plat : au moins deux leviers contre l'amertume (d'après Sharafi 2013). */
export const PART_AMERE = 0.25;
/** Temps proposés à la personne, en minutes (null : pas de limite). */
export const TEMPS_PROPOSES = [15, 30, 45, 60, null];

/** Minutes pour assembler et assaisonner à la fin (estimation). */
const ASSEMBLAGE_MIN = 2;
/** Minutes de préparation active par ingrédient à couper (estimation, affichée comme telle). */
const DECOUPE_MIN = 2;
/** Minutes pour préchauffer le four ou faire bouillir l'eau (estimation, pendant ce temps on prépare le reste). */
const PRECHAUFFAGE_MIN = 10;
const EBULLITION_MIN = 8;

// ---------------------------------------------------------------------------------------------------------------
// Ce que le générateur sait de chaque aliment.

/**
 * @typedef {Object} Traits
 * @property {string} role legume, feculent, legumineuse, proteine, laitier, fruit, oleagineux, graisse, aromate, sucre, boisson, autre
 * @property {string} type sous-type (riz, lentille, feuille, racine, volaille…)
 * @property {string} etat état décrit par Ciqual : cru, sec, surgele, conserve, pret, pret_chaud, cuit, bouilli, vapeur, four, poele, frit, etouffee, dur, poche, coque
 * @property {"feuilles" | "racines" | "autres"} retention famille de légumes pour la table de rétention
 * @property {boolean} cruOk se mange cru
 * @property {boolean} crucifere famille du chou (myrosinase)
 * @property {boolean} amer
 * @property {boolean} carotenoide légume ou fruit orange, rouge ou vert foncé
 * @property {boolean} cremeux
 * @property {boolean} petit mangé en petite quantité
 * @property {boolean} acide jus d'agrume
 * @property {boolean} affine fromage affiné
 * @property {boolean} grille déjà grillé
 * @property {string} [couleur]
 * @property {"glutamate" | "nucleotide" | "les_deux"} [umami]
 * @property {"rapide" | "four" | "long"} [piece] morceau de viande : à poêler, à rôtir, ou à mijoter longtemps
 * @property {string} nom nom court, pour les phrases
 */

/**
 * Nom court d'un aliment pour les phrases : la partie avant la première virgule, sans parenthèse ni « ou … ».
 * @param {string} nom
 * @returns {string}
 */
export function nomCourt(nom) {
  const parties = nom.replace(/\s*\(.*?\)\s*/g, " ").split(",").map((x) => x.trim());
  let s = parties[0].split(/ ou /)[0].trim();
  const partie = parties[1] ? /^(graine|filet|escalope|haut de cuisse|cuisse|pilon|aile|magret|poitrine|côtelette|côte|gigot|épaule|steak haché|steak|entrecôte|faux-filet|rumsteck|onglet|bavette|jarret|noix|carré|selle|zeste|blanc|jaune)\b/u.exec(parties[1]) : null;
  if (partie) {
    const quoi = partie[1] === "graine" ? "graines" : partie[1];
    const de = /^[aeiouyéèêœhAEIOUYÉŒ]/u.test(s) ? "d'" : "de ";
    s = `${quoi} ${de}${s.charAt(0).toLowerCase() + s.slice(1)}`;
  }
  s = s.replace(/oeuf/giu, (m) => (m[0] === "O" ? "Œuf" : "œuf")).replace(/boeuf/giu, (m) => (m[0] === "B" ? "Bœuf" : "bœuf"));
  return s.charAt(0).toLowerCase() + s.slice(1);
}

/**
 * Applique les règles « par_nom » de data/cuisine.json : pour chaque propriété, la première règle qui correspond l'emporte.
 * @param {Aliment} al
 * @param {any} cuisine
 * @returns {Traits}
 */
export function decrire(al, cuisine) {
  /** @type {Record<string, any>} */
  const p = {};
  for (const r of cuisine.par_nom) {
    if (r.familles && !r.familles.includes(al.famille)) continue;
    if (!new RegExp(r.motif, "iu").test(al.nom)) continue;
    for (const [k, v] of Object.entries(r)) if (k !== "motif" && k !== "familles" && !(k in p)) p[k] = v;
  }
  const fam = cuisine.familles[al.famille] ?? { role: "autre" };
  let etat = p.etat;
  if (!etat) {
    // Familles dont l'état est sûr (« crues », « sèches ») : l'état vient de la famille, pas du nom.
    if (["cereales-crues", "legumineuses-seches"].includes(al.famille)) etat = "sec";
    else if (["viandes-crues", "poissons-crus", "fruits-de-mer-crus"].includes(al.famille)) etat = "cru";
    else {
      for (const r of cuisine.etats) if (new RegExp(r.motif, "iu").test(al.nom)) { etat = r.etat; break; }
      etat = etat ?? fam.etat ?? "cru";
    }
  }
  const val = (/** @type {string} */ k, /** @type {any} */ def) => (k in p ? p[k] : k in fam ? fam[k] : def);
  return {
    role: val("role", "autre"),
    type: val("type", ""),
    etat,
    retention: val("retention", "autres"),
    cruOk: val("cru_ok", false) === true,
    crucifere: val("crucifere", false) === true,
    amer: val("amer", false) === true,
    carotenoide: val("carotenoide", false) === true,
    cremeux: val("cremeux", false) === true,
    petit: val("petit", false) === true || al.petiteQuantite,
    acide: val("acide", false) === true,
    affine: val("affine", false) === true,
    grille: val("grille", false) === true,
    couleur: val("couleur", undefined),
    umami: val("umami", undefined),
    piece: val("piece", undefined),
    nom: nomCourt(al.nom),
  };
}

/**
 * Temps d'une technique pour un aliment, d'après data/cuisine.json (première règle qui correspond).
 * Une règle sans `source` donne un temps indicatif : la recette le dit, avec le signe à surveiller.
 * @param {any} cuisine
 * @param {string} technique
 * @param {string} nom nom Ciqual
 * @param {string} type
 * @returns {{ minutes: [number, number], source?: string, note?: string, micro_ondes?: [number, number], eau?: string, trempage?: boolean }}
 */
export function regleTemps(cuisine, technique, nom, type) {
  const regles = cuisine.temps[technique];
  if (!regles) throw new RangeError("regleTemps : technique inconnue " + technique);
  for (const r of regles) {
    if (r.motif && !new RegExp(r.motif, "iu").test(nom)) continue;
    if (r.types && !r.types.includes(type)) continue;
    return r;
  }
  throw new RangeError("regleTemps : aucune règle par défaut pour " + technique);
}

// ---------------------------------------------------------------------------------------------------------------
// Pertes à la cuisson (méthode EuroFIR : facteur par ingrédient, plafonné à 1, égal à 1 sans chauffage
// ou quand Ciqual décrit déjà l'aliment dans l'état obtenu).

/** Ligne de la table USDA selon la technique et la famille de légume. */
const LIGNES_LEGUMES = {
  //            feuilles racines autres
  vapeur:     ["3015", "3464", "3784"], // pas de ligne « vapeur » pour les feuilles : « sautées » est la plus proche
  eau:        ["3004", "3454", "3774"],
  mijoter:    ["3006", "3456", "3776"],
  four:       ["3001", "3451", "3771"],
  poele:      ["3015", "3465", "3785"],
  tomber:     ["3015", "3465", "3785"],
  rechauffer: ["3018", "3468", "3788"],
  surgele:    ["3019", "3469", "3789"],
};

/**
 * Ligne de rétention USDA pour un ingrédient chauffé dans la recette.
 * - "1" : pas de perte à compter (servi cru, ou cuit pour obtenir exactement l'état décrit par Ciqual) ;
 * - un code : la ligne de data/retention.json ;
 * - null : aucune ligne publiée pour ce cas, la perte n'est pas chiffrée (la recette le dit).
 * @param {string} technique
 * @param {Traits} t
 * @param {number} lipides grammes pour 100 g (poisson maigre ou gras)
 * @param {boolean} etatCiqual la cuisson produit l'état que décrit Ciqual
 * @returns {string | null}
 */
export function ligneRetention(technique, t, lipides, etatCiqual) {
  if (technique === "cru" || technique === "pret" || etatCiqual) return "1";
  const col = t.retention === "feuilles" ? 0 : t.retention === "racines" ? 1 : 2;
  if (t.role === "legume" || (t.role === "feculent" && (t.type === "pomme_de_terre" || t.type === "patate_douce"))) {
    const tech = t.etat === "surgele" && technique !== "rechauffer" ? "surgele" : technique;
    const l = /** @type {Record<string, string[]>} */ (LIGNES_LEGUMES)[tech];
    if (!l) return null;
    return t.role === "feculent" ? l[1] : l[col];
  }
  if (t.role === "legumineuse") {
    if (technique === "rechauffer") return "0550";
    return null; // les durées de cuisson des légumineuses sèches sont traitées par ligneLegumineuse
  }
  if (t.role === "feculent") {
    if (technique === "rechauffer") return t.type.startsWith("riz") ? "0434" : t.type === "pates" ? "0385" : null;
    if (technique === "cuire") return t.type.startsWith("riz") ? "0432" : t.type === "pates" ? "0381" : t.type === "avoine" ? "0358" : null;
    return null;
  }
  if (t.role === "proteine") {
    if (t.type === "oeuf") return { dur: "0105", brouille: "0103", poche: "0107", four: "0101", rechauffer: "0109" }[technique] ?? null;
    if (t.type === "poisson") {
      const gras = lipides > 5;
      return {
        poele: gras ? "2459" : "2309", four: gras ? "2451" : "2301", poche: gras ? "2551" : "2401", rechauffer: "2554",
      }[technique] ?? null;
    }
    if (t.type === "fruits_de_mer") return { poele: "2755", poche: "2761", vapeur: "2770" }[technique] ?? null;
    if (t.type === "volaille") return /\bpoulet|\bpoule\b/u.test(t.nom)
      ? ({ poele: "0803", four: "0805", poche: "0856", rechauffer: "0864" }[technique] ?? null)
      : /\bdinde/u.test(t.nom) ? ({ four: "1805", rechauffer: "1860" }[technique] ?? null) : null;
    if (t.type === "boeuf") return { poele: "0604", four: "0601", rechauffer: "0770" }[technique] ?? null;
    if (t.type === "hache") return /\bbœuf/u.test(t.nom) ? ({ poele: "0603", rechauffer: "0770" }[technique] ?? null) : null;
    if (t.type === "porc") return { poele: "1252", four: "1254", rechauffer: "1407" }[technique] ?? null;
    if (t.type === "agneau") return { four: "1004", rechauffer: "1074" }[technique] ?? null;
    return null;
  }
  return null;
}

/**
 * Ligne de rétention d'une légumineuse sèche, selon la durée de cuisson et le sort de l'eau (table USDA).
 * @param {number} minutesMax
 * @param {boolean} eauConsommee
 * @returns {string}
 */
export function ligneLegumineuse(minutesMax, eauConsommee) {
  if (minutesMax <= 20) return eauConsommee ? "0502" : "0501";
  if (minutesMax <= 75) return eauConsommee ? "0522" : "0521";
  return eauConsommee ? "0542" : "0541";
}

/**
 * Facteur de rétention d'un nutriment pour une ligne : 1 sans perte, un nombre de 0 à 1, ou null si inconnu.
 * @param {any} retention data/retention.json
 * @param {string | null} ligne
 * @param {string} id nutriment
 * @param {any} def définition du nutriment (pour sa colonne Ciqual)
 * @returns {number | null}
 */
export function facteur(retention, ligne, id, def) {
  if (ligne === "1") return 1;
  if (ligne === null) return null;
  const l = retention.lignes[ligne];
  if (!l) throw new RangeError("facteur : ligne de rétention inconnue " + ligne);
  // Les folates de Ciqual (équivalents) et la vitamine A (équivalents rétinol) suivent les colonnes USDA du même nom.
  const cle = id === "vit_b9" ? "vit_b9" : id === "vit_a" ? "vit_a" : (def?.col ?? id);
  const i = retention.colonnes.indexOf(cle === "vit_b9_dfe" ? "vit_b9" : cle);
  if (i < 0) return null;
  return Math.min(1, l.pourcent[i] / 100);
}

// ---------------------------------------------------------------------------------------------------------------
// Ingrédients de la recette.

/**
 * @typedef {Object} Ingredient
 * @property {number} code code Ciqual
 * @property {number} g quantité, dans l'état décrit par Ciqual
 * @property {string} nom nom court
 * @property {Traits} t
 * @property {"plat" | "placard" | "facultatif"} origine
 * @property {string} [placard] identifiant dans le placard
 * @property {string} technique cru, pret, vapeur, eau, mijoter, four, poele, tomber, rechauffer, cuire, griller, dur, brouille, poche, deja_cuit, rehydrater, paquet
 * @property {string | null} ligne ligne de rétention ("1", code USDA ou null)
 * @property {string} [quantite] quantité à afficher (« 1 cuillère à café »)
 * @property {string} [achat] précision pour l'achat (« ≈ 50 g sec »)
 * @property {string} [usage] base, gras, acide, finition, cuisson, umami, croquant, sel, poivre, moutarde
 */

/**
 * @typedef {Object} Etape
 * @property {number} debut minute de début, depuis le début de la recette
 * @property {string} texte
 * @property {[number, number]} [minutes] durée de cuisson, pour un minuteur
 * @property {string} [source]
 * @property {string} [note]
 */

/** @typedef {{ texte: string, source?: string }} Explication */

/**
 * @typedef {Object} Recette
 * @property {string} id
 * @property {string} format
 * @property {string} formatNom
 * @property {string} modele
 * @property {string} modeleNom
 * @property {string} titre
 * @property {number} total minutes, du début au service (estimation)
 * @property {number} actif minutes de travail actif (estimation)
 * @property {number} depasse minutes au-delà du temps limite (0 si la recette tient)
 * @property {Ingredient[]} ingredients
 * @property {Etape[]} etapes
 * @property {Explication[]} gout
 * @property {Explication[]} nutriments
 * @property {Explication[]} securite
 * @property {string[]} avertissements
 * @property {string[]} aCote à boire ou à manger à côté (boissons, dessert)
 * @property {{ ajoute: number, ingredients: number, inconnu: boolean }} sel grammes, pour tout le plat
 * @property {number} personnes nombre de personnes : les quantités sont pour tout le plat, les apports pour une part
 * @property {number} [score] intérêt du format pour ce plat (pour classer les recettes)
 */

/**
 * @typedef {Object} Entree
 * @property {{ code: number, g: number, nut?: string }[]} elements Mon plat
 * @property {Catalogue} cat
 * @property {Map<number, Aliment>} parCode
 * @property {any} cuisine data/cuisine.json
 * @property {any} retention data/retention.json
 * @property {any} achats data/achats.json
 * @property {number | null} minutes temps limite (null : pas de limite)
 * @property {Set<string>} placard identifiants cochés dans le placard
 * @property {boolean} four la personne a un four
 * @property {number} [personnes] nombre de personnes (1 par défaut) : le plat de l'explorateur est la part d'une personne
 */

const FORMATS = /** @type {const} */ ({
  bol: "Bol",
  poelee: "Poêlée",
  plaque: "Plaque au four",
  veloute: "Velouté",
  salade: "Salade",
  sucre: "Bol sucré",
});

/**
 * Teneur mesurée pour 100 g, ou 0 si Ciqual ne la chiffre pas (traces, inconnue).
 * @param {Catalogue} cat
 * @param {Aliment} al
 * @param {string} id
 */
function mesure(cat, al, id) {
  const t = teneur(cat, al, id);
  return t.type === "mesure" ? t.n : 0;
}

/**
 * Les aliments du plat, décrits, et ce qui ne va pas dans une recette.
 * @param {Entree} e
 */
function preparerPlat(e) {
  /** @type {{ al: Aliment, g: number, t: Traits, nut?: string }[]} */
  const items = [];
  /** @type {string[]} */
  const aCote = [];
  /** @type {string[]} */
  const ignores = [];
  for (const el of e.elements) {
    const al = e.parCode.get(el.code);
    if (!al) continue;
    const t = decrire(al, e.cuisine);
    if (t.role === "boisson") { aCote.push(`${al.nom} (${Math.round(el.g)} g), à boire avec le repas`); continue; }
    if (t.role === "autre" || t.type === "poudre") { ignores.push(al.nom); continue; }
    items.push({ al, g: el.g, t, nut: el.nut });
  }
  return { items, aCote, ignores };
}

/** Le plat est-il sucré (fruits, laitages, oléagineux, flocons, chocolat) ? @param {{ t: Traits }[]} items */
function platSucre(items) {
  return items.length > 0 && items.every(({ t }) =>
    t.role === "fruit" && t.type !== "agrume" || t.role === "sucre" || t.role === "oleagineux" ||
    (t.role === "laitier" && ["yaourt", "lait", "fromage_frais", "dessert_lacte", "creme"].includes(t.type)) ||
    (t.role === "feculent" && (t.type === "avoine" || t.type === "pain")) ||
    (t.role === "aromate" && t.type === "epice"));
}

/**
 * Les cuisines possibles pour ce plat, avec leur intérêt.
 * @param {{ al: Aliment, g: number, t: Traits }[]} items
 * @param {Entree} e
 * @returns {{ format: keyof typeof FORMATS, score: number }[]}
 */
function formatsPossibles(items, e) {
  if (platSucre(items)) return [{ format: "sucre", score: 10 }];
  const legumes = items.filter(({ t }) => t.role === "legume" && t.type !== "aromatique" && !t.petit);
  const crus = legumes.filter(({ t }) => t.cruOk && ["cru", "pret"].includes(t.etat));
  const rotissables = legumes.filter(({ al, t }) => t.type !== "feuille" && (!t.cruOk || /^(Carotte|Courge|Potiron|Potimarron|Patate|Betterave|Brocoli|Chou|Poivron|Courgette|Aubergine|Fenouil|Champignon|Panais|Tomate|Oignon|Asperge|Haricot vert)/u.test(al.nom)));
  const masseLegumes = legumes.reduce((s, x) => s + x.g, 0) + items.filter(({ t }) => t.type === "aromatique").reduce((s, x) => s + x.g, 0);
  const masse = items.reduce((s, x) => s + x.g, 0);
  const pieceFour = items.some(({ t }) => t.piece === "four");
  /** @type {{ format: keyof typeof FORMATS, score: number }[]} */
  const res = [{ format: "bol", score: 3 }];
  if (legumes.length + items.filter(({ t }) => t.role === "proteine" || t.type === "tofu").length >= 1 && !pieceFour)
    res.push({ format: "poelee", score: 2 + Math.min(2, legumes.length - crus.length) });
  if (e.four && (rotissables.length >= 1 || pieceFour))
    res.push({ format: "plaque", score: 2 + Math.min(2, rotissables.length) + (legumes.some(({ t }) => t.carotenoide) ? 1 : 0) + (pieceFour ? 3 : 0) });
  if (legumes.length >= 1 && masseLegumes >= 150 && masseLegumes >= 0.35 * masse && !pieceFour)
    res.push({ format: "veloute", score: 1 + Math.min(3, legumes.length) });
  if (crus.length >= 1 && !pieceFour)
    res.push({ format: "salade", score: 1 + 2 * Math.min(2, crus.length) - legumes.filter(({ t }) => !t.cruOk).length });
  return res.sort((a, b) => b.score - a.score);
}

/**
 * Le modèle de cuisine le plus adapté : celui qu'attirent les aliments du plat, puis celui que le placard remplit le mieux.
 * @param {{ al: Aliment }[]} items
 * @param {Entree} e
 * @param {Set<string>} dejaPris
 */
function choisirModele(items, e, dejaPris) {
  let meilleur = e.cuisine.modeles[0], score = -Infinity;
  for (const m of e.cuisine.modeles) {
    const re = new RegExp(m.attire, "iu");
    // Un aliment principal (50 g ou plus) attire trois fois plus qu'une petite quantité.
    let s = items.reduce((t, x) => t + (re.test(x.al.nom) ? (/** @type {any} */ (x).g >= 50 ? 3 : 1) : 0), 0);
    for (const case_ of ["graisse", "base", "cuisson", "umami", "acide", "finition", "croquant"])
      if (m[case_].some((/** @type {string} */ id) => e.placard.has(id))) s += 0.5;
    if (dejaPris.has(m.id)) s -= 2;
    if (s > score) { score = s; meilleur = m; }
  }
  return meilleur;
}

/** Ingrédients de repli, quand aucun de ceux du modèle n'est au placard (une huile reste une huile). */
const REPLIS = /** @type {Record<string, string[]>} */ ({
  graisse: ["huile_olive", "huile_colza", "beurre", "huile_sesame"],
  acide: ["citron", "vinaigre", "vinaigre_vin", "vinaigre_cidre", "citron_vert"],
  finition: ["persil", "ciboulette", "coriandre", "basilic", "menthe", "estragon"],
  croquant: ["graines_courge", "noix", "noisettes", "amandes", "pignons", "sesame", "noix_cajou", "cacahuetes"],
  base: ["oignon", "echalote"],
});

/**
 * Premier ingrédient disponible (coché dans le placard) d'une case du modèle, sinon un équivalent du placard.
 * @param {any} modele
 * @param {string} case_
 * @param {Entree} e
 * @returns {any | null} entrée du placard
 */
function disponible(modele, case_, e) {
  for (const id of [...modele[case_], ...(REPLIS[case_] ?? [])])
    if (e.placard.has(id)) return e.cuisine.placard.find((/** @type {any} */ p) => p.id === id) ?? null;
  return null;
}

/** « graines de courge (10 g) » pour un aliment du plat, « huile d'olive (1 cuillère à café) » pour le placard. @param {Ingredient} i */
function qte(i) {
  return `${i.nom} (${i.origine === "plat" ? gr(i.g) : i.quantite ?? gr(i.g)})`;
}

/** Majuscule au début d'une phrase. @param {string} s */
function maj(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * Ajoute un ingrédient du placard à la recette.
 * @param {Entree} e
 * @param {any} p entrée du placard
 * @param {number} g
 * @param {string} usage
 * @param {string} quantite texte
 * @param {string} technique
 * @returns {Ingredient | null}
 */
function duPlacard(e, p, g, usage, quantite, technique) {
  const al = e.parCode.get(p.code);
  if (!al) return null;
  const t = decrire(al, e.cuisine);
  return { code: p.code, g, nom: p.nom.charAt(0).toLowerCase() + p.nom.slice(1), t, origine: "placard", placard: p.id, technique, ligne: ligneRetention(technique, t, 0, false), quantite, usage };
}

/** Quantité d'acide en cuillères, pour une masse de plat. @param {number} masse */
function cuilleresAcide(masse) {
  const ml = (masse / 100) * ACIDE_ML_POUR_100G;
  if (ml <= 7.5) return { ml: 5, texte: "1 cuillère à café" };
  if (ml <= 12.5) return { ml: 10, texte: "2 cuillères à café" };
  return { ml: 15, texte: "1 cuillère à soupe" };
}

/**
 * Cuillères en texte : « 2 cuillères à café », « 1 cuillère à soupe et 1 cuillère à café » (1 cuillère à soupe
 * = 3 cuillères à café).
 * @param {number} cac nombre de cuillères à café (arrondi à l'unité, 1 au moins)
 */
export function texteCuilleres(cac) {
  const n = Math.max(1, Math.round(cac));
  const cas = Math.floor(n / 3), reste = n % 3;
  const s = (/** @type {number} */ k, /** @type {string} */ u) => `${k} cuillère${k > 1 ? "s" : ""} à ${u}`;
  if (!cas) return s(reste, "café");
  return reste ? `${s(cas, "soupe")} et ${s(reste, "café")}` : s(cas, "soupe");
}

/** « un demi-oignon », « 1 oignon », « 1 oignon et demi » : un demi-oignon par personne. @param {number} personnes */
export function texteOignons(personnes) {
  if (personnes === 1) return "un demi-oignon";
  const entiers = Math.floor(personnes / 2);
  return `${entiers} oignon${entiers > 1 ? "s" : ""}${personnes % 2 ? " et demi" : ""}`;
}

/** « 1 gousse », « 3 gousses ». @param {number} n @param {string} mot @param {string} [pluriel] */
function compte(n, mot, pluriel = mot + "s") {
  return `${n} ${n > 1 ? pluriel : mot}`;
}

/**
 * Le sel en grammes, avec les cuillères en toutes lettres (jamais de fraction écrite en chiffres).
 * @param {number} g
 */
export function texteSel(g) {
  if (g <= 0) return "pas de sel à ajouter";
  const cac = g / SEL_G_PAR_CAC;
  const gTexte = String(Math.round(g * 10) / 10).replace(".", ",");
  if (cac < 0.09) return `${gTexte} g de sel, soit une pincée`;
  if (cac < 0.2) return `${gTexte} g de sel, soit moins d'un quart de cuillère à café`;
  const mots = /** @type {[number, string][]} */ ([[0.25, "un quart de cuillère à café"], [0.5, "une demi-cuillère à café"], [0.75, "trois quarts de cuillère à café"], [1, "1 cuillère à café"], [1.5, "1 cuillère à café et demie"], [2, "2 cuillères à café"]]);
  let proche = mots[0];
  for (const m of mots) if (Math.abs(m[0] - cac) < Math.abs(proche[0] - cac)) proche = m;
  return `${gTexte} g de sel, soit environ ${proche[1]}`;
}

/** Joint une liste en français : « a, b et c ». @param {string[]} l */
export function liste(l) {
  if (l.length <= 1) return l.join("");
  return l.slice(0, -1).join(", ") + " et " + l[l.length - 1];
}

/** Durée en texte : « 12 à 15 min ». @param {[number, number]} m */
export function texteMinutes(m) {
  return m[0] === m[1] ? `${m[0]} min` : `${m[0]} à ${m[1]} min`;
}

/** Grammes arrondis pour une phrase. @param {number} g */
function gr(g) {
  if (g >= 100) return `${Math.round(g / 5) * 5} g`;
  if (g >= 10) return `${Math.round(g)} g`;
  return `${String(Math.round(g * 10) / 10).replace(".", ",")} g`;
}

/** L'état Ciqual correspond-il à la technique (l'aliment est cuit pour obtenir exactement cet état) ? */
const ETAT_TECHNIQUE = /** @type {Record<string, string>} */ ({ vapeur: "vapeur", bouilli: "eau", four: "four", poele: "poele", etouffee: "etouffee" });

/**
 * Choisit la technique d'un aliment du plat dans un format, et ce qu'il faut acheter.
 * @param {{ al: Aliment, g: number, t: Traits }} x
 * @param {keyof typeof FORMATS} format
 * @param {Entree} e
 * @returns {Ingredient}
 */
function techniqueDe(x, format, e) {
  const { al, g, t } = x;
  const lip = mesure(e.cat, al, "lipides");
  /** @param {string} technique @param {boolean} [etatCiqual] @param {Partial<Ingredient>} [plus] @returns {Ingredient} */
  const ing = (technique, etatCiqual = false, plus = {}) => ({
    code: al.code, g, nom: t.nom, t, origine: "plat", technique,
    ligne: ligneRetention(technique, t, lip, etatCiqual), ...plus,
  });
  const chaud = format !== "salade";
  const cuitCiqual = ["cuit", "bouilli", "vapeur", "four", "poele", "etouffee", "frit", "dur", "poche", "coque"].includes(t.etat);

  switch (t.role) {
    case "legume": {
      if (t.type === "aromatique") {
        if (format === "salade" && t.cruOk && t.etat === "cru") return ing("cru", false, { usage: "base" });
        if (cuitCiqual) return ing("poele", t.etat === "poele" || t.etat === "cuit", { usage: "base" });
        return ing(format === "veloute" ? "poele" : format === "plaque" ? "four" : "poele", false, { usage: "base" });
      }
      if (t.type === "avocat" || t.type === "seche") return ing("cru");
      if (t.type === "seche_rehydrater") return ing("rehydrater", false);
      if (t.etat === "conserve" || t.etat === "pret_chaud") return ing(chaud ? "rechauffer" : "cru");
      if (cuitCiqual) {
        // Ciqual décrit l'aliment cuit : on le cuit de la même façon, sans perte à compter.
        const tech = ETAT_TECHNIQUE[t.etat];
        if (tech) return ing(tech === "etouffee" ? "vapeur" : tech, true, { achat: "pesé une fois cuit" });
        // « cuit » sans précision : la technique du format, sans perte à compter non plus.
        const libre = format === "plaque" && t.type !== "feuille" ? "four" : t.type === "feuille" ? "tomber" : format === "poelee" ? "poele" : format === "veloute" ? "mijoter" : "vapeur";
        return ing(libre, true, { achat: "pesé une fois cuit" });
      }
      const surgele = t.etat === "surgele";
      const feuilleTendre = t.type === "feuille" && t.cruOk && !/^(Chou frisé|Chou kale|Bette|Blette|Épinard, cru|Epinard)/u.test(al.nom);
      if (format === "salade") return t.cruOk && !surgele ? ing("cru") : ing(t.type === "feuille" ? "tomber" : "vapeur");
      if (feuilleTendre) return ing("cru", false, { usage: "garniture" });
      // Les feuilles fermes (chou kale, chou frisé, blette) mijotent dans un velouté ; les tendres tombent à la fin.
      if (t.type === "feuille") return format === "veloute" && /^(Chou frisé|Chou kale|Bette|Blette)/u.test(al.nom) ? ing("mijoter") : ing("tomber");
      if (format === "veloute") return t.cruOk && /^(Concombre|Radis|Tomate cerise)/u.test(al.nom) ? ing("cru", false, { usage: "garniture" }) : ing("mijoter");
      if (format === "plaque") {
        if (t.cruOk && /^(Concombre|Radis|Céleri branche|Graine germée|Laitue|Salade)/u.test(al.nom)) return ing("cru", false, { usage: "garniture" });
        return ing("four");
      }
      if (format === "poelee") {
        if (t.cruOk && /^(Concombre|Radis|Graine germée|Laitue|Salade)/u.test(al.nom)) return ing("cru", false, { usage: "garniture" });
        return ing("poele");
      }
      // Bol : cru s'il se mange cru (il garde sa vitamine C et apporte du croquant), sauf les choux à bouquets,
      // meilleurs à la vapeur ; four pour les légumes orange et les racines si le four est là ; sinon vapeur,
      // la technique qui garde le plus de vitamines (règle 11).
      const chouABouquets = /^(Brocoli|Chou-fleur|Chou romanesco|Chou de Bruxelles|Chou vert|Chou frisé|Chou kale)/u.test(al.nom);
      if (t.cruOk && !surgele && !chouABouquets) return ing("cru");
      if (e.four && !surgele && (t.carotenoide || t.type === "racine")) return ing("four");
      return ing("vapeur");
    }
    case "feculent": {
      if (t.type === "pain") return ing("pret");
      if (t.type === "pret_industriel") return ing("paquet", true);
      if (t.type === "pomme_de_terre" || t.type === "patate_douce" || t.type === "tubercule") {
        if (cuitCiqual) {
          const tech = ETAT_TECHNIQUE[t.etat] ?? (format === "plaque" ? "four" : format === "veloute" ? "mijoter" : "eau");
          return ing(tech === "etouffee" ? "vapeur" : tech, true, { achat: "pesé une fois cuit" });
        }
        if (t.etat === "conserve") return ing(chaud ? "rechauffer" : "cru");
        return ing(format === "plaque" || (format === "bol" && e.four && t.type === "patate_douce") ? "four" : format === "veloute" ? "mijoter" : "eau");
      }
      // Céréales, pâtes, riz : cuites dans la recette. Si Ciqual les décrit cuites, pas de perte à compter.
      if (t.etat === "sec" || t.etat === "cru") return ing("cuire", false);
      const ach = aAcheter(al, g, e.achats);
      return ing("cuire", true, ach.nom ? { achat: `≈ ${gr(ach.g)} sec` } : { achat: "pesé une fois cuit" });
    }
    case "legumineuse": {
      if (["tofu", "tempeh", "seitan"].includes(t.type)) {
        if (format === "salade") return ing("pret");
        return ing(format === "plaque" ? "four" : format === "veloute" ? "rechauffer" : "poele");
      }
      if (t.type === "feve_fraiche" || t.etat === "cru" || t.etat === "surgele") return ing("eau");
      if (t.etat === "conserve") return ing(chaud ? "rechauffer" : "pret");
      if (t.etat === "sec") return ing("cuire", false);
      // Cuites (Ciqual « bouilli ») : lentilles et pois cassés se cuisent dans le temps ; les autres se prennent déjà cuits.
      if (t.type === "lentille" || t.type === "pois_casse") {
        const ach = aAcheter(al, g, e.achats);
        return ing("cuire", true, ach.nom ? { achat: `≈ ${gr(ach.g)} sec` } : { achat: "pesé une fois cuit" });
      }
      return ing("deja_cuit", true, { achat: "déjà cuits (bocal ou conserve)" });
    }
    case "proteine": {
      if (t.etat === "pret" || t.type === "huitre") return ing("pret");
      if (t.type === "oeuf") {
        if (t.etat === "dur") return ing("dur", true);
        if (t.etat === "poche" || t.etat === "coque") return ing("dur", false);
        if (t.etat === "poele") return ing("brouille", true);
        return ing(format === "poelee" ? "brouille" : "dur");
      }
      if (t.type === "fruits_de_mer_long" || t.piece === "long") return ing("long", false);
      if (cuitCiqual) {
        const tech = ETAT_TECHNIQUE[t.etat] ?? (format === "plaque" ? "four" : format === "veloute" && t.type === "poisson" ? "poche" : "poele");
        return ing(tech === "eau" ? "poche" : tech === "etouffee" ? "poche" : tech, true, { achat: "pesé une fois cuit" });
      }
      if (t.piece === "four") return ing("four");
      if (format === "plaque" && (t.type === "poisson" || t.type === "volaille")) return ing("four");
      if (format === "veloute" && (t.type === "poisson" || t.type === "fruits_de_mer")) return ing("poche");
      return ing("poele");
    }
    case "laitier":
      if (t.type === "lait" && format === "veloute") return ing("mijoter", false, { usage: "liquide" });
      return ing("pret");
    case "fruit":
      return ing("cru");
    case "oleagineux":
      if (t.type === "chataigne" && t.etat === "cru") return ing("four");
      if (t.type === "chataigne") return ing(chaud ? "rechauffer" : "pret");
      if (!t.grille && (t.type === "noix" || t.type === "graine")) return ing("griller", false, { usage: "croquant" });
      return ing("pret", false, { usage: t.type === "puree" ? "sauce" : "croquant" });
    case "graisse":
      return ing("pret", false, { usage: "gras" });
    case "aromate":
      return ing("pret", false, {
        usage: t.type === "herbe_tendre" ? "finition" : t.type === "sel" ? "sel" : t.type === "sauce_salee" ? "umami" :
          t.type === "ail" ? "ail" : t.type === "herbe_ligneuse" || t.type === "herbe_seche" || t.type === "epice" ? "cuisson" : "condiment",
      });
    default:
      return ing("pret");
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Les tâches et leur ordre dans le temps.

/**
 * @typedef {Object} Tache
 * @property {string} id
 * @property {"depart" | "longue" | "froid" | "fin"} groupe départ (ail, four, eau), longue cuisson, préparation à froid, cuisson à la minute
 * @property {number} prep minutes actives avant la cuisson (couper…)
 * @property {[number, number]} cuisson minutes de cuisson
 * @property {boolean} active la cuisson demande d'être là (poêle)
 * @property {string} [attend] "four", "eau" ou l'identifiant d'une longue cuisson : la cuisson commence quand c'est prêt
 * @property {number} [repos] minutes passives après une tâche de départ (four, eau, ail)
 * @property {string} texte
 * @property {string} [source]
 * @property {string} [note]
 */

/**
 * Ordonne les tâches pour une seule personne en cuisine : les longues cuissons d'abord, les préparations à froid
 * pendant qu'elles cuisent, les cuissons à la minute pour finir ensemble, puis l'assemblage.
 * Les durées de préparation sont des estimations ; les durées de cuisson viennent des sources, au plus long.
 * @param {Tache[]} taches
 * @param {string} texteFin
 * @returns {{ etapes: Etape[], total: number, actif: number }}
 */
export function ordonner(taches, texteFin) {
  /** @type {Etape[]} */
  const etapes = [];
  let libre = 0, actif = 0;
  /** @type {Record<string, number>} */
  const pret = {};
  const apres = (/** @type {Tache} */ t) => (t.attend ? pret[t.attend] ?? 0 : 0);
  /** @param {Tache} t @param {number} debut */
  const noter = (t, debut) => {
    /** @type {Etape} */
    const et = { debut: Math.round(debut), texte: t.texte };
    if (t.cuisson[1] > 0) et.minutes = t.cuisson;
    if (t.source) et.source = t.source;
    if (t.note) et.note = t.note;
    etapes.push(et);
  };
  for (const t of taches.filter((x) => x.groupe === "depart")) {
    noter(t, libre);
    libre += t.prep; actif += t.prep;
    pret[t.id] = libre + (t.repos ?? 0);
  }
  let finLongues = libre;
  // Les plus longues d'abord ; une cuisson qui en attend une autre passe après elle.
  const enAttente = taches.filter((x) => x.groupe === "longue").sort((a, b) => b.cuisson[1] - a.cuisson[1]);
  const idsLongues = new Set(enAttente.map((t) => t.id));
  while (enAttente.length) {
    const k = enAttente.findIndex((t) => !t.attend || !idsLongues.has(t.attend) || t.attend in pret);
    const t = enAttente.splice(k < 0 ? 0 : k, 1)[0];
    const debutPrep = libre;
    libre += t.prep; actif += t.prep;
    const debutCuisson = Math.max(libre, t.attend ? pret[t.attend] ?? 0 : 0);
    noter(t, t.attend && idsLongues.has(t.attend) ? Math.max(debutPrep, debutCuisson - t.prep) : debutPrep);
    if (t.active) { actif += t.cuisson[1]; libre = debutCuisson + t.cuisson[1]; }
    pret[t.id] = debutCuisson + t.cuisson[1];
    finLongues = Math.max(finLongues, pret[t.id]);
  }
  const froid = taches.filter((x) => x.groupe === "froid");
  const fin = taches.filter((x) => x.groupe === "fin");
  const passives = fin.filter((t) => !t.active);
  const dureeFroid = froid.reduce((s, t) => s + t.prep + (t.active ? t.cuisson[1] : 0), 0);
  const dureeActiveFin = fin.reduce((s, t) => s + t.prep + (t.active ? t.cuisson[1] : 0), 0);
  const dureePassiveFin = Math.max(0, ...passives.map((t) => t.prep + t.cuisson[1]));
  // Deux façons de finir : les cuissons passives (vapeur) lancées à la fin pour être servies aussitôt, ou lancées
  // avant les préparations à froid, qui se font pendant qu'elles cuisent. On garde la plus courte.
  const cibleA = Math.max(finLongues, libre + dureeFroid + Math.max(dureeActiveFin, dureePassiveFin));
  let curseurB = libre, finPassivesB = 0;
  for (const t of passives) { curseurB = Math.max(curseurB + t.prep, apres(t)); finPassivesB = Math.max(finPassivesB, curseurB + t.cuisson[1]); }
  const cibleB = Math.max(finLongues, finPassivesB, curseurB + dureeFroid + (dureeActiveFin - passives.reduce((s, t) => s + t.prep, 0)));
  const passivesAvant = passives.length > 0 && cibleB < cibleA;
  let finPassives = 0;
  if (passivesAvant) {
    for (const t of passives) {
      const debut = Math.max(libre, apres(t) - t.prep);
      noter(t, debut);
      libre = debut + t.prep;
      finPassives = Math.max(finPassives, libre + t.cuisson[1]);
      actif += t.prep;
    }
  }
  for (const t of froid) {
    noter(t, libre);
    libre += t.prep + (t.active ? t.cuisson[1] : 0);
    actif += t.prep + (t.active ? t.cuisson[1] : 0);
  }
  const cible = passivesAvant ? cibleB : cibleA;
  // Les cuissons passives à la minute (vapeur) commencent pour finir à la cible ; les actives s'enchaînent avant la cible.
  const finActives = fin.filter((x) => x.active);
  let curseur = Math.max(libre, cible - finActives.reduce((s, t) => s + t.prep + t.cuisson[1], 0));
  for (const t of passivesAvant ? [] : passives) {
    const debut = Math.max(libre, cible - t.cuisson[1] - t.prep, apres(t) - t.prep);
    noter(t, debut);
    finPassives = Math.max(finPassives, debut + t.prep + t.cuisson[1]);
    actif += t.prep;
  }
  for (const t of finActives) {
    curseur = Math.max(curseur, apres(t));
    noter(t, curseur);
    curseur += t.prep + t.cuisson[1];
    actif += t.prep + t.cuisson[1];
  }
  const total = Math.ceil(Math.max(cible, curseur, finPassives) + ASSEMBLAGE_MIN);
  etapes.push({ debut: Math.round(total - ASSEMBLAGE_MIN), texte: texteFin });
  actif += ASSEMBLAGE_MIN;
  etapes.sort((a, b) => a.debut - b.debut);
  return { etapes, total, actif: Math.ceil(Math.min(actif, total)) };
}

// ---------------------------------------------------------------------------------------------------------------
// Construction d'une recette.

/**
 * @param {Entree} e
 * @param {{ al: Aliment, g: number, t: Traits }[]} items
 * @param {keyof typeof FORMATS} format
 * @param {any} modele
 * @param {number} [personnes] les masses des items sont déjà multipliées ; les quantités du placard le sont ici
 * @returns {Recette}
 */
function construire(e, items, format, modele, personnes = 1) {
  const P = personnes;
  const ingredients = items.map((x) => techniqueDe(x, format, e));
  /** @type {Tache[]} */
  const taches = [];
  /** @type {Explication[]} */
  const gout = [];
  /** @type {Explication[]} */
  const nutriments = [];
  /** @type {Explication[]} */
  const securite = [];
  /** @type {string[]} */
  const avertissements = [];
  const chaud = format !== "salade" && format !== "sucre";
  const plat = ingredients.filter((i) => i.origine === "plat");
  const masse = plat.reduce((s, i) => s + i.g, 0);
  /** @param {Explication[]} l @param {string} texte @param {string} [source] */
  const expl = (l, texte, source) => { if (!l.some((x) => x.texte === texte)) l.push(source ? { texte, source } : { texte }); };
  const ajouter = (/** @type {Ingredient | null} */ i) => { if (i) ingredients.push(i); return i; };
  const duPlacardId = (/** @type {string} */ id, /** @type {number} */ g, /** @type {string} */ usage, /** @type {string} */ quantite, /** @type {string} */ technique) =>
    ajouter(duPlacard(e, e.cuisine.placard.find((/** @type {any} */ p) => p.id === id), g, usage, quantite, technique));
  const alDe = (/** @type {Ingredient} */ i) => /** @type {Aliment} */ (e.parCode.get(i.code));
  const avecSauce = format === "salade" || format === "bol";
  const de = (/** @type {string} */ nom) => (/^[aeiouyéèêh]/iu.test(nom) ? `d'${nom}` : `de ${nom}`);

  // Velouté : lentilles et pois cassés cuisent dans la soupe, dont on mange l'eau.
  if (format === "veloute") {
    for (const i of ingredients) {
      if (i.t.role !== "legumineuse" || !(i.t.type === "lentille" || i.t.type === "pois_casse") || i.technique !== "cuire") continue;
      const r = regleTemps(e.cuisine, "cuire", alDe(i).nom, i.t.type);
      i.technique = "mijoter";
      if (i.t.etat === "sec") i.ligne = ligneLegumineuse(r.minutes[1], true);
    }
  }

  // --- Ingrédients du placard selon le modèle de cuisine -----------------------------------------------------
  // Huile, en cuillères à café : 1 pour la sauce ; pour cuire, 1 par usage (protéine à la poêle, autres aliments
  // à la poêle, base du velouté), 2 pour une poêlée de légumes seule, et pour une plaque 1 par 200 g environ (3 au plus).
  const estProteine = (/** @type {Ingredient} */ i) => i.t.role === "proteine" || ["tofu", "tempeh", "seitan"].includes(i.t.type);
  const cacSauce = avecSauce ? 1 : 0;
  const cacProteine = format !== "sucre" && ingredients.some((i) => i.origine === "plat" && ["poele", "brouille"].includes(i.technique) && estProteine(i)) ? 1 : 0;
  const cacPoele = format === "poelee" ? (cacProteine ? 1 : 2)
    : format !== "sucre" && format !== "veloute" && ingredients.some((i) => i.origine === "plat" && ["poele", "tomber"].includes(i.technique) && !estProteine(i)) ? 1 : 0;
  const cacFour = format === "plaque" ? Math.min(3, Math.max(1, Math.round(ingredients.filter((i) => i.technique === "four").reduce((s, i) => s + i.g, 0) / P / 200)))
    : format !== "sucre" && ingredients.some((i) => i.technique === "four") ? 1 : 0;
  const cacBase = format === "veloute" ? 1 : 0;
  const cacCuisson = cacProteine + cacPoele + cacFour + cacBase;
  // Matière grasse : celle du plat si la personne en a choisi une, sinon celle du modèle (ou une autre du placard).
  let gras = ingredients.find((i) => i.usage === "gras") ?? null;
  if (!gras && cacSauce + cacCuisson > 0) {
    const p = disponible(modele, "graisse", e);
    if (p) {
      const n = cacSauce + cacCuisson;
      gras = ajouter(duPlacard(e, p, n * P * HUILE_G_PAR_CAC, "gras", texteCuilleres(n * P), "pret"));
    }
  }
  if (gras) gras.ligne = "1";
  const nomGras = gras ? gras.nom : "huile";
  const deGras = de(nomGras);
  /** La matière grasse pour un usage : en cuillères si elle vient du placard, « un peu » si c'est celle du plat. @param {number} n */
  const grasPour = (n) => (gras && gras.origine === "placard" && n > 0 ? `${texteCuilleres(n * P)} ${deGras}` : `un peu ${deGras}`);

  // Ail : écrasé au départ, chauffé 3 min au plus, une partie crue à la fin (règle 12).
  const ail = ingredients.find((i) => i.usage === "ail")
    ?? (modele.base.includes("ail") && e.placard.has("ail") && format !== "sucre" ? duPlacardId("ail", 5 * P, "ail", compte(P, "gousse"), "pret") : null);
  // Base aromatique (oignon, échalote, gingembre) pour les plats chauds sauf le bol ; un peu d'oignon cru dans une salade.
  const basesPlat = ingredients.filter((i) => i.usage === "base");
  /** @type {Ingredient[]} */
  const basesPlacard = [];
  if (!basesPlat.length && (format === "poelee" || format === "veloute" || format === "plaque" || format === "salade")) {
    for (const id of [...modele.base, ...REPLIS.base]) {
      if (id === "ail" || !e.placard.has(id) || basesPlacard.some((b) => b.placard === id)) continue;
      if (format === "salade" && id === "gingembre") continue;
      const texte = id === "gingembre" ? `${5 * P} g, râpé` : format === "salade" ? `${texteCuilleres(3 * P)}, ciselé` : id === "echalote" ? compte(P, "échalote") : texteOignons(P);
      const b = duPlacardId(id, (id === "gingembre" ? 5 : format === "salade" ? 10 : 40) * P, "base", texte, format === "salade" ? "cru" : format === "plaque" ? "four" : "poele");
      if (b) basesPlacard.push(b);
      if (format === "salade" || id !== "gingembre" || basesPlacard.length >= 2) break;
    }
  }
  const bases = [...basesPlat, ...basesPlacard];
  // Épices ou herbes de cuisson (deux au plus), pour les plats chauds.
  const epices = ingredients.filter((i) => i.usage === "cuisson");
  if (chaud && !epices.length) {
    for (const id of modele.cuisson) {
      if (epices.length >= 2 || !e.placard.has(id)) continue;
      const i = duPlacardId(id, P, "cuisson", compte(P, "pincée"), "pret");
      if (i) epices.push(i);
    }
  }
  const texteEpices = epices.length ? `${P === 1 ? "une pincée" : `${P} pincées`} ${liste(epices.map((x) => de(x.nom)))}` : "";
  // Umami : sans tomate, fromage affiné, algue ni sauce soja, une petite touche du modèle (règle 16).
  const umamiPlat = ingredients.filter((i) => i.t.umami === "glutamate" || i.t.umami === "les_deux");
  /** @type {Ingredient | null} */
  let umamiAjoute = null;
  if (!umamiPlat.length && format !== "sucre") {
    const p = disponible(modele, "umami", e);
    if (p) {
      const g = (/** @type {Record<string, number>} */ ({ parmesan: 10, feta: 20, concentre_tomate: 15, sauce_soja: 5, miso: 10, olives: 15, nuoc_mam: 5 })[p.id] ?? 10) * P;
      const texte = /** @type {Record<string, string>} */ ({ parmesan: `${g} g, râpé`, feta: `${g} g, émiettée`, concentre_tomate: texteCuilleres(3 * P), sauce_soja: texteCuilleres(P), miso: texteCuilleres(2 * P), olives: `${4 * P} ou ${5 * P}`, nuoc_mam: texteCuilleres(P) })[p.id] ?? `${g} g`;
      umamiAjoute = ajouter(duPlacard(e, p, g, "umami", texte, "pret"));
      if (umamiAjoute) umamiAjoute.ligne = "1";
    }
  }
  const umamiLiquide = umamiAjoute && ["sauce_soja", "miso", "nuoc_mam"].includes(umamiAjoute.placard ?? "");
  // Acide en finition, sauf si le plat a déjà un agrume ; dans une salade ou un bol, il va dans la sauce.
  let acide = ingredients.find((i) => i.t.acide) ?? null;
  if (!acide && format !== "sucre") {
    const p = disponible({ acide: modele.acide.filter((/** @type {string} */ id) => id !== "moutarde" && id !== "yaourt") }, "acide", e);
    if (p) { const c = cuilleresAcide(masse / P); acide = ajouter(duPlacard(e, p, c.ml * P, "acide", texteCuilleres((c.ml * P) / 5), "pret")); }
  }
  // Moutarde dans la sauce d'une salade ou d'un bol : elle lie l'huile et l'acide.
  const moutarde = avecSauce && e.placard.has("moutarde") ? duPlacardId("moutarde", 5 * P, "moutarde", texteCuilleres(P), "pret") : null;
  // Herbe fraîche en finition.
  let herbe = ingredients.find((i) => i.usage === "finition") ?? null;
  if (!herbe && format !== "sucre") {
    const p = disponible({ finition: modele.finition.filter((/** @type {string} */ id) => id !== "sesame") }, "finition", e);
    if (p) herbe = ajouter(duPlacard(e, p, 5 * P, "finition", P === 1 ? "1 petite poignée, ciselée" : `${P} petites poignées, ciselées`, "pret"));
  }
  // Croquant : un velouté, ou un plat sans rien de croquant, en reçoit un (règle 19).
  let croquant = ingredients.find((i) => i.usage === "croquant") ?? null;
  const crusCroquants = ingredients.filter((i) => i.technique === "cru" && i.t.role === "legume" && !i.t.cremeux && i.t.type !== "feuille" && !/^tomate/u.test(i.nom) && i.origine === "plat");
  if (!croquant && (format === "veloute" || !crusCroquants.length)) {
    const p = disponible(format === "sucre" ? { croquant: ["amandes", "noix", "noisettes", "graines_courge"] } : modele, "croquant", e);
    if (p) {
      const al = e.parCode.get(p.code);
      croquant = ajouter(duPlacard(e, p, 10 * P, "croquant", texteCuilleres(3 * P), al && decrire(al, e.cuisine).grille ? "pret" : "griller"));
    }
  }
  // Poivre moulu au dernier moment : moulu à l'avance, il perd ses arômes.
  const poivre = e.placard.has("poivre") && format !== "sucre" ? duPlacardId("poivre", 0.5 * P, "poivre", "quelques tours de moulin", "pret") : null;
  const cuisines = ingredients.filter((i) => i.technique !== "long");

  // Choux cuits longtemps, à l'eau, ou surgelés : moutarde en poudre hors du feu (règle 13).
  const chouxLongs = cuisines.filter((i) => i.t.crucifere && i.origine === "plat" &&
    (["eau", "mijoter", "four"].includes(i.technique) || i.t.etat === "surgele" || (i.technique === "vapeur" && regleTemps(e.cuisine, "vapeur", alDe(i).nom, i.t.type).minutes[1] > 5)));
  const gMoutardePoudre = chouxLongs.reduce((s, i) => s + i.g, 0) * MOUTARDE_G_POUR_200G / 200;

  // --- Tâches ------------------------------------------------------------------------------------------------
  /** @type {Tache | null} */
  let tacheAil = null;
  if (ail) {
    tacheAil = { id: "ail", groupe: "depart", prep: 1, cuisson: [0, 0], active: false, repos: REPOS_AIL_MIN,
      texte: `Écrasez l'ail (${ail.quantite ?? gr(ail.g)}) et laissez-le reposer 10 min pendant que vous préparez le reste : ses composés soufrés ont le temps de se former avant la chaleur.`, source: "lpi-ail" };
    taches.push(tacheAil);
  }
  // L'ail n'est chauffé que s'il y a une poêle ou une soupe où l'ajouter à la fin ; sinon il est mangé cru.
  let ailCuit = false;
  const chouxCoupes = cuisines.filter((i) => i.t.crucifere && i.origine === "plat" && i.technique !== "cru" && !cuitCiqual(i));
  if (chouxCoupes.length) {
    taches.push({ id: "choux", groupe: "depart", prep: DECOUPE_MIN, cuisson: [0, 0], active: false,
      texte: `Coupez en petits morceaux dès maintenant : ${liste(chouxCoupes.map(qte))}. Couper les choux tôt laisse agir leur enzyme avant la cuisson.`, source: "okunade-2018" });
  }
  const auFour = cuisines.filter((i) => i.technique === "four");
  if (auFour.length) {
    taches.push({ id: "four", groupe: "depart", prep: 0.5, cuisson: [0, 0], active: false, repos: PRECHAUFFAGE_MIN,
      texte: "Allumez le four à 220 °C.", source: "reglement-2017-2158" });
  }
  if (cuisines.some((i) => i.technique === "cuire" && i.t.type === "pates"))
    expl(gout, "Eau des pâtes sans sel : les pâtes absorbent un sel proportionnel à celui de l'eau. Le sel va dans le plat, où on le dose mieux.", "bianchi-2019");

  // Céréales, légumineuses : longues cuissons à l'eau.
  for (const i of cuisines.filter((x) => x.technique === "cuire")) {
    const al = alDe(i);
    const r = regleTemps(e.cuisine, "cuire", al.nom, i.t.type);
    const sec = i.t.etat === "sec" || i.t.etat === "cru";
    const combien = sec ? `${gr(i.g)}, poids sec` : i.achat?.startsWith("≈") ? `environ ${i.achat.slice(2).replace(" sec", "")}, poids sec (pour ${gr(i.g)} une fois cuit)` : `assez pour avoir ${gr(i.g)} une fois cuit`;
    let texte;
    if (i.t.type === "pates") texte = `${maj(i.nom)} : mettez une grande casserole d'eau à chauffer, sans sel. Quand elle bout, faites-en cuire ${combien}, selon la forme (voir le paquet). Comptez ${texteMinutes(r.minutes)} en tout, eau à chauffer comprise. Égouttez.`;
    else if (i.t.role === "legumineuse") texte = `${maj(i.nom)} : rincez-en ${combien}, couvrez largement d'eau froide et faites cuire à petit feu ${texteMinutes(r.minutes)}${r.note ? ` (${r.note})` : ""}, jusqu'à ce que ce soit tendre. Égouttez.`;
    else if (i.t.type === "avoine") texte = `${maj(i.nom)} : faites-en cuire ${combien} dans 2 fois leur volume d'eau ou de lait, à petit feu, en remuant (temps indicatif : 3 à 5 min, jusqu'à ce que ce soit crémeux).`;
    else texte = `${maj(i.nom)} : faites-en cuire ${combien}${r.eau ? `, avec ${r.eau}` : ""}, ${texteMinutes(r.minutes)} à couvert et à petit feu${r.eau && !/hors du feu/.test(r.eau) ? ", jusqu'à ce que l'eau soit absorbée" : r.source ? "" : " (temps indicatif : suivez le paquet)"}.`;
    if (r.trempage) avertissements.push(`${maj(i.nom)} : à faire tremper la veille (6 à 8 h), avant la cuisson.`);
    taches.push({ id: "cuire-" + i.code, groupe: "longue", prep: 1, cuisson: i.t.type === "avoine" ? [3, 5] : r.minutes, active: i.t.type === "avoine", texte, source: r.source });
    if (sec && i.t.role === "legumineuse") i.ligne = ligneLegumineuse(r.minutes[1], false);
    if (/^riz/.test(i.t.type)) expl(securite, "Riz : mangez-le tout de suite. S'il en reste, refroidissez-le en 1 h, gardez-le au frigo 24 h au plus et ne le réchauffez qu'une fois.", "fss-riz");
    if (i.t.type === "haricot_rouge") expl(securite, "Haricots rouges secs : trempage d'au moins 5 h, puis ébullition vive d'au moins 10 min. Jamais crus ni en mijoteuse.", "haricots-rouges");
  }
  for (const i of cuisines.filter((x) => x.technique === "deja_cuit")) {
    taches.push({ id: "dejacuit-" + i.code, groupe: "froid", prep: 1, cuisson: [0, 0], active: false,
      texte: `${maj(i.nom)} : prenez-en ${gr(i.g)} déjà cuits (bocal ou conserve), rincez et égouttez. Secs, ils demandent un trempage la veille puis 1 h 30 à 2 h de cuisson.`, source: "ndsu-legumineuses" });
    avertissements.push(`${maj(i.nom)} : le calcul suit Ciqual (« bouilli »). En bocal ou en conserve, c'est souvent plus salé : goûtez avant de saler.`);
  }
  for (const i of cuisines.filter((x) => x.technique === "dur")) {
    const n = Math.max(1, Math.round(i.g / 50));
    taches.push({ id: "oeuf-" + i.code, groupe: "longue", prep: 1, cuisson: [12 + EBULLITION_MIN, 12 + EBULLITION_MIN], active: false,
      texte: `Œufs durs : mettez ${n} œuf${n > 1 ? "s" : ""} dans une casserole d'eau froide, portez à ébullition, puis couvrez, coupez le feu et attendez 12 min (gros œuf). Refroidissez sous l'eau froide.`, source: "osu-oeufs" });
  }
  for (const i of cuisines.filter((x) => x.technique === "eau" && x.origine === "plat")) {
    const r = regleTemps(e.cuisine, i.t.role === "feculent" ? "cuire" : "eau", alDe(i).nom, i.t.type);
    taches.push({ id: "eau-" + i.code, groupe: "longue", prep: DECOUPE_MIN, cuisson: r.minutes, active: false,
      texte: `En morceaux, dans peu d'eau, ${texteMinutes(r.minutes)}${r.source ? "" : " (temps indicatif : vérifiez avec la pointe d'un couteau)"}, puis égouttez : ${qte(i)}. Peu d'eau : moins de vitamines et de minéraux partent dans l'eau.`, source: r.source });
  }
  for (const i of cuisines.filter((x) => x.technique === "rehydrater")) {
    taches.push({ id: "rehyd-" + i.code, groupe: "longue", prep: 1, cuisson: [20, 30], active: false,
      texte: `Faites tremper dans de l'eau chaude, 20 à 30 min (temps indicatif), jusqu'à ce que ce soit souple : ${qte(i)}. Gardez l'eau de trempage, pleine de goût.` });
  }
  for (const i of ingredients.filter((x) => x.technique === "long")) {
    avertissements.push(`${maj(i.nom)} : ce morceau demande une cuisson longue et particulière. Il n'est pas dans cette recette : choisissez plutôt un morceau à poêler (filet, escalope, steak).`);
  }

  // Plaque au four : tout sur la même plaque, chaque aliment ajouté au bon moment.
  if (auFour.length) {
    const avecTemps = auFour.map((i) => ({ i, r: regleTemps(e.cuisine, "four", alDe(i).nom, i.t.type) }))
      .sort((a, b) => b.r.minutes[1] - a.r.minutes[1]);
    const pieceFour = avecTemps.some(({ i }) => i.t.piece === "four");
    // La base du placard (oignon) suit la plaque : elle n'allonge pas la cuisson des aliments du plat.
    const duPlat = avecTemps.filter(({ i }) => i.origine === "plat");
    const duree = Math.max(...(duPlat.length ? duPlat : avecTemps).map(({ r }) => r.minutes[1]), pieceFour ? 45 : 0);
    const groupes = new Map();
    for (const { i, r } of avecTemps) {
      const decal = Math.max(0, duree - (i.t.piece === "four" ? 45 : Math.min(duree, r.minutes[1])));
      groupes.set(decal, [...(groupes.get(decal) ?? []), i]);
    }
    const phrases = [...groupes.entries()].sort((a, b) => a[0] - b[0])
      .map(([decal, l]) => `${decal === 0 ? "dès le début" : `au bout de ${decal} min`} : ${liste(l.map(qte))}`);
    const indicatif = avecTemps.some(({ r }) => !r.source) || pieceFour;
    const notes = [...new Set(avecTemps.map(({ r }) => r.note).filter(Boolean))];
    taches.push({ id: "plaque", groupe: "longue", prep: DECOUPE_MIN * Math.min(3, avecTemps.length), cuisson: [Math.max(...avecTemps.map(({ r }) => r.minutes[0])), duree], active: false, attend: "four",
      texte: `Au four : coupez en morceaux réguliers, mélangez avec ${grasPour(cacFour)}${texteEpices ? ` et ${texteEpices}` : ""}, et étalez en une seule couche. Enfournez ${phrases.join(" ; ")}. Retournez à mi-cuisson. C'est prêt quand c'est tendre et doré, pas brun${indicatif ? " (temps en partie indicatif : vérifiez avec la pointe d'un couteau)" : ""}${avecTemps.some(({ i }) => i.t.type === "volaille") ? " ; la volaille doit atteindre 74 °C à cœur" : ""}.`,
      source: avecTemps.find(({ r }) => r.source)?.r.source, note: notes.length ? maj(notes.join(" ; ")) + "." : undefined });
    if (avecTemps.some(({ i }) => i.t.role === "feculent")) expl(securite, "Pommes de terre et féculents au four : jusqu'à une couleur « jaune doré », pas brune.", "reglement-2017-2158");
    if (avecTemps.some(({ i }) => i.t.type === "volaille")) expl(securite, "Volaille : 74 °C à cœur.", "foodsafety-temperatures");
    if (avecTemps.some(({ i }) => i.t.type === "poisson")) expl(securite, "Poisson : 63 °C à cœur, ou une chair opaque qui se détache.", "foodsafety-temperatures");
  }

  // Vapeur : cuisson passive à la minute.
  for (const i of cuisines.filter((x) => x.technique === "vapeur" && x.origine === "plat")) {
    const r = regleTemps(e.cuisine, "vapeur", alDe(i).nom, i.t.type);
    const mo = r.micro_ondes ? ` (ou ${texteMinutes(r.micro_ondes)} au micro-ondes)` : "";
    taches.push({ id: "vapeur-" + i.code, groupe: "fin", prep: DECOUPE_MIN, cuisson: r.minutes, active: false,
      texte: `À la vapeur, ${texteMinutes(r.minutes)}${mo}${r.source ? "" : " (temps indicatif : ça doit rester un peu ferme)"} : ${qte(i)}.`, source: r.source });
  }

  // À la poêle : les protéines d'abord (réservées), puis la base, les légumes, les feuilles, et ce qu'on réchauffe.
  const enPoele = cuisines.filter((i) => ["poele", "tomber", "brouille", "rechauffer"].includes(i.technique) && i.origine === "plat" && i.usage !== "base");
  const proteinesPoele = enPoele.filter((i) => i.t.role === "proteine" || ["tofu", "tempeh", "seitan"].includes(i.t.type));
  // Dans un velouté, seules les protéines passent à la poêle : le reste cuit dans la soupe.
  const legumesPoele = format === "veloute" ? [] : enPoele.filter((i) => i.t.role === "legume" && i.technique === "poele");
  const feuillesPoele = format === "veloute" ? [] : enPoele.filter((i) => i.technique === "tomber");
  const aRechauffer = format === "veloute" ? [] : [
    ...enPoele.filter((i) => i.technique === "rechauffer" && !proteinesPoele.includes(i)),
    ...(format === "poelee" ? cuisines.filter((i) => (i.technique === "cuire" || i.technique === "deja_cuit") && i.t.type !== "avoine") : []),
  ];
  const basesPoele = format === "veloute" ? [] : bases.filter((b) => b.technique === "poele");
  // Les protéines cuites à part ne reviennent dans la poêle que pour une poêlée ; dans un bol ou une salade, on les dispose à la fin.
  const remettre = [...(format === "poelee" ? proteinesPoele.map((p) => p.nom) : []), ...aRechauffer.map(qte)];
  const autresPoele = basesPoele.length + legumesPoele.length + feuillesPoele.length + remettre.length > 0;
  // Épices : dans l'huile de la poêle s'il y a une poêle de légumes, sinon sur la protéine, sinon sur la plaque ou dans la base du velouté.
  const epicesPoele = Boolean(texteEpices) && !auFour.length && format !== "veloute" && autresPoele;
  const epicesProteine = Boolean(texteEpices) && !auFour.length && format !== "veloute" && !autresPoele && proteinesPoele.some((p) => p.technique !== "rechauffer");
  if (proteinesPoele.length || autresPoele) {
    const huileProteine = grasPour(cacProteine);
    let epicesPlacees = false;
    for (const p of proteinesPoele) {
      const r = regleTemps(e.cuisine, p.technique === "rechauffer" ? "rechauffer" : "poele", alDe(p).nom, p.t.type);
      const viande = ["boeuf", "agneau", "veau", "porc", "foie", "viande"].includes(p.t.type);
      const avecEpices = epicesProteine && !epicesPlacees && p.technique !== "rechauffer" ? ` Pour la dernière minute, ajoutez ${texteEpices}.` : "";
      if (avecEpices) epicesPlacees = true;
      let texte;
      if (p.technique === "brouille") texte = `Œufs brouillés : battez ${Math.max(1, Math.round(p.g / 50))} œuf${p.g >= 75 ? "s" : ""} et faites-les cuire à la poêle avec ${huileProteine}, en remuant, jusqu'à ce que le blanc et le jaune soient pris (${texteMinutes(r.minutes)}, temps indicatif).${avecEpices}`;
      else if (p.technique === "rechauffer") texte = `Réchauffez à la poêle jusqu'à ce que ce soit bien chaud (74 °C à cœur pour des restes), puis réservez : ${qte(p)}.`;
      else if (p.t.type === "poisson") texte = `${maj(qte(p))} : séchez le poisson, puis faites-le cuire à la poêle chaude avec ${huileProteine}, environ ${texteMinutes(r.minutes)} en le retournant une fois ; la chair doit être opaque et se détacher (63 °C à cœur).${avecEpices} Réservez.`;
      else if (p.t.type === "volaille") texte = `${maj(qte(p))} : coupez la viande en lanières et faites-la dorer à la poêle avec ${huileProteine}, ${texteMinutes(r.minutes)} (temps indicatif) ; 74 °C à cœur, à vérifier au thermomètre si possible.${avecEpices} Réservez.`;
      else if (p.t.type === "hache") texte = `${maj(qte(p))} : émiettez la viande dans la poêle chaude avec ${huileProteine} et faites-la cuire ${texteMinutes(r.minutes)} (temps indicatif), jusqu'à 71 °C à cœur.${avecEpices} Réservez.`;
      else if (viande) texte = `${maj(qte(p))} : saisissez la viande à la poêle très chaude avec ${huileProteine}, ${texteMinutes(r.minutes)} selon l'épaisseur (temps indicatif), en la retournant ; 63 °C à cœur, puis 3 min de repos.${avecEpices} Réservez.`;
      else if (p.t.type === "fruits_de_mer") texte = `${maj(qte(p))} : faites sauter à la poêle chaude avec ${huileProteine}, ${texteMinutes(r.minutes)} (temps indicatif), jusqu'à ce que la chair soit nacrée et opaque.${avecEpices} Réservez.`;
      else texte = `${maj(qte(p))} : coupez en cubes, séchez et faites dorer à la poêle avec ${huileProteine}, ${texteMinutes(r.minutes)} (temps indicatif).${avecEpices} Réservez.`;
      taches.push({ id: "prot-" + p.code, groupe: "fin", prep: 1, cuisson: r.minutes, active: true, texte, source: r.source });
      if (p.technique === "rechauffer") continue;
      if (p.t.type === "volaille") expl(securite, "Volaille : 74 °C à cœur.", "foodsafety-temperatures");
      if (p.t.type === "hache") expl(securite, "Viande hachée : 71 °C à cœur, et au moins 70 °C pour les enfants, les personnes âgées ou fragiles.", "anses-2023-ecoli");
      if (viande) expl(securite, "Pièce de bœuf, porc, veau ou agneau : 63 °C à cœur, puis 3 min de repos.", "foodsafety-temperatures");
      if (p.t.type === "poisson") expl(securite, "Poisson : 63 °C à cœur, ou une chair opaque qui se détache.", "foodsafety-temperatures");
      if (p.technique === "brouille") expl(securite, "Œufs : cuits jusqu'à ce que le blanc et le jaune soient pris.", "foodsafety-temperatures");
    }
    const avecTemps = legumesPoele.map((i) => ({ i, r: regleTemps(e.cuisine, "poele", alDe(i).nom, i.t.type) }))
      .sort((a, b) => b.r.minutes[1] - a.r.minutes[1]);
    const dureeLeg = avecTemps.length ? avecTemps[0].r.minutes[1] : 0;
    const dureeBase = basesPoele.length ? 8 : 0;
    const dureeFeuilles = feuillesPoele.length ? Math.max(...feuillesPoele.map((i) => regleTemps(e.cuisine, "poele", alDe(i).nom, "feuille").minutes[1])) : 0;
    const dureeRechauffe = remettre.length ? 2 : 0;
    /** @type {string[]} */
    const phrases = [];
    const huile = grasPour(cacPoele);
    let enCours = false;
    /** Début de phrase : « Ajoutez… » si la poêle est déjà sur le feu, sinon la phrase qui la lance. @param {string} suite @param {string} seul */
    const debutPhrase = (suite, seul) => { const v = enCours ? `Ajoutez${suite}` : seul; enCours = true; return v; };
    if (basesPoele.length) {
      const quoi = liste(basesPoele.map((b) => b.origine === "placard" ? (b.placard === "gingembre" ? `le gingembre râpé (${5 * P} g)` : b.placard === "echalote" ? `${compte(P, "échalote")} émincée${P > 1 ? "s" : ""}` : `${texteOignons(P)} émincé`) : `${qte(b)}, émincé`));
      phrases.push(`Dans une grande poêle, faites revenir ${quoi} avec ${huile}, 5 à 8 min à feu moyen, jusqu'à ce que ce soit tendre (temps indicatif)`);
      enCours = true;
    }
    if (epicesPoele) phrases.push(`${debutPhrase("", `Faites chauffer ${huile} dans une grande poêle et ajoutez`)} ${texteEpices}, 30 secondes, pour parfumer l'huile`);
    if (avecTemps.length) {
      const groupes = new Map();
      for (const { i, r } of avecTemps) { const d = dureeLeg - r.minutes[1]; groupes.set(d, [...(groupes.get(d) ?? []), i]); }
      const ph = [...groupes.entries()].sort((a, b) => a[0] - b[0]).map(([d, l]) => `${d === 0 ? "" : `${d} min plus tard : `}${liste(l.map(qte))}`);
      phrases.push(`${debutPhrase("", `Faites chauffer ${huile} dans une grande poêle, puis ajoutez`)}, coupé en morceaux${ph.length > 1 ? ", les plus longs à cuire d'abord" : ""} : ${ph.join(" ; ")}. Faites sauter ${texteMinutes([avecTemps[avecTemps.length - 1].r.minutes[0], dureeLeg])} en tout, en remuant : les légumes doivent rester un peu croquants${avecTemps.some(({ r }) => !r.source) ? " (temps indicatif)" : ""}`);
    }
    if (remettre.length) phrases.push(`${debutPhrase(" et réchauffez 2 min en remuant", `Réchauffez 2 min en remuant, dans une grande poêle chaude avec ${huile}`)} : ${liste(remettre)}`);
    if (feuillesPoele.length) phrases.push(`${debutPhrase(` et faites tomber ${texteMinutes([1, dureeFeuilles])}`, `Faites tomber ${texteMinutes([1, dureeFeuilles])} dans une poêle chaude avec ${huile}`)} : ${liste(feuillesPoele.map(qte))}`);
    if (ail && chaud && !auFour.length && phrases.length) {
      phrases.push("Ajoutez la moitié de l'ail pour les 2 dernières minutes : pas plus de 3 min de cuisson");
      ailCuit = true;
    }
    if (phrases.length) {
      const duree = dureeBase + dureeLeg + dureeRechauffe + dureeFeuilles + (epicesPoele ? 1 : 0);
      taches.push({ id: "poele", groupe: "fin", prep: DECOUPE_MIN * Math.min(3, legumesPoele.length + basesPoele.length), cuisson: [Math.max(2, duree - 3), Math.max(2, duree)], active: true,
        texte: phrases.join(". ") + ".", source: avecTemps.find(({ r }) => r.source)?.r.source });
    }
  }
  // Épices sans usage (bol sans rien à la poêle ni au four) : on ne les propose pas.
  const epicesUtilisees = Boolean(texteEpices) && (epicesPoele || epicesProteine || auFour.length > 0 || (format === "veloute" && bases.length > 0));

  // Velouté : base, légumes et eau, puis mixer.
  if (format === "veloute") {
    let aMijoter = cuisines.filter((i) => i.technique === "mijoter" && i.origine === "plat" && i.usage !== "liquide");
    let aFinir = cuisines.filter((i) => (i.technique === "rechauffer" && i.t.role !== "proteine" || i.technique === "tomber" || i.technique === "deja_cuit") && i.origine === "plat");
    // Rien à faire mijoter longtemps : ce qui devait finir la soupe y cuit dès le début.
    if (!aMijoter.length) { aMijoter = aFinir; aFinir = []; }
    const avecTemps = aMijoter.map((i) => {
      const al = alDe(i);
      return { i, r: i.t.role === "legumineuse" ? regleTemps(e.cuisine, "cuire", al.nom, i.t.type) : regleTemps(e.cuisine, "eau", al.nom, i.t.type) };
    });
    const duree = Math.max(10, ...avecTemps.map(({ r }) => r.minutes[1]));
    const dureeMin = Math.max(5, ...avecTemps.map(({ r }) => r.minutes[0]));
    const indicatif = avecTemps.some(({ r }) => !r.source);
    const lait = cuisines.find((i) => i.usage === "liquide");
    const quoiBase = bases.length ? liste(bases.map((b) => b.origine === "placard" ? (b.placard === "gingembre" ? `le gingembre râpé (${5 * P} g)` : b.placard === "echalote" ? `${compte(P, "échalote")} émincée${P > 1 ? "s" : ""}` : `${texteOignons(P)} émincé`) : `${qte(b)}, émincé`)) : "";
    if (quoiBase) {
      taches.push({ id: "base", groupe: "longue", prep: DECOUPE_MIN, cuisson: [5, 8], active: false,
        texte: `Dans une casserole, faites revenir ${quoiBase} avec ${grasPour(cacBase)}, 5 à 8 min à feu moyen (temps indicatif)${texteEpices ? `, avec ${texteEpices} pour la dernière minute` : ""}.` });
    }
    const textesMijoter = avecTemps.map(({ i }) => i.t.role === "legumineuse" && i.achat?.startsWith("≈") ? `${i.nom} (${i.achat.slice(2).replace(/ sec$/, "")}, poids sec, rincé${/^lentille/.test(i.nom) ? "es" : "s"})` : i.t.role === "legumineuse" && i.t.etat === "sec" ? `${i.nom} (${gr(i.g)}, rincé${/^lentille/.test(i.nom) ? "es" : "s"})` : qte(i));
    if (ail) ailCuit = true;
    taches.push({ id: "mijoter", groupe: "longue", prep: DECOUPE_MIN * Math.min(3, aMijoter.length), cuisson: [dureeMin, duree], active: false, attend: quoiBase ? "base" : undefined,
      texte: `${quoiBase ? "Ajoutez" : "Dans une casserole, mettez"}, en petits morceaux : ${liste(textesMijoter) || "les légumes"}${lait ? `, et ${qte(lait)}` : ""}. Couvrez d'eau juste à hauteur et laissez frémir à couvert ${texteMinutes([dureeMin, duree])}${indicatif ? " (temps en partie indicatif)" : ""}, jusqu'à ce que tout soit tendre.${aFinir.length ? ` Pour les 3 dernières minutes : ${liste(aFinir.map(qte))}.` : ""}${ail ? " Pour les 2 dernières minutes : la moitié de l'ail." : ""} Ce qui passe dans l'eau (minéraux, une partie des vitamines) est mangé avec la soupe.`,
      source: avecTemps.find(({ r }) => r.source)?.r.source });
    for (const p of cuisines.filter((i) => i.technique === "poche" && i.origine === "plat")) {
      const r = regleTemps(e.cuisine, "poche", alDe(p).nom, p.t.type);
      taches.push({ id: "poche-" + p.code, groupe: "fin", prep: 1, cuisson: r.minutes, active: false,
        texte: `Avant de mixer, retirez une louche de soupe dans une petite casserole et faites-y pocher en morceaux, ${texteMinutes(r.minutes)}${r.source ? "" : " (temps indicatif)"} : ${qte(p)}. ${p.t.type === "poisson" ? "La chair doit être opaque et se détacher (63 °C à cœur)." : p.t.type === "volaille" ? "74 °C à cœur." : "La chair doit être nacrée et opaque."}`, source: r.source });
      if (p.t.type === "poisson") expl(securite, "Poisson : 63 °C à cœur, ou une chair opaque qui se détache.", "foodsafety-temperatures");
      if (p.t.type === "volaille") expl(securite, "Volaille : 74 °C à cœur.", "foodsafety-temperatures");
    }
    taches.push({ id: "mixer", groupe: "fin", prep: 0, cuisson: [2, 2], active: true, attend: "mijoter", texte: "Mixez finement. Ajoutez un peu d'eau chaude si c'est trop épais." });
  }

  // Préparations à froid : graines à griller, légumes crus, sauce.
  const aGriller = cuisines.filter((i) => i.technique === "griller");
  if (aGriller.length) {
    const r = regleTemps(e.cuisine, "griller", "", "");
    taches.push({ id: "griller", groupe: "froid", prep: 0, cuisson: r.minutes, active: true,
      texte: `Faites griller à sec dans une petite poêle, à feu moyen, ${texteMinutes(r.minutes)} en remuant souvent, et retirez dès que ça sent bon : ${liste(aGriller.map(qte))}.`, source: r.source });
  }
  const crus = cuisines.filter((i) => i.technique === "cru" && i.origine === "plat" && (i.t.role === "legume" || (i.t.role === "fruit" && i.t.type !== "agrume" && i.t.type !== "sec")) && i.t.type !== "seche" && i.usage !== "base");
  if (crus.length) {
    taches.push({ id: "crus", groupe: "froid", prep: DECOUPE_MIN * Math.min(3, crus.length), cuisson: [0, 0], active: false,
      texte: `Lavez et coupez${crus.some((i) => i.t.type === "feuille") ? " (les feuilles en lanières)" : ""}, à servir cru : ${liste(crus.map(qte))}.` });
  }
  if (avecSauce) {
    const elements = [
      moutarde ? qte(moutarde) : null,
      acide ? qte(acide) : null,
      gras && cacSauce ? `${nomGras} (${texteCuilleres(cacSauce * P)})` : null,
      ail && !ailCuit ? "l'ail écrasé" : null,
      ...basesPlacard.filter((b) => b.technique === "cru").map((b) => `${b.nom} ciselé (${b.quantite?.replace(/, ciselé$/, "")})`),
      umamiLiquide && umamiAjoute ? qte(umamiAjoute) : null,
      ...cuisines.filter((i) => i.usage === "sauce").map(qte),
    ].filter(Boolean);
    if (elements.length >= 2) {
      taches.push({ id: "sauce", groupe: "froid", prep: 2, cuisson: [0, 0], active: false,
        texte: `Sauce : mélangez ${liste(/** @type {string[]} */ (elements))}.${moutarde ? " La moutarde aide l'huile et l'acide à se lier." : ""}` });
    }
  }
  const texteMoutarde = gMoutardePoudre > 0
    ? ` Si vous en avez, saupoudrez ${String(Math.max(0.5, Math.round(gMoutardePoudre * 2) / 2)).replace(".", ",")} g de moutarde en poudre ou de graines de moutarde moulues (rayon épices) ${format === "veloute" ? "dans le velouté" : `sur : ${liste(chouxLongs.map((i) => i.nom))}`}.`
    : "";

  // --- Sel : budget de 1,5 g par plat, sel des ingrédients compris (règle 15) -----------------------------
  let selIngredients = 0, selInconnu = false;
  for (const i of cuisines) {
    if (i.usage === "sel") continue;
    const t = teneur(e.cat, alDe(i), "sel");
    if (t.type === "mesure") selIngredients += (t.n * i.g) / 100;
    else if (t.type === "inconnu" && !i.t.petit) selInconnu = true;
  }
  const selPlat = cuisines.find((i) => i.usage === "sel");
  let selAjoute = 0;
  if (format !== "sucre") {
    const reste = Math.max(0, BUDGET_SEL_G * P - selIngredients - (selPlat?.g ?? 0));
    selAjoute = reste < 0.2 * P ? 0 : Math.floor(reste * 10) / 10;
    if (selAjoute > 0 && !selPlat && e.placard.has("sel")) {
      const p = e.cuisine.placard.find((/** @type {any} */ x) => x.id === "sel");
      const s = duPlacard(e, p, selAjoute, "sel", `${String(selAjoute).replace(".", ",")} g au plus`, "pret");
      if (s) cuisines.push(s);
    }
    const total = Math.round((selIngredients + (selPlat?.g ?? 0) + selAjoute) * 10) / 10;
    const v = (/** @type {number} */ x) => String(Math.round(x * 10) / 10).replace(".", ",");
    const parPart = P > 1 ? `, soit ${v(total / P)} g par personne` : "";
    if (selAjoute > 0) expl(gout, `Sel : ${texteSel(selAjoute)} au plus, à ajouter après avoir goûté. Avec celui des ingrédients, le plat reste à ${v(total)} g${parPart}, dans le repère de 1,5 g par assiette (l'OMS (Organisation mondiale de la santé) conseille moins de 5 g par jour).`, "oms-sel");
    else expl(gout, `Pas de sel à ajouter : les ingrédients en apportent déjà ${v(selIngredients)} g${selInconnu ? " au moins" : ""}${P > 1 ? ` pour ${P} personnes` : ""}. Repère : 1,5 g par assiette ; l'OMS (Organisation mondiale de la santé) conseille moins de 5 g par jour.`, "oms-sel");
  }

  // --- Explications : goût -----------------------------------------------------------------------------------
  const glutamate = [...new Set(cuisines.filter((i) => i.t.umami === "glutamate" || i.t.umami === "les_deux").map((i) => i.nom))];
  const nucleotides = [...new Set(cuisines.filter((i) => i.t.umami === "nucleotide" || i.t.umami === "les_deux").map((i) => i.nom))];
  if (glutamate.length && nucleotides.length)
    expl(gout, `Umami renforcé (${liste(glutamate.slice(0, 2))} pour le glutamate, ${liste(nucleotides.slice(0, 2))} pour les nucléotides) : ensemble, leur goût est environ 8 fois plus fort, ce qui permet de saler moins.`, "kurihara-2015");
  else if (glutamate.length) expl(gout, `Umami (${liste(glutamate.slice(0, 2))}) : ce goût donne de la profondeur au plat et permet de saler moins.`, "kurihara-2015");
  if (acide && format !== "sucre") expl(gout, `Acide à la fin (${acide.nom}, ${acide.quantite ?? gr(acide.g)}) : il renforce le salé et rend le plat plus agréable.`, "hara-2023");
  if (herbe && chaud) expl(gout, `Herbe fraîche ajoutée hors du feu, au dernier moment (${herbe.nom}) : la chaleur la ternit et lui fait perdre ses arômes frais.`, "gluchowski-2021");
  const quoiCroquant = croquant ? croquant.nom : liste(crusCroquants.map((i) => i.nom).slice(0, 2));
  if (quoiCroquant && (format === "veloute" || chaud)) expl(gout, `Contraste de textures (${quoiCroquant}) : les plats qu'on aime associent souvent le fondant et le croquant.`, "pellegrino-2019");
  const legumesDistincts = new Set(cuisines.filter((i) => i.t.role === "legume" && i.origine === "plat" && i.t.type !== "aromatique").map((i) => i.nom));
  if (legumesDistincts.size >= 2) expl(gout, `${legumesDistincts.size} légumes différents : la variété fait manger plus de légumes (48 g de plus avec trois légumes qu'avec un seul).`, "meengs-2012");
  const masseAmere = plat.filter((i) => i.t.amer).reduce((s, i) => s + i.g, 0);
  if (masse > 0 && masseAmere / masse >= PART_AMERE) {
    const leviers = [];
    if (cuisines.some((i) => (i.t.role === "fruit" && i.t.type !== "agrume") || /^(carotte|courge|potiron|patate douce|oignon|betterave)/.test(i.nom))) leviers.push("une note sucrée");
    if (cuisines.some((i) => i.t.umami && (i.t.affine || i.t.type === "sauce_salee" || i.t.type === "condiment" || /^(feta|anchois)/.test(i.nom)))) leviers.push("du salé (umami)");
    if (plat.some((i) => i.t.amer && ["four", "poele"].includes(i.technique))) leviers.push("une cuisson qui adoucit (rôtir, poêler)");
    if (leviers.length >= 2) expl(gout, `Légumes amers adoucis par ${liste(leviers)}.`, "sharafi-2013");
    else {
      const manque = [
        leviers.includes("une note sucrée") ? "" : "une note sucrée (oignon fondu, carotte, un fruit)",
        leviers.includes("du salé (umami)") ? "" : "un peu de fromage affiné (parmesan, feta)",
      ].filter(Boolean);
      const amers = liste([...new Set(plat.filter((i) => i.t.amer).map((i) => i.nom))]);
      avertissements.push(`Beaucoup de légumes amers (${amers})${leviers.length ? ` : ${leviers[0]} aide déjà ; pour adoucir encore` : " : pour les adoucir"}, ajoutez si vous pouvez ${manque.join(" ou ")}.`);
    }
  }

  // --- Explications : nutriments -----------------------------------------------------------------------------
  const carotenoides = plat.filter((i) => i.t.carotenoide && i.t.role === "legume" || (i.t.carotenoide && i.t.role === "feculent"));
  const grasTotal = cuisines.filter((i) => i.t.role === "graisse").reduce((s, i) => s + i.g, 0)
    + cuisines.filter((i) => i.t.role !== "graisse").reduce((s, i) => s + (mesure(e.cat, alDe(i), "lipides") * i.g) / 100, 0);
  if (carotenoides.length && grasTotal >= GRAS_MIN_CAROTENOIDES_G * P)
    expl(nutriments, `Un peu de matière grasse avec les légumes orange, rouges ou vert foncé (${liste(carotenoides.map((i) => i.nom).slice(0, 3))}) : 3 g d'huile suffisent pour mieux absorber leurs caroténoïdes (provitamine A).`, "goltz-2012");
  if (cuisines.some((i) => /^tomate/.test(i.nom) && ["four", "poele", "mijoter"].includes(i.technique)))
    expl(nutriments, "Tomate cuite avec un peu d'huile : la chaleur rend son lycopène plus disponible, même si elle perd un peu de vitamine C.", "dewanto-2002");
  const ferMg = plat.filter((i) => ["legumineuse", "legume", "feculent"].includes(i.t.role)).reduce((s, i) => s + mesure(e.cat, alDe(i), "fer") * i.g / 100, 0);
  const vitCcrue = cuisines.filter((i) => ["cru", "pret"].includes(i.technique) && mesure(e.cat, alDe(i), "vit_c") * i.g / 100 >= 5);
  if (ferMg >= 1 && vitCcrue.length)
    expl(nutriments, `Vitamine C au même repas, apportée par des aliments crus (${liste(vitCcrue.map((i) => i.nom).slice(0, 3))}) : elle aide à absorber le fer végétal.`, "fer-vitc");
  if (cuisines.some((i) => i.technique === "vapeur" && i.origine === "plat"))
    expl(nutriments, "Cuisson à la vapeur : elle garde plus de vitamine C et de folates que l'eau bouillante.", "folates-cuisson");
  if (gMoutardePoudre > 0)
    expl(nutriments, `Moutarde en poudre sur les choux cuits (${liste(chouxLongs.map((i) => i.nom))}) : son enzyme résiste mieux à la chaleur et relance la formation de sulforaphane (4,6 fois plus absorbé dans une étude).`, "okunade-2018");
  else if (chouxCoupes.length && chouxCoupes.every((i) => ["vapeur", "poele"].includes(i.technique)))
    expl(nutriments, `Choux coupés tôt et cuits peu de temps (${liste(chouxCoupes.map((i) => i.nom))}) : l'enzyme qui forme le sulforaphane n'est pas détruite.`, "okunade-2018");

  if (tacheAil && !ailCuit) {
    tacheAil.texte = `Écrasez l'ail (${ail?.quantite ?? compte(P, "gousse")}) : il sera mangé cru.`;
    tacheAil.repos = 0;
  }
  if (ail) expl(nutriments, ailCuit
    ? "Ail écrasé en premier et reposé 10 min, chauffé 2 à 3 min au plus, une partie gardée crue : ses composés soufrés sont mieux préservés."
    : "Ail écrasé et mangé cru : ses composés soufrés sont préservés.", "lpi-ail");

  // --- Assemblage final ---------------------------------------------------------------------------------------
  // Velouté : les céréales cuites à part vont au fond du bol, ce qui est poché va dessus.
  const accompagnement = format === "plaque" ? cuisines.filter((i) => (i.technique === "cuire" || i.technique === "deja_cuit") && i.t.type !== "avoine") : [];
  const sousVeloute = format === "veloute" ? cuisines.filter((i) => i.technique === "cuire" && i.t.role !== "legumineuse") : [];
  const debut = format === "veloute" ? (sousVeloute.length ? `Mettez au fond du bol : ${liste(sousVeloute.map(qte))}. Versez le velouté par-dessus` : "Servez le velouté") : format === "plaque" ? `Sortez la plaque et servez${accompagnement.length ? ` avec : ${liste(accompagnement.map(qte))}` : ""}` : format === "sucre" ? "Dressez dans un bol" : format === "salade" ? "Dans un saladier, réunissez tout" : format === "poelee" ? "Hors du feu, servez" : "Dressez le bol, la base au fond et le reste par petits tas";
  /** @type {string[]} */
  const dessus = [];
  const garnitures = cuisines.filter((i) => i.origine === "plat" && i.technique !== "griller" &&
    (i.usage === "garniture" || i.usage === "condiment" || (i.technique === "pret" && ["laitier", "proteine", "oleagineux"].includes(i.t.role)) || (i.t.role === "fruit" && (i.t.type === "sec" || format === "sucre")) || i.t.type === "avocat" || i.t.type === "seche"));
  // Dans un velouté, une vraie portion de crudités se sert à côté plutôt que sur la soupe.
  const aCoteFin = format === "veloute" ? garnitures.filter((i) => i.t.role === "legume" && i.technique === "cru" && i.g / P > 30) : [];
  for (const i of garnitures) if (!aCoteFin.includes(i)) dessus.push(qte(i));
  // Filet de sécurité : un aliment du plat qu'aucune étape ne nomme est ajouté à la fin.
  const dejaNommes = [...taches.map((t) => t.texte), debut, ...dessus].join(" ").toLowerCase();
  for (const i of cuisines.filter((x) => x.origine === "plat" && !aCoteFin.includes(x) && !dejaNommes.includes(x.nom.toLowerCase()))) dessus.push(qte(i));
  if (format === "veloute") for (const i of cuisines.filter((x) => x.origine === "plat" && (x.technique === "poche" || (estProteine(x) && ["poele", "brouille", "rechauffer"].includes(x.technique))))) dessus.push(qte(i));
  if (umamiAjoute && !umamiLiquide) dessus.push(qte(umamiAjoute));
  if (herbe) dessus.push(qte(herbe));
  if (croquant) dessus.push(qte(croquant));
  const avecLaSauce = avecSauce && taches.some((t) => t.id === "sauce");
  if (ail && ailCuit) dessus.push("l'autre moitié de l'ail, crue");
  else if (ail && !avecLaSauce) dessus.push("l'ail écrasé, cru");
  if (poivre) dessus.push("le poivre, moulu au dernier moment");
  let texteFin = debut + "." + texteMoutarde;
  if (avecLaSauce) texteFin += " Versez la sauce.";
  else if (acide) texteFin += ` Arrosez ${de(acide.nom)} (${acide.quantite ?? gr(acide.g)}).`;
  if (dessus.length) texteFin += ` Ajoutez : ${liste(dessus)}.`;
  if (aCoteFin.length) texteFin += ` À côté : ${liste(aCoteFin.map(qte))}.`;
  if (selAjoute > 0) texteFin += ` Goûtez, puis salez si besoin : ${texteSel(selAjoute)} au plus.`;

  // À plusieurs, la poêle ou la plaque se remplit : serrés, les aliments rendent leur eau au lieu de dorer.
  if (P >= 3 && cuisines.some((i) => i.technique === "poele" || i.technique === "tomber"))
    avertissements.push(`Pour ${P} personnes, prenez une grande poêle ou faites cuire en deux fois : trop serrés, les aliments rendent leur eau et dorent mal.`);
  if (P >= 3 && cuisines.some((i) => i.technique === "four"))
    avertissements.push(`Pour ${P} personnes, prenez deux plaques si les morceaux ne tiennent pas en une seule couche : serrés, ils cuisent à la vapeur au lieu de dorer.`);

  const { etapes, total, actif } = ordonner(taches, texteFin);
  const depasse = e.minutes ? Math.max(0, total - e.minutes) : 0;

  // Titre : les trois aliments principaux du plat (hors petites quantités).
  const principaux = plat.filter((i) => !i.t.petit && i.technique !== "long").sort((a, b) => b.g - a.g).slice(0, 3).map((i) => i.nom);
  const titre = `${FORMATS[format]}${format === "sucre" ? "" : ` ${modele.nom}`} : ${liste(principaux)}`;

  return {
    id: `${format}-${modele.id}`,
    format, formatNom: FORMATS[format],
    modele: modele.id, modeleNom: modele.nom,
    titre,
    total, actif,
    depasse,
    ingredients: cuisines.filter((i) => epicesUtilisees || i.usage !== "cuisson" || i.origine === "plat"),
    etapes,
    gout, nutriments, securite,
    avertissements: [...new Set(avertissements)],
    aCote: [],
    sel: { ajoute: selAjoute, ingredients: Math.round(selIngredients * 100) / 100, inconnu: selInconnu },
    personnes: P,
  };
}

/** L'aliment est-il décrit cuit par Ciqual (et donc cuit dans la recette pour obtenir cet état) ? @param {Ingredient} i */
function cuitCiqual(i) {
  return i.ligne === "1" && i.technique !== "cru" && i.technique !== "pret";
}

/**
 * Propose jusqu'à trois recettes pour le plat, du meilleur choix au moins bon. Celles qui tiennent dans le temps
 * passent avant ; si aucune ne tient, la plus rapide est gardée, avec le dépassement indiqué.
 * @param {Entree} e
 * @returns {{ recettes: Recette[], autres: Recette[], aCote: string[], ignores: string[] }}
 */
export function genererRecettes(e) {
  const { items, aCote, ignores } = preparerPlat(e);
  if (!items.length) return { recettes: [], autres: [], aCote, ignores };
  const formats = formatsPossibles(items, e);
  // Le format se choisit sur la part d'une personne ; la recette multiplie ensuite les quantités.
  const personnes = Math.min(PERSONNES_MAX, Math.max(1, Math.round(e.personnes ?? 1)));
  const itemsPlat = personnes === 1 ? items : items.map((x) => ({ ...x, g: x.g * personnes }));
  /** @type {Recette[]} */
  const toutes = [];
  const modelesPris = new Set();
  for (const { format, score } of formats) {
    const modele = format === "sucre" ? { id: "sucre", nom: "", attire: "", graisse: [], base: [], cuisson: [], umami: [], acide: [], finition: [], croquant: ["amandes", "noix", "noisettes", "graines_courge"] } : choisirModele(items, e, modelesPris);
    const r = construire(e, itemsPlat, format, modele, personnes);
    // Une plaque sans aliment du plat au four (seulement l'oignon) n'a pas de sens.
    if (format === "plaque" && !r.ingredients.some((i) => i.origine === "plat" && i.technique === "four")) continue;
    modelesPris.add(modele.id);
    toutes.push(Object.assign(r, { score }));
  }
  for (const r of toutes) r.aCote = aCote;
  const tiennent = toutes.filter((r) => r.depasse === 0);
  const choisies = (tiennent.length ? tiennent : toutes.slice().sort((a, b) => a.total - b.total).slice(0, 1)).slice(0, 3);
  // Les autres façons de cuisiner le plat restent proposées, même si elles dépassent le temps.
  const autres = toutes.filter((r) => !choisies.includes(r)).sort((a, b) => a.depasse - b.depasse || (b.score ?? 0) - (a.score ?? 0));
  return { recettes: choisies, autres, aCote, ignores };
}

// ---------------------------------------------------------------------------------------------------------------
// Ce que la recette apporte, après cuisson.

/** Nutriments que la cuisson ne détruit pas : seul le poids change (eau), et les quantités suivent l'état Ciqual. */
const STABLES = new Set(["proteines", "fibres", "glucides", "amidon", "sucres", "polyols", "glucose", "fructose", "saccharose", "lactose", "maltose", "galactose", "lipides", "energie_kcal"]);
/** Minéraux : la chaleur ne les détruit pas ; ils ne partent qu'avec l'eau ou le jus de cuisson. */
const MINERAUX = new Set(["calcium", "magnesium", "potassium", "phosphore", "fer", "zinc", "iode", "selenium", "cuivre", "manganese", "sodium", "sel", "chlorure"]);
/** Masse en dessous de laquelle un ingrédient (épice, herbe séchée, sel) de teneur inconnue est négligé. */
export const PINCEE_G = 2;
/** Part d'un nutriment sous laquelle un aliment sans facteur n'empêche pas de donner un chiffre après cuisson. */
export const PART_NEGLIGEABLE = 0.05;

/**
 * @typedef {Object} Apport
 * @property {number} avant total avant cuisson (teneurs mesurées)
 * @property {number} apres total après cuisson, avec les facteurs connus (les aliments sans facteur comptent tels quels)
 * @property {string[]} sansFacteur aliments chauffés, apportant au moins 5 % du total, dont la perte n'est pas chiffrée
 * @property {number} partSansFacteur part du total apportée par des aliments chauffés sans facteur (0 à 1)
 * @property {number} inconnus ingrédients de plus de 2 g dont Ciqual ne connaît pas la teneur
 * @property {boolean} chiffre le chiffre après cuisson est fiable (pertes connues pour au moins 95 % du total)
 * @property {"table" | "stable" | "aucune"} methode table de rétention, nutriment stable à la cuisson, ou cuisson sans effet (rien n'est chauffé)
 * @property {boolean} estimationBasse un aliment mijote dans l'eau qu'on mange (velouté) : il est compté comme bouilli et égoutté
 * @property {{ nom: string, q: number }[]} parIngredient ce qu'apporte chaque ingrédient après cuisson, du plus au moins
 */

/**
 * Total d'un nutriment dans la recette, avant et après cuisson (méthode EuroFIR : masse × teneur × facteur,
 * facteur plafonné à 1 ; aucun facteur pour un aliment cru ou que Ciqual décrit déjà dans l'état obtenu).
 * @param {Recette} recette
 * @param {Catalogue} cat
 * @param {Map<number, Aliment>} parCode
 * @param {any} retention
 * @param {string} id
 * @returns {Apport}
 */
export function apport(recette, cat, parCode, retention, id) {
  const def = cat.nutriments[id];
  const stable = STABLES.has(id);
  let avant = 0, apres = 0, inconnus = 0, horsFacteur = 0, chauffe = false, estimationBasse = false;
  /** @type {Map<string, number>} */
  const sansFacteur = new Map();
  /** @type {Map<string, number>} */
  const parIngredient = new Map();
  const compter = (/** @type {string} */ nom, /** @type {number} */ q) => parIngredient.set(nom, (parIngredient.get(nom) ?? 0) + q);
  for (const i of recette.ingredients) {
    const al = parCode.get(i.code);
    if (!al) continue;
    const t = teneur(cat, al, id);
    // Une pincée (2 g au plus) de teneur inconnue ne change pas le total : elle n'est pas comptée comme inconnue.
    if (t.type === "inconnu") { if (i.g > PINCEE_G) inconnus++; continue; }
    if (t.type !== "mesure") continue;
    const q = (t.n * i.g) / 100;
    avant += q;
    if (i.ligne !== "1") chauffe = true;
    if (stable) { apres += q; compter(i.nom, q); continue; }
    // Griller à sec (graines, noix) : sans eau ni jus, les minéraux restent ; aucune table ne chiffre les vitamines.
    const f = i.technique === "griller" && MINERAUX.has(id) ? 1 : facteur(retention, i.ligne, id, def);
    if (f === null) {
      apres += q;
      horsFacteur += q;
      sansFacteur.set(i.nom, (sansFacteur.get(i.nom) ?? 0) + q);
      compter(i.nom, q);
    } else {
      apres += q * f;
      compter(i.nom, q * f);
      if (f < 1 && i.technique === "mijoter") estimationBasse = true;
    }
  }
  const partSansFacteur = avant > 0 ? horsFacteur / avant : 0;
  // Les quantités sont pour tout le plat ; l'apport est celui d'une part.
  const P = recette.personnes ?? 1;
  return {
    avant: avant / P, apres: apres / P,
    sansFacteur: [...sansFacteur].filter(([, q]) => avant > 0 && q / avant >= PART_NEGLIGEABLE).map(([nom]) => nom),
    partSansFacteur, inconnus,
    chiffre: partSansFacteur < PART_NEGLIGEABLE,
    methode: stable ? "stable" : chauffe ? "table" : "aucune",
    estimationBasse,
    parIngredient: [...parIngredient].map(([nom, q]) => ({ nom, q: q / P })).filter((x) => x.q > 0).sort((a, b) => b.q - a.q),
  };
}

/**
 * Les ingrédients qui apportent l'essentiel d'un nutriment : du plus au moins, jusqu'à 80 % du total,
 * trois au plus, et chacun au moins 10 % du total.
 * @param {Apport} a
 * @returns {{ nom: string, part: number }[]} part de 0 à 1
 */
export function principalesSources(a) {
  const total = a.parIngredient.reduce((s, x) => s + x.q, 0);
  if (total <= 0) return [];
  /** @type {{ nom: string, part: number }[]} */
  const l = [];
  let cumul = 0;
  for (const x of a.parIngredient) {
    const part = x.q / total;
    if (part < 0.1 || l.length === 3) break;
    l.push({ nom: x.nom, part });
    cumul += part;
    if (cumul >= 0.8) break;
  }
  return l;
}
