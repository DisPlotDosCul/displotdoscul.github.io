// @ts-check
// Profil : adapte les repères ANSES à la personne (âge, repères femme ou homme, règles, ménopause, alimentation)
// et choisit les pistes à montrer (sport, quotidien, coucher, objectif). Fonctions pures : ni page, ni stockage.
// Chiffres et choix : rapport « Nutrition selon sport et rythme de vie » (26/12/2026), résumé dans docs/NUTRISTRAT.md.
// Règles de prudence : rien n'est obligatoire ; une non-réponse prend la valeur la plus haute (ou la plus prudente) ;
// la tranche de poids n'est jamais écrite, nulle part ; pas de poids ni de calories en mode « sans chiffres ».

/** @typedef {"moins18" | "18-24" | "25-49" | "50-64" | "65+"} Age */
/** @typedef {"femme" | "homme" | "nr"} Table */

/**
 * @typedef {Object} Profil
 * @property {Age | null} age
 * @property {Table | null} table repères femme, homme, ou sans réponse (« nr » : la plus haute des deux valeurs)
 * @property {"aucun" | "enceinte" | "allaite" | "menopause" | "nr" | null} etat (repères femme seulement)
 * @property {"non" | "oui" | "nsp" | "nc" | null} regles règles abondantes ? (« nsp » : je ne sais pas, « nc » : non concernée)
 * @property {"omnivore" | "vegetarien" | "vegetalien" | "nr" | null} alimentation
 * @property {"aucun" | "endurance" | "force" | "collectif" | "artistique" | "mixte" | null} activite
 * @property {"moins3" | "3-5" | "5-10" | "10-20" | "plus20" | null} heures heures d'entraînement par semaine
 * @property {string[]} situations "longues" | "double" | "soir" | "inversions"
 * @property {string[]} quotidien "assis" | "longues" | "physique" | "nuit" | "seul" | "budget" | "temps"
 * @property {"avant22" | "22-23" | "23-00" | "apres00" | "variable" | null} coucher
 * @property {"plaisir" | "longevite" | "deux" | null} objectif
 * @property {number | null} poids bas de la tranche de 10 kg (30 pour « moins de 40 kg »). Jamais affiché.
 * @property {boolean} sansChiffres la personne préfère une appli sans chiffres de poids ni de calories
 * @property {boolean} calories la personne veut voir les calories (masquées par défaut)
 */

/**
 * @typedef {Object} Question
 * @property {keyof Profil} id
 * @property {string} titre
 * @property {string} [aide]
 * @property {[string, string][]} choix valeur, libellé
 * @property {boolean} [multiple]
 * @property {"reperes" | "activite" | "quotidien"} partie
 * @property {(p: Profil) => boolean} [visible]
 */

/**
 * @typedef {Object} Repere
 * @property {number} valeur
 * @property {string} type
 * @property {string} [detail]
 * @property {string} [source]
 * @property {string} [profil] ce qui, dans le profil, a fixé cette valeur (« repères femme », « 25 ans et plus »…)
 * @property {string} [note] remarque liée au profil
 * @property {string} [noteSource]
 */

/**
 * @typedef {Object} Piste
 * @property {string} texte
 * @property {string} confiance
 * @property {string[]} sources identifiants de data/sources.json ; vide : aucune étude trouvée
 */

/** @typedef {{ id: string, titre: string, pistes: Piste[] }} Section */

/** @type {Profil} */
export const PROFIL_VIDE = Object.freeze({
  age: null, table: null, etat: null, regles: null, alimentation: null, activite: null, heures: null,
  situations: [], quotidien: [], coucher: null, objectif: null, poids: null, sansChiffres: false, calories: false,
});

/** @param {Profil} p */
export function sportChoisi(p) { return p.activite !== null && p.activite !== "aucun"; }

/** @param {Profil} p */
function reglesPossibles(p) { return p.table === "femme" && !["enceinte", "allaite", "menopause"].includes(/** @type {string} */ (p.etat)); }

/** @type {Question[]} */
export const QUESTIONS = [
  { id: "age", partie: "reperes", titre: "Quel âge avez-vous ?", choix: [["moins18", "Moins de 18 ans"], ["18-24", "18 à 24 ans"], ["25-49", "25 à 49 ans"], ["50-64", "50 à 64 ans"], ["65+", "65 ans et plus"]] },
  { id: "table", partie: "reperes", titre: "Quels repères utiliser ?",
    aide: "Quelques repères de l'ANSES (Agence nationale de sécurité sanitaire de l'alimentation, de l'environnement et du travail) diffèrent entre femmes et hommes (vitamines A, B5, B6 et E, magnésium, zinc, cuivre). Sans réponse, l'appli prend le plus haut des deux.",
    choix: [["femme", "Repères femme"], ["homme", "Repères homme"], ["nr", "Je préfère ne pas répondre"]] },
  { id: "etat", partie: "reperes", titre: "En ce moment…", visible: (p) => p.table === "femme",
    choix: [["aucun", "Rien de particulier"], ["enceinte", "Enceinte"], ["allaite", "J'allaite"], ["menopause", "Ménopausée"], ["nr", "Je préfère ne pas répondre"]] },
  { id: "regles", partie: "reperes", titre: "Vos règles sont plutôt abondantes ?", visible: reglesPossibles,
    aide: "Le fer conseillé passe de 11 à 16 mg par jour quand les règles sont abondantes. Sans certitude, l'appli prend 16 mg : viser plus haut est sans danger avec des aliments.",
    choix: [["non", "Non"], ["oui", "Oui"], ["nsp", "Je ne sais pas"], ["nc", "Non concernée"]] },
  { id: "alimentation", partie: "reperes", titre: "Vous mangez…", aide: "Sert au repère de zinc et au rappel sur la vitamine B12.",
    choix: [["omnivore", "De tout"], ["vegetarien", "Sans viande ni poisson (végétarien)"], ["vegetalien", "Rien d'origine animale (végétalien)"], ["nr", "Je préfère ne pas répondre"]] },
  { id: "activite", partie: "activite", titre: "Votre activité principale",
    choix: [["aucun", "Pas de sport régulier"], ["endurance", "Endurance (course, vélo, natation…)"], ["force", "Force, musculation"], ["collectif", "Sports collectifs ou de raquette"], ["artistique", "Danse, cirque, gym, yoga"], ["mixte", "Un peu de tout"]] },
  { id: "heures", partie: "activite", titre: "Heures d'entraînement par semaine", visible: sportChoisi,
    choix: [["moins3", "Moins de 3 h"], ["3-5", "3 à 5 h"], ["5-10", "5 à 10 h"], ["10-20", "10 à 20 h"], ["plus20", "Plus de 20 h"]] },
  { id: "situations", partie: "activite", multiple: true, titre: "Il vous arrive…", aide: "Plusieurs choix possibles.", visible: sportChoisi,
    choix: [["longues", "Des séances de plus de 1 h 30"], ["double", "Deux séances le même jour"], ["soir", "Des spectacles ou compétitions le soir"], ["inversions", "Des figures tête en bas ou des compressions du ventre"]] },
  { id: "quotidien", partie: "quotidien", multiple: true, titre: "Votre quotidien", aide: "Plusieurs choix possibles.",
    choix: [["assis", "Travail assis"], ["longues", "Longues journées"], ["physique", "Métier physique ou à la chaleur"], ["nuit", "Travail de nuit ou horaires décalés"], ["seul", "Je vis seul·e"], ["budget", "Petit budget"], ["temps", "Peu de temps pour cuisiner"]] },
  { id: "coucher", partie: "quotidien", titre: "Vous vous couchez plutôt…",
    choix: [["avant22", "Avant 22 h"], ["22-23", "Entre 22 h et 23 h"], ["23-00", "Entre 23 h et minuit"], ["apres00", "Après minuit"], ["variable", "Ça varie, ou je dors le jour"]] },
  { id: "objectif", partie: "quotidien", titre: "Ce qui compte pour vous",
    choix: [["plaisir", "Me faire plaisir"], ["longevite", "Rester en forme longtemps"], ["deux", "Les deux"]] },
];

/** Tranches de poids proposées : bas de la tranche et libellé. Le libellé ne sert qu'à la liste de choix. */
export const TRANCHES_POIDS = Object.freeze([30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130].map((bas) => [
  bas, bas === 30 ? "Moins de 40 kg" : bas === 130 ? "130 kg ou plus" : `${bas} à ${bas + 9} kg`,
]));

/**
 * Remet un profil lu sur l'appareil dans une forme sûre : toute valeur inconnue devient « sans réponse ».
 * @param {any} brut
 * @returns {Profil}
 */
export function nettoyerProfil(brut) {
  const v = brut && typeof brut === "object" ? brut : {};
  /** @type {any} */
  const p = { ...PROFIL_VIDE, situations: [], quotidien: [] };
  for (const q of QUESTIONS) {
    const permis = new Set(q.choix.map(([c]) => c));
    if (q.multiple) p[q.id] = Array.isArray(v[q.id]) ? [...new Set(v[q.id].filter((/** @type {unknown} */ x) => typeof x === "string" && permis.has(x)))] : [];
    else p[q.id] = typeof v[q.id] === "string" && permis.has(v[q.id]) ? v[q.id] : null;
  }
  p.poids = TRANCHES_POIDS.some(([bas]) => bas === v.poids) ? v.poids : null;
  p.sansChiffres = v.sansChiffres === true;
  p.calories = v.calories === true && !p.sansChiffres;
  if (p.sansChiffres) p.poids = null;
  return p;
}

/**
 * Le profil tel qu'il compte : une réponse à une question masquée est oubliée (par exemple l'état « ménopausée »
 * après un passage aux repères homme), la tranche de poids ne sert ni avant 18 ans ni en mode sans chiffres.
 * @param {Profil} p
 * @returns {Profil}
 */
export function effectif(p) {
  /** @type {any} */
  const e = { ...nettoyerProfil(p) };
  for (const q of QUESTIONS) if (q.visible && !q.visible(e)) e[q.id] = q.multiple ? [] : null;
  if (e.age === "moins18" || e.sansChiffres) e.poids = null;
  return e;
}

/** Vrai si le profil a au moins une réponse ou un réglage. @param {Profil} p */
export function profilRempli(p) {
  const e = nettoyerProfil(p);
  return QUESTIONS.some((q) => (q.multiple ? /** @type {string[]} */ (e[q.id]).length > 0 : e[q.id] !== null)) || e.poids !== null || e.sansChiffres || e.calories;
}

// ---------- Repères ----------

/** Valeurs qui diffèrent entre femmes et hommes : ANSES 2021, tableaux 2 et 3. La valeur homme est toujours la plus haute. */
export const PAR_SEXE = Object.freeze({
  vit_a: { homme: 750, femme: 650 },
  vit_e: { homme: 10, femme: 9 },
  vit_b5: { homme: 6, femme: 5 },
  vit_b6: { homme: 1.7, femme: 1.6 },
  magnesium: { homme: 380, femme: 300 },
  cuivre: { homme: 1.9, femme: 1.5 },
  zinc: { homme: 11.7, femme: 9.3 },
});

/** Zinc pour 900 mg de phytates par jour (ANSES 2021, tableau 3), retenu pour une alimentation végétarienne. */
export const ZINC_PHYTATES_900 = Object.freeze({ homme: 14, femme: 11 });

/** Énergies de référence de l'ANSES (kcal par jour) : adultes (2016), plus de 65 ans (2019, tableau 1). */
export const ENERGIE_REF = Object.freeze({ homme: 2600, femme: 2100 });
export const ENERGIE_REF_65 = Object.freeze({ homme: 2308, femme: 1877.8 });
/** Poids de référence de l'ANSES après 65 ans (kg, 2019, tableau 2), pour 1 g de protéines par kilo. */
export const POIDS_REF_65 = Object.freeze({ homme: 65.1, femme: 55.6 });

const KJ_PAR_KCAL = 4.184;
/** Facteur des lipides du règlement européen 1169/2011 (kJ par gramme), déjà utilisé pour les repères d'oméga. */
const KJ_PAR_G_LIPIDE = 37;

/**
 * Arrondi à n chiffres significatifs, comme les repères publiés (1,1 mg ; 0,88 mg ; 17,4 mg).
 * @param {number} x
 * @param {number} n
 */
export function chiffresSignificatifs(x, n) {
  return Number(Number(x.toPrecision(n)).toPrecision(15));
}

/**
 * Repères qui suivent l'énergie : B1 (0,1 mg/MJ), B3 (1,6 mg EN/MJ), oméga-3 ALA (1 % de l'énergie),
 * acide linoléique (4 %) et protéines (bas de la fourchette, 10 % de l'énergie). Calculs de l'appli.
 * @param {number} kcal
 */
export function selonEnergie(kcal) {
  const mj = (kcal * KJ_PAR_KCAL) / 1000;
  return {
    vit_b1: chiffresSignificatifs(mj * 0.1, 2),
    vit_b3: chiffresSignificatifs(mj * 1.6, 3),
    ag_ala: chiffresSignificatifs((kcal * KJ_PAR_KCAL * 0.01) / KJ_PAR_G_LIPIDE, 2),
    ag_linoleique: chiffresSignificatifs((kcal * KJ_PAR_KCAL * 0.04) / KJ_PAR_G_LIPIDE, 3),
    proteines: chiffresSignificatifs((kcal * 0.1) / 4, 3),
  };
}

/** @param {number} x */
const fr = (x) => String(x).replace(".", ",");

/** Milieu de la tranche de poids, pour les calculs en grammes. @param {number} bas */
export function milieuTranche(bas) { return bas + 5; }

/** Vrai si les quantités sportives s'appliquent à cette personne (adulte, sport choisi). @param {Profil} e profil effectif */
function sportifAdulte(e) { return sportChoisi(e) && e.age !== "moins18"; }

/**
 * Les repères à utiliser à la place de ceux de data/nutriments.json, seulement ceux qui changent.
 * @param {Profil} brut
 * @param {Record<string, any>} defs définitions d'origine (data/nutriments.json, clé « nutriments »)
 * @returns {Record<string, Repere>}
 */
export function reperesAdaptes(brut, defs) {
  const e = effectif(brut);
  const s = e.table === "femme" ? "femme" : "homme"; // « homme » = la plus haute des deux valeurs
  const senior = e.age === "65+";
  const table = e.table === "femme" ? "repères femme" : e.table === "homme" ? "repères homme" : null;
  const sansChiffres = e.sansChiffres;
  /** @type {Record<string, Repere>} */
  const sortie = {};
  /**
   * @param {string} id
   * @param {Partial<Repere>} champs
   */
  const poser = (id, champs) => {
    const origine = defs[id]?.repere;
    if (!origine) return;
    const r = { ...origine, ...champs };
    if (r.valeur !== origine.valeur || r.detail !== origine.detail || r.type !== origine.type || r.source !== origine.source || r.profil || r.note) sortie[id] = r;
  };

  // Vitamines et minéraux qui diffèrent selon le sexe.
  for (const [id, v] of Object.entries(PAR_SEXE)) {
    if (id === "zinc") continue;
    if (table) poser(id, { valeur: v[s], profil: table });
  }
  // Zinc : selon le sexe et les phytates de l'alimentation.
  const vege = e.alimentation === "vegetarien" || e.alimentation === "vegetalien";
  if (vege) {
    poser("zinc", {
      valeur: ZINC_PHYTATES_900[s], source: "anses-2021-avis", profil: "alimentation végétarienne" + (table ? ", " + table : ""),
      detail: "homme 14, femme 11 mg pour 900 mg de phytates par jour : colonne retenue pour une alimentation végétarienne, riche en céréales complètes et en légumineuses (choix de l'appli)",
    });
  } else if (table) poser("zinc", { valeur: PAR_SEXE.zinc[s], profil: table });

  // Calcium : 1000 mg de 18 à 24 ans, 950 mg ensuite.
  if (e.age === "18-24") poser("calcium", { valeur: 1000, profil: "18 à 24 ans" });
  else if (e.age === "25-49" || e.age === "50-64" || senior) poser("calcium", { valeur: 950, profil: "25 ans et plus" });

  // Fer : 16 mg si règles abondantes ou incertaines, 11 mg sinon, 11 mg dès la ménopause.
  if (e.table === "femme") {
    if (e.etat === "menopause") poser("fer", { valeur: 11, source: "anses-2019-seniors", profil: "ménopause", detail: "11 mg par jour dès la ménopause" });
    else if (e.etat === "enceinte" || e.etat === "allaite") { /* pas encore pris en compte : voir avertissements() */ }
    else if (e.regles === "oui") poser("fer", { valeur: 16, source: "anses-2021-avis", profil: "règles abondantes", detail: "16 mg pour les règles abondantes, 11 mg sinon" });
    else if (e.regles === "non" || e.regles === "nc") poser("fer", { valeur: 11, source: "anses-2021-avis", profil: e.regles === "non" ? "règles faibles à modérées" : table ?? undefined, detail: "11 mg ; 16 mg pour les règles abondantes" });
    else poser("fer", { valeur: 16, source: "anses-2021-avis", profil: "abondance des règles non précisée", detail: "16 mg, la valeur des règles abondantes : sans certitude, l'appli prend la plus prudente, sans danger avec des aliments" });
  } else if (e.table === "homme") poser("fer", { valeur: 11, profil: table ?? undefined, detail: "11 mg pour un homme adulte" });

  // Repères qui suivent l'énergie de référence (B1, B3, oméga-3 ALA, acide linoléique, protéines).
  const kcal = (senior ? ENERGIE_REF_65 : ENERGIE_REF)[s];
  const qui = (s === "femme" ? "une femme" : "un homme") + (senior ? " de plus de 65 ans" : " adulte") + (table ? "" : ", la plus haute");
  const en = selonEnergie(kcal);
  const ref = e.calories ? `${fr(kcal)} kcal, énergie de référence de l'ANSES pour ${qui}` : `l'énergie de référence de l'ANSES pour ${qui}`;
  const profilEnergie = senior ? "65 ans et plus" + (table ? ", " + table : "") : table ?? undefined;
  const sourceEnergie = senior ? "anses-2019-seniors" : undefined;
  poser("vit_b1", { valeur: en.vit_b1, profil: profilEnergie, ...(sourceEnergie ? { source: sourceEnergie } : {}),
    detail: `0,1 mg par mégajoule d'énergie, calculé avec ${ref}` });
  poser("vit_b3", { valeur: en.vit_b3, profil: profilEnergie, ...(sourceEnergie ? { source: sourceEnergie } : {}),
    detail: `1,6 mg d'équivalents niacine par mégajoule d'énergie, calculé avec ${ref}` });
  poser("ag_ala", { valeur: en.ag_ala, profil: profilEnergie, ...(sourceEnergie ? { source: sourceEnergie } : {}),
    detail: `1 % de l'énergie, calculé avec ${ref}` });
  poser("ag_linoleique", { valeur: en.ag_linoleique, profil: profilEnergie, ...(sourceEnergie ? { source: sourceEnergie } : {}),
    detail: `4 % de l'énergie, calculé avec ${ref}` });

  // Protéines : 10 % de l'énergie ; 1 g par kilo après 65 ans ; 1,2 g par kilo pour un sportif adulte qui a donné sa tranche.
  const milieu = e.poids !== null ? milieuTranche(e.poids) : null;
  const sportif = sportifAdulte(e) && milieu !== null;
  if (sportif && milieu !== null) {
    const g = Math.round(1.2 * milieu); // 1,2 g/kg dépasse aussi le 1 g/kg des plus de 65 ans
    poser("proteines", { valeur: g, type: "borne basse", source: "thomas-2016", profil: "sport, tranche de poids",
      detail: "1,2 à 2 g par kilo et par jour pour les sportifs adultes ; calculé avec le milieu de votre tranche de poids" });
  } else if (senior) {
    const g = milieu !== null ? milieu : POIDS_REF_65[s];
    const avec = milieu !== null ? "le milieu de votre tranche de poids" : sansChiffres ? "le poids de référence de l'ANSES" : `le poids de référence de l'ANSES (${fr(POIDS_REF_65[s])} kg pour ${s === "femme" ? "une femme" : "un homme"})`;
    poser("proteines", { valeur: g, type: "par kilo", source: "anses-2019-seniors", profil: "65 ans et plus" + (milieu !== null ? ", tranche de poids" : ""),
      detail: `1 g par kilo et par jour après 65 ans, calculé avec ${avec}` });
  } else {
    poser("proteines", { valeur: en.proteines, profil: table ?? undefined,
      detail: `repère ANSES : 10 à 20 % de l'énergie ; ici 10 %, calculé avec ${ref}` });
  }

  // Remarques liées au profil, sans changer la valeur.
  if (senior) poser("fibres", { note: "Après 65 ans, l'ANSES juge 25 g par jour tolérables.", noteSource: "anses-2019-seniors" });
  if (e.alimentation === "vegetalien") poser("vit_b12", { note: "En alimentation végétalienne, l'ANSES signale que le manque de vitamine B12 est particulièrement fréquent : parlez-en à un médecin.", noteSource: "anses-2021-vm" });
  return sortie;
}

/**
 * Avertissements à montrer en haut du profil et dans l'explorateur.
 * @param {Profil} brut
 * @returns {{ id: string, texte: string, source: string }[]}
 */
export function avertissements(brut) {
  const e = effectif(brut);
  const a = [];
  if (e.age === "moins18") a.push({ id: "mineur", source: "anses-2021-vm",
    texte: "Les repères de l'appli sont ceux des adultes. Ceux des 15 à 17 ans sont différents, par exemple 1150 mg de calcium par jour. Avant 18 ans, l'appli ne montre ni quantités par kilo ni tranche de poids." });
  if (e.etat === "enceinte" || e.etat === "allaite") a.push({ id: "grossesse", source: "anses-2021-vm",
    texte: `${e.etat === "enceinte" ? "La grossesse n'est pas encore prise" : "L'allaitement n'est pas encore pris"} en compte : les repères affichés restent ceux d'une adulte, alors qu'une quinzaine de besoins changent pendant cette période. Les précautions alimentaires propres à la grossesse ne sont pas encore intégrées aux recettes. Demandez conseil à votre sage-femme ou à votre médecin.` });
  return a;
}

// ---------- Pistes ----------

/** Glucides par jour selon la charge (ACSM, AND et Diététistes du Canada 2016). La correspondance avec les heures est une extrapolation. */
const GLUCIDES = Object.freeze({
  moins3: { min: 3, max: 5, charge: "légère" },
  "3-5": { min: 3, max: 5, charge: "légère" },
  "5-10": { min: 5, max: 7, charge: "modérée, environ 1 h par jour" },
  "10-20": { min: 6, max: 10, charge: "élevée, 1 à 3 h par jour" },
  plus20: { min: 6, max: 10, charge: "élevée" },
});

/** @param {number} x arrondi aux 5 g, pour ne pas donner une fausse précision à partir d'une tranche de 10 kg */
const cinq = (x) => Math.round(x / 5) * 5;

/**
 * Heure limite à partir d'une heure de coucher (en heures, 24 = minuit) et d'un délai en minutes.
 * @param {number} coucher
 * @param {number} minutes
 */
export function heureAvant(coucher, minutes) {
  const t = ((coucher * 60 - minutes) % 1440 + 1440) % 1440;
  const h = Math.floor(t / 60), m = t % 60;
  return `${h} h${m ? " " + String(m).padStart(2, "0") : ""}`;
}

/** Heure de coucher prise pour le calcul : le début de la tranche (la plus prudente). */
const COUCHER = Object.freeze({ avant22: 22, "22-23": 22, "23-00": 23, apres00: 24 });

/**
 * Les pistes à montrer, par section. Les nombres liés au poids n'apparaissent qu'avec une tranche de poids,
 * jamais avant 18 ans ni en mode sans chiffres ; la tranche elle-même n'est jamais écrite.
 * @param {Profil} brut
 * @returns {Section[]}
 */
export function pistes(brut) {
  const e = effectif(brut);
  const chiffres = !e.sansChiffres && e.age !== "moins18";
  const milieu = e.poids !== null ? milieuTranche(e.poids) : null;
  const vege = e.alimentation === "vegetarien" || e.alimentation === "vegetalien";
  /** @type {Section[]} */
  const sections = [];

  // Sport.
  if (sportChoisi(e)) {
    /** @type {Piste[]} */
    const s = [];
    s.push(chiffres
      ? { texte: "Protéines : 1,2 à 2 g par kilo et par jour, la fourchette des sportifs adultes." + (milieu ? ` Avec votre tranche de poids : environ ${cinq(1.2 * milieu)} à ${cinq(2 * milieu)} g par jour.` : ""), confiance: "élevée", sources: ["thomas-2016"] }
      : { texte: "Protéines : un peu plus que la moyenne quand on s'entraîne beaucoup, avec une source de protéines à chaque repas.", confiance: "élevée", sources: ["thomas-2016"] });
    s.push(chiffres
      ? { texte: "C'est surtout le total de la journée qui compte. Repère pratique : 0,25 à 0,4 g par kilo à chaque repas, toutes les 3 à 4 heures. Le « plafond de 30 g par repas » ne tient plus : le corps se sert aussi de plus grosses prises (essai de 2023 chez 36 hommes jeunes).", confiance: "modérée", sources: ["hudson-2020", "issn-2017-timing", "trommelen-2023"] }
      : { texte: "C'est surtout le total de la journée qui compte ; répartir les protéines sur les repas est un repère pratique.", confiance: "modérée", sources: ["hudson-2020", "issn-2017-timing"] });
    if (e.heures) {
      const g = { ...GLUCIDES[e.heures] };
      if (e.heures === "plus20" && e.activite === "endurance") Object.assign(g, { min: 8, max: 12, charge: "très élevée (endurance)" });
      s.push(chiffres
        ? { texte: `Glucides : ${g.min} à ${g.max} g par kilo et par jour (charge ${g.charge}).` + (milieu ? ` Avec votre tranche de poids : environ ${cinq(g.min * milieu)} à ${cinq(g.max * milieu)} g par jour.` : "") + " Le lien entre heures par semaine et charge est une extrapolation de l'appli.", confiance: "faible (extrapolation)", sources: ["thomas-2016"] }
        : { texte: "Glucides : plus la charge d'entraînement monte, plus il en faut (féculents, pain, fruits).", confiance: "élevée", sources: ["thomas-2016"] });
    } else if (chiffres) {
      s.push({ texte: "Indiquez vos heures d'entraînement pour voir le repère de glucides.", confiance: "", sources: [] });
    }
    s.push({ texte: "Le régime cétogène et l'entraînement « à jeun de glucides » n'ont pas amélioré la performance dans les études : ils ne sont pas proposés.", confiance: "modérée", sources: ["burke-2017", "gejl-2021"] });
    if (e.activite === "artistique") {
      s.push({ texte: "Aucune étude ne porte sur l'alimentation en cirque ou en contorsion : ces pistes sont adaptées surtout de la danse (12 études, dont 11 sur le ballet).", confiance: "transparence", sources: ["rigoli-2024", "van-rens-2022"] });
      s.push({ texte: "Jours chargés (cours, répétitions, spectacles) : ne laissez pas de longues plages sans manger, prévoyez une collation riche en glucides.", confiance: "faible (extrapolation)", sources: ["rigoli-2024", "cio-2023"] });
    }
    if (vege) s.push({ texte: "Protéines végétales : avec un apport élevé, les gains musculaires sont comparables (petit essai de 10 semaines). Elles sont un peu moins bien digérées : en manger un peu plus et associer céréales et légumineuses compense.", confiance: "faible à modérée", sources: ["monteyne-2023", "pinckaers-2021"] });
    s.push({ texte: "Vitamines et minéraux en complément n'améliorent pas la performance, sauf pour corriger une carence. Fatigue qui dure ou règles abondantes : demandez à votre médecin un dosage du fer (ferritine). L'ANSES met en garde contre les compléments pour sportifs, parfois contaminés.", confiance: "élevée", sources: ["thomas-2016", "sim-2019", "anses-2016-complements"] });
    s.push({ texte: "La caféine n'est pas proposée pour la performance : l'ANSES recommande d'éviter de l'associer à l'activité physique.", confiance: "élevée", sources: ["anses-cafeine"] });
    sections.push({ id: "sport", titre: "Sport", pistes: s });

    /** @type {Piste[]} */
    const m = [];
    if (e.situations.includes("longues")) m.push({ texte: "Séances de plus de 1 h 30 : rien n'est utile sous 45 min ; de 1 h à 2 h 30 d'effort, 30 à 60 g de glucides par heure ; au-delà, jusqu'à 90 g par heure. Buvez selon la soif. Au-delà de 4 h d'effort, ne buvez pas au point de prendre du poids.", confiance: "élevée", sources: ["thomas-2016", "hew-butler-2015"] });
    if (e.situations.includes("double")) m.push(chiffres
      ? { texte: "Deux séances à moins de 8 h d'écart : rechargez vite après la première, 1 à 1,2 g de glucides par kilo et par heure pendant 4 h." + (milieu ? ` Pour vous : environ ${cinq(milieu)} à ${cinq(1.2 * milieu)} g par heure.` : ""), confiance: "élevée", sources: ["thomas-2016"] }
      : { texte: "Deux séances à moins de 8 h d'écart : mangez des glucides dès la fin de la première, puis régulièrement pendant les 4 heures suivantes.", confiance: "élevée", sources: ["thomas-2016"] });
    if (e.situations.includes("soir")) m.push({ texte: "Spectacle ou compétition le soir : un repas riche en glucides 1 à 4 h avant ; plus il est proche, plus il doit être pauvre en graisses, en fibres et en protéines, pour éviter les maux de ventre.", confiance: "élevée", sources: ["thomas-2016"] });
    if (e.situations.includes("inversions")) m.push({ texte: "Figures tête en bas ou compressions du ventre : repas plus léger et plus éloigné, petites collations entre les numéros, repas principal après. Simple règle de prudence, sans délai chiffré.", confiance: "très faible", sources: [] });
    if (m.length) sections.push({ id: "moments", titre: "Autour des séances", pistes: m });
  }

  // Quotidien.
  /** @type {Record<string, Piste>} */
  const Q = {
    assis: { texte: "Travail assis : après le repas, quelques minutes de marche limitent le pic de sucre dans le sang. Levez-vous toutes les 2 heures.", confiance: "modérée", sources: ["buffey-2022", "spf-reperes"] },
    longues: { texte: "Longues journées : prévoyez des collations faciles à emporter plutôt que de sauter un repas.", confiance: "faible (extrapolation)", sources: ["rigoli-2024"] },
    physique: { texte: "Métier physique ou à la chaleur : buvez régulièrement. Les 2 à 2,5 litres d'eau par jour de référence (aliments compris) ne suffisent plus quand il fait chaud ou que l'effort dure.", confiance: "élevée", sources: ["efsa-2017-drv"] },
    nuit: { texte: "Travail de nuit : trois prises alimentaires régulières, un repas complet avant le poste, une collation légère la nuit, un repas plus léger après. Au plus 3 cafés, et aucun dans les 6 heures avant le coucher.", confiance: "faible à modérée (avis d'experts)", sources: ["inrs-horaires", "lowden-2010"] },
    seul: { texte: "Vivre seul·e va souvent avec moins de fruits, de légumes et de poisson. Pistes : cuisiner plusieurs portions d'un coup, garder des surgelés nature et des conserves de légumineuses et de poisson.", confiance: "modérée (constat) ; faible (pistes non évaluées)", sources: ["nutr-rev-2015"] },
    budget: { texte: "Petit budget : légumineuses, fruits à coque, huiles, céréales complètes, lait, œufs, volaille, sardines en conserve et carottes ont parmi les meilleurs rapports nutriments/prix en France.", confiance: "élevée", sources: ["darmon-2015"] },
    temps: { texte: "Peu de temps : les légumes surgelés nature gardent autant de vitamines que le frais, souvent plus que le frais gardé 5 jours. Les légumineuses en conserve évitent le trempage.", confiance: "modérée à élevée", sources: ["li-2017"] },
  };
  const quotidien = e.quotidien.map((q) => Q[q]).filter(Boolean);

  // Coucher et caféine.
  if (e.coucher || e.quotidien.includes("nuit")) {
    const h = e.coucher ? COUCHER[/** @type {keyof typeof COUCHER} */ (e.coucher)] : undefined;
    const exemple = h !== undefined
      ? ` Pour un coucher à ${h === 24 ? "minuit" : h + " h"} : dernier café vers ${heureAvant(h, 528)}${e.coucher === "avant22" ? " (plus tôt si vous vous couchez avant)" : ""}.`
      : " Comptez à partir de l'heure réelle du coucher, même pour un sommeil de jour.";
    quotidien.push({ texte: "Caféine : un café (environ 107 mg) au plus tard 8 h 48 avant le coucher, une boisson d'environ 200 mg 13 h 12 avant." + exemple + " Elle raccourcit le sommeil d'environ 45 minutes en moyenne.", confiance: "modérée", sources: ["gardiner-2023"] });
    const plafond = chiffres && milieu ? Math.min(200, cinq(3 * milieu)) : 200;
    quotidien.push({ texte: `Au plus ${plafond} mg de caféine par prise${plafond < 200 ? " pour vous (3 mg par kilo, plus prudent que 200 mg)" : ""} et 400 mg par jour.`, confiance: "élevée", sources: ["efsa-2015-cafeine"] });
    if (e.table === "femme") quotidien.push({ texte: "La caféine s'élimine plus lentement pendant la grossesse et sous contraception hormonale ; l'écart n'est pas chiffré ici.", confiance: "modérée", sources: ["guest-2021"] });
  }
  if (quotidien.length) sections.push({ id: "quotidien", titre: "Au quotidien", pistes: quotidien });

  // Objectif.
  /** @type {Piste[]} */
  const o = [];
  if (e.objectif === "longevite" || e.objectif === "deux") {
    o.push({ texte: "Repères de Santé publique France : au moins 5 fruits et légumes par jour, des légumes secs au moins 2 fois par semaine, une petite poignée de fruits à coque non salés par jour, un féculent complet par jour, du poisson 2 fois par semaine dont un gras ; au plus 500 g de viande hors volaille et 150 g de charcuterie par semaine.", confiance: "élevée", sources: ["spf-reperes"] });
    o.push({ texte: "Ces repères reposent surtout sur des liens observés dans de grandes études, pas sur des preuves de cause : aucun aliment ne garantit une vie plus longue.", confiance: "transparence", sources: ["onni-2025"] });
    if (e.age === "65+") o.push({ texte: "Après 65 ans, ne réduisez pas les protéines : l'ANSES relève leur repère à 1 g par kilo et par jour.", confiance: "élevée", sources: ["anses-2019-seniors"] });
  }
  if (e.objectif === "plaisir" || e.objectif === "deux") o.push({ texte: "Commencez par améliorer un plat que vous aimez déjà, plutôt que de tout changer.", confiance: "faible à modérée", sources: ["spf-ameliorer"] });
  if (o.length) sections.push({ id: "objectif", titre: e.objectif === "plaisir" ? "Se faire plaisir" : e.objectif === "longevite" ? "Rester en forme longtemps" : "Plaisir et forme", pistes: o });

  return sections;
}

// ---------- Signaux d'alerte (écran facultatif, réponses jamais enregistrées) ----------

/** @type {{ id: string, texte: string, contraception?: boolean, visible?: (p: Profil) => boolean, source: string }[]} */
export const SIGNAUX = [
  { id: "regles3mois", texte: "Plus de règles depuis 3 mois ou plus", contraception: true, source: "de-souza-2014",
    visible: (p) => { const e = effectif(p); return e.table === "femme" && !["menopause", "enceinte", "allaite"].includes(/** @type {string} */ (e.etat)); } },
  { id: "fracture", texte: "Une fracture de fatigue, ou un os blessé sans choc", source: "cio-2023" },
  { id: "libido", texte: "Une baisse de la libido ou des érections du matin", source: "cio-2023", visible: (p) => effectif(p).table === "homme" },
  { id: "fatigue", texte: "Une fatigue qui dure, des blessures à répétition ou un sommeil perturbé", source: "thomas-2016" },
  { id: "place", texte: "Penser à la nourriture ou au poids prend beaucoup de place dans mes journées", source: "has-2010" },
];

export const MESSAGE_SIGNAL = "Certaines réponses méritent d'en parler à un médecin, idéalement un médecin du sport, ou à une diététicienne ou un diététicien. Ce n'est pas un diagnostic, c'est une piste pour prendre soin de vous. En attendant, l'appli continue de vous proposer des recettes, sans chiffres de calories ni de poids.";
