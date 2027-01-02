import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { construireCatalogue } from "../engine/aliments.js";
import {
  nomCourt, decrire, regleTemps, facteur, ligneLegumineuse, texteSel, texteMinutes, liste, ordonner,
  genererRecettes, apport, BUDGET_SEL_G, SEL_G_PAR_CAC, TEMPS_PROPOSES,
  principalesSources, texteCuilleres, texteOignons, PERSONNES_MAX,
} from "../engine/recette.js";

const lireJson = (f) => JSON.parse(readFileSync(new URL("../data/" + f, import.meta.url), "utf8"));
const nutriments = lireJson("nutriments.json");
const cat = construireCatalogue(lireJson("aliments.json"), lireJson("familles.json"), nutriments);
const parCode = new Map(cat.aliments.map((a) => [a.code, a]));
const cuisine = lireJson("cuisine.json");
const retention = lireJson("retention.json");
const achats = lireJson("achats.json");
const sources = lireJson("sources.json").sources;
const placardDefaut = new Set(cuisine.placard.filter((p) => p.defaut).map((p) => p.id));

/** Plats d'essai : codes Ciqual, grammes, nutriment choisi dans l'explorateur. */
const PLATS = {
  lentilles: [[20587, 200, "fer"], [20059, 80, "vit_b9"], [20087, 80, "vit_c"], [15064, 10, "magnesium"], [26697, 50, "vit_d"]],
  brocoli: [[20057, 150, "vit_c"], [9341, 150, "magnesium"], [26036, 120, "epa_dha"], [20009, 100, "vit_a"]],
  courge: [[20138, 250, "vit_a"], [20589, 120, "fer"], [20218, 60, "vit_k1"], [13183, 15, "vit_c"]],
  poulet: [[36017, 130, "proteines"], [9811, 150, "glucides"], [20020, 120, "potassium"], [20041, 80, "vit_c"]],
  sucre: [[19593, 125, "calcium"], [13014, 100, "vit_c"], [15000, 20, "vit_e"]],
  pois: [[20507, 150, "fer"], [20012, 60, "vit_b9"], [20276, 100, "vit_c"], [12066, 30, "calcium"]],
  goji: [[20346, 150, "vit_k1"], [20502, 150, "fibres"], [13183, 15, "vit_c"]],
};

const entree = (nom, minutes, autres = {}) => ({
  elements: PLATS[nom].map(([code, g, nut]) => ({ code, g, nut })),
  cat, parCode, cuisine, retention, achats, minutes, placard: placardDefaut, four: true, ...autres,
});

const toutesLesRecettes = (() => {
  const l = [];
  for (const nom of Object.keys(PLATS)) {
    for (const minutes of TEMPS_PROPOSES) {
      const res = genererRecettes(entree(nom, minutes));
      for (const r of [...res.recettes, ...res.autres]) l.push({ nom, minutes, r, choisie: res.recettes.includes(r) });
    }
  }
  return l;
})();

test("données de cuisine : codes, sources, motifs et lignes de rétention existent", () => {
  for (const p of cuisine.placard) assert.ok(parCode.has(p.code), `placard ${p.id} : code ${p.code} absent de aliments.json`);
  const ids = new Set(cuisine.placard.map((p) => p.id));
  for (const m of cuisine.modeles) {
    new RegExp(m.attire, "u");
    for (const cle of ["graisse", "base", "cuisson", "umami", "acide", "finition", "croquant"])
      for (const id of m[cle]) assert.ok(ids.has(id), `modèle ${m.id} : ${id} absent du placard`);
  }
  for (const [technique, regles] of Object.entries(cuisine.temps)) {
    assert.ok(!regles[regles.length - 1].motif && !regles[regles.length - 1].types, `${technique} : la dernière règle doit être la règle par défaut`);
    for (const r of regles) {
      if (r.motif) new RegExp(r.motif, "iu");
      if (r.source) assert.ok(sources[r.source], `temps ${technique} : source ${r.source} absente`);
      assert.ok(r.minutes[0] <= r.minutes[1] && r.minutes[0] > 0, `temps ${technique} : minutes invalides`);
    }
  }
  for (const r of cuisine.par_nom) new RegExp(r.motif, "iu");
  for (const [code, l] of Object.entries(retention.lignes)) {
    assert.equal(l.pourcent.length, retention.colonnes.length, `ligne ${code}`);
    for (const v of l.pourcent) assert.ok(v === null || (v >= 0 && v <= 150), `ligne ${code} : ${v}`);
  }
});

test("nomCourt rend les noms Ciqual lisibles dans une phrase", () => {
  assert.equal(nomCourt("Lentille verte, bouillie/cuite à l'eau"), "lentille verte");
  assert.equal(nomCourt("Courge, graine, séchée"), "graines de courge");
  assert.equal(nomCourt("Poulet, filet sans peau cru"), "filet de poulet");
});

test("decrire : rôle, état et caractères tirés du nom et de la famille", () => {
  const lentille = decrire(/** @type {any} */ (parCode.get(20587)), cuisine);
  assert.equal(lentille.role, "legumineuse");
  const poulet = decrire(/** @type {any} */ (parCode.get(36017)), cuisine);
  assert.equal(poulet.role, "proteine");
  assert.equal(poulet.etat, "cru");
  const kale = decrire(/** @type {any} */ (parCode.get(20346)), cuisine);
  assert.equal(kale.type, "feuille");
  assert.ok(kale.crucifere && kale.amer);
});

test("regleTemps : règle par nom, puis par type, puis règle par défaut sans source", () => {
  assert.deepEqual(regleTemps(cuisine, "vapeur", "Brocoli, cru", "autre").minutes, [5, 5]);
  assert.equal(regleTemps(cuisine, "cuire", "Lentille verte, sèche", "lentille").source, "ndsu-legumineuses");
  assert.equal(regleTemps(cuisine, "vapeur", "Légume inconnu", "autre").source, undefined);
});

test("facteur : 1 sans cuisson, null sans ligne, plafonné à 1, erreur sur une ligne inconnue", () => {
  assert.equal(facteur(retention, "1", "vit_c", nutriments.nutriments.vit_c), 1);
  assert.equal(facteur(retention, null, "vit_c", nutriments.nutriments.vit_c), null);
  for (const code of Object.keys(retention.lignes))
    for (const id of retention.colonnes) {
      const f = facteur(retention, code, id, nutriments.nutriments[id]);
      assert.ok(f === null || (f >= 0 && f <= 1));
    }
  assert.throws(() => facteur(retention, "9999", "vit_c", nutriments.nutriments.vit_c), RangeError);
  assert.equal(facteur(retention, "3001", "vit_k1", nutriments.nutriments.vit_k1), null, "pas de colonne vitamine K");
});

test("ligneLegumineuse : durée de cuisson et eau mangée ou jetée", () => {
  assert.equal(ligneLegumineuse(20, false), "0501");
  assert.equal(ligneLegumineuse(20, true), "0502");
  assert.equal(ligneLegumineuse(60, false), "0521");
  assert.equal(ligneLegumineuse(120, true), "0542");
});

test("textes : sel, minutes, listes", () => {
  assert.equal(liste(["a"]), "a");
  assert.equal(liste(["a", "b", "c"]), "a, b et c");
  assert.equal(texteMinutes([5, 5]), "5 min");
  assert.equal(texteMinutes([15, 20]), "15 à 20 min");
  assert.match(texteSel(0.5), /pincée/);
  assert.ok(Math.abs(SEL_G_PAR_CAC - 5.825) < 1e-9);
});

test("ordonner : une cuisson qui en attend une autre commence après elle, l'assemblage est à la fin", () => {
  const { etapes, total } = ordonner([
    { id: "base", groupe: "longue", prep: 2, cuisson: [5, 8], active: false, texte: "base" },
    { id: "mijoter", groupe: "longue", prep: 2, cuisson: [15, 20], active: false, attend: "base", texte: "mijoter" },
    { id: "mixer", groupe: "fin", prep: 0, cuisson: [2, 2], active: true, attend: "mijoter", texte: "mixer" },
  ], "servir");
  const debut = (t) => /** @type {any} */ (etapes.find((x) => x.texte === t)).debut;
  assert.ok(debut("mijoter") + 2 >= debut("base") + 2 + 8, "le mijotage commence quand la base est prête");
  assert.ok(debut("mixer") >= debut("mijoter") + 2 + 20, "on mixe après le mijotage");
  assert.equal(etapes[etapes.length - 1].texte, "servir");
  assert.ok(total >= debut("mixer") + 2);
});

test("ordonner : une vapeur peut cuire pendant la sauce si cela finit plus tôt", () => {
  const { total } = ordonner([
    { id: "vapeur", groupe: "fin", prep: 2, cuisson: [10, 10], active: false, texte: "vapeur" },
    { id: "sauce", groupe: "froid", prep: 3, cuisson: [0, 0], active: false, texte: "sauce" },
  ], "servir");
  assert.ok(total <= 2 + 10 + 2, `total ${total}`);
});

test("chaque recette générée est complète, sourcée et cohérente", () => {
  assert.ok(toutesLesRecettes.length > 50);
  for (const { nom, minutes, r, choisie } of toutesLesRecettes) {
    const ou = `${nom} ${minutes} ${r.id}`;
    assert.ok(r.etapes.length >= 2, ou);
    for (const et of r.etapes) {
      assert.doesNotMatch(et.texte, /undefined|NaN|null|\[object/, `${ou} : ${et.texte}`);
      assert.doesNotMatch(et.texte, /\(\s*\)|,\s*\.|\s\./, `${ou} : ponctuation : ${et.texte}`);
      if (et.source) assert.ok(sources[et.source], `${ou} : source ${et.source}`);
      assert.ok(et.debut >= 0 && et.debut <= r.total, `${ou} : début ${et.debut} / ${r.total}`);
    }
    for (let k = 1; k < r.etapes.length; k++) assert.ok(r.etapes[k].debut >= r.etapes[k - 1].debut, `${ou} : étapes dans l'ordre`);
    for (const x of [...r.gout, ...r.nutriments, ...r.securite]) {
      assert.doesNotMatch(x.texte, /undefined|NaN/, ou);
      if (x.source) assert.ok(sources[x.source], `${ou} : source ${x.source}`);
    }
    for (const i of r.ingredients) {
      assert.ok(parCode.has(i.code), `${ou} : ${i.code}`);
      assert.ok(i.ligne === null || i.ligne === "1" || retention.lignes[i.ligne], `${ou} : ligne ${i.ligne}`);
      assert.ok(i.g > 0, `${ou} : ${i.nom} ${i.g} g`);
    }
    // Chaque aliment du plat est dans la recette.
    for (const [code] of PLATS[nom]) assert.ok(r.ingredients.some((i) => i.code === code), `${ou} : ${code} manque`);
    // Le sel ajouté ne dépasse jamais le repère de 1,5 g par plat.
    assert.ok(r.sel.ajoute + r.sel.ingredients <= BUDGET_SEL_G + 1e-9 || r.sel.ajoute === 0, `${ou} : sel ${r.sel.ajoute} + ${r.sel.ingredients}`);
    if (r.format === "sucre") assert.equal(r.sel.ajoute, 0);
    if (choisie && minutes && r.depasse === 0) assert.ok(r.total <= minutes, ou);
    assert.equal(r.depasse, minutes ? Math.max(0, r.total - minutes) : 0, ou);
    assert.ok(r.actif <= r.total, ou);
    // L'ail : la moitié cuite appelle l'autre moitié crue.
    const tout = r.etapes.map((x) => x.texte).join(" ");
    if (/la moitié de l'ail/.test(tout)) assert.match(tout, /l'autre moitié de l'ail/, ou);
    if (r.ingredients.some((i) => i.placard === "ail")) assert.match(tout, /l'ail/, `${ou} : l'ail doit servir`);
    // Les épices de la recette servent dans une étape.
    for (const i of r.ingredients.filter((x) => x.usage === "cuisson" && x.origine === "placard")) assert.ok(tout.includes(i.nom), `${ou} : ${i.nom} inutilisé`);
    // Velouté : on mixe après la cuisson.
    if (r.format === "veloute") {
      const k = r.etapes.findIndex((x) => /^Mixez/.test(x.texte));
      const j = r.etapes.findIndex((x) => /laissez frémir/.test(x.texte));
      assert.ok(k > j && j >= 0, `${ou} : mixer après frémir`);
    }
    // Une plaque a toujours un aliment du plat au four.
    if (r.format === "plaque") assert.ok(r.ingredients.some((i) => i.origine === "plat" && i.technique === "four"), ou);
  }
});

test("genererRecettes : au plus trois recettes, celles qui tiennent dans le temps d'abord", () => {
  const res = genererRecettes(entree("lentilles", 30));
  assert.ok(res.recettes.length >= 1 && res.recettes.length <= 3);
  assert.ok(res.recettes.every((r) => r.depasse === 0));
  const vite = genererRecettes(entree("poulet", 15));
  assert.equal(vite.recettes.length, 1, "aucune ne tient : la plus rapide seule");
  assert.ok(vite.recettes[0].depasse > 0);
  assert.ok(vite.autres.length >= 1);
  assert.deepEqual(genererRecettes(entree("lentilles", 30, { elements: [] })).recettes, []);
});

test("genererRecettes : sans four, pas de plaque ; un plat sucré donne un bol sucré", () => {
  for (const nom of Object.keys(PLATS)) {
    const res = genererRecettes(entree(nom, null, { four: false }));
    for (const r of [...res.recettes, ...res.autres]) assert.ok(!r.ingredients.some((i) => i.technique === "four"), `${nom} ${r.id}`);
  }
  const sucre = genererRecettes(entree("sucre", 15));
  assert.equal(sucre.recettes[0].format, "sucre");
});

test("apport : cru = pas de perte ; nutriments stables ; table de rétention ; seuil de 5 %", () => {
  const sucre = genererRecettes(entree("sucre", 15)).recettes[0];
  const c = apport(sucre, cat, parCode, retention, "calcium");
  assert.equal(c.avant, c.apres, "amandes grillées à sec : le calcium reste");
  const salade = genererRecettes(entree("pois", 15)).recettes.find((x) => x.format === "salade");
  assert.ok(salade);
  const vcSalade = apport(salade, cat, parCode, retention, "vit_c");
  assert.equal(vcSalade.methode, "aucune", "rien n'est chauffé");
  assert.equal(vcSalade.avant, vcSalade.apres);
  const r = genererRecettes(entree("brocoli", null)).recettes.find((x) => x.ingredients.some((i) => i.code === 20057 && i.ligne !== "1"));
  assert.ok(r, "une recette cuit le brocoli");
  const vc = apport(r, cat, parCode, retention, "vit_c");
  assert.ok(vc.apres < vc.avant, "la vitamine C baisse à la cuisson");
  assert.equal(vc.methode, "table");
  const p = apport(r, cat, parCode, retention, "proteines");
  assert.equal(p.apres, p.avant);
  assert.equal(p.methode, "stable");
  const k = apport(genererRecettes(entree("goji", null)).recettes[0], cat, parCode, retention, "vit_k1");
  for (const nom of k.sansFacteur) assert.ok(typeof nom === "string");
  assert.equal(k.chiffre, k.partSansFacteur < 0.05);
});

test("apport : griller à sec garde les minéraux ; un velouté est compté comme bouilli (estimation basse)", () => {
  const lentilles = genererRecettes(entree("lentilles", null)).recettes;
  const avecGraines = lentilles.find((r) => r.ingredients.some((i) => i.code === 15064 && i.technique === "griller"));
  assert.ok(avecGraines);
  const fer = apport(avecGraines, cat, parCode, retention, "fer");
  assert.ok(!fer.sansFacteur.includes("graines de courge"));
  const res = genererRecettes(entree("courge", null));
  const veloute = [...res.recettes, ...res.autres].find((r) => r.format === "veloute");
  assert.ok(veloute);
  assert.equal(apport(veloute, cat, parCode, retention, "vit_c").estimationBasse, true);
});

test("cuillères, oignons et sel en toutes lettres, sans fraction écrite en chiffres", () => {
  assert.equal(texteCuilleres(1), "1 cuillère à café");
  assert.equal(texteCuilleres(2), "2 cuillères à café");
  assert.equal(texteCuilleres(3), "1 cuillère à soupe");
  assert.equal(texteCuilleres(4), "1 cuillère à soupe et 1 cuillère à café");
  assert.equal(texteCuilleres(6), "2 cuillères à soupe");
  assert.equal(texteOignons(1), "un demi-oignon");
  assert.equal(texteOignons(2), "1 oignon");
  assert.equal(texteOignons(3), "1 oignon et demi");
  assert.equal(texteOignons(4), "2 oignons");
  for (let g = 0.1; g <= 8; g += 0.1) assert.doesNotMatch(texteSel(g), /\d\/\d|½|¼|¾/, `sel ${g} g : ${texteSel(g)}`);
  for (const { r } of toutesLesRecettes) for (const i of r.ingredients) assert.doesNotMatch(i.quantite ?? "", /\d\/\d|½|¼|¾/, `${r.titre} : ${i.nom} ${i.quantite}`);
});

test("nombre de personnes : les quantités sont multipliées, l'apport par part ne change pas", () => {
  for (const nom of ["courge", "lentilles", "poulet", "sucre"]) {
    const un = genererRecettes(entree(nom, null));
    const trois = genererRecettes(entree(nom, null, { personnes: 3 }));
    for (const r1 of [...un.recettes, ...un.autres]) {
      const r3 = [...trois.recettes, ...trois.autres].find((x) => x.id === r1.id);
      assert.ok(r3, `${nom} : ${r1.id} existe aussi pour 3 personnes`);
      assert.equal(r1.personnes, 1);
      assert.equal(r3.personnes, 3);
      // Le plat de l'explorateur est multiplié par 3.
      for (const i of r1.ingredients.filter((x) => x.origine === "plat")) {
        const j = r3.ingredients.find((x) => x.code === i.code && x.origine === "plat");
        assert.ok(j && Math.abs(j.g - 3 * i.g) < 1e-9, `${r1.id} : ${i.nom} ×3`);
      }
      // Les ingrédients du placard aussi (sauf le sel, ajusté au budget).
      for (const i of r1.ingredients.filter((x) => x.origine === "placard" && x.usage !== "sel")) {
        const j = r3.ingredients.find((x) => x.placard === i.placard);
        assert.ok(j && Math.abs(j.g - 3 * i.g) < 1e-9, `${r1.id} : ${i.nom} ${i.g} g → ${j?.g} g`);
      }
      // Sel : le budget de 1,5 g par assiette vaut pour chaque part.
      const sel3 = r3.sel.ajoute + r3.sel.ingredients;
      assert.ok(sel3 <= BUDGET_SEL_G * 3 + 1e-9 || r3.sel.ajoute === 0, `${r3.id} : ${sel3} g de sel pour 3`);
      // Apports par part : les mêmes, à l'arrondi près.
      for (const id of ["fer", "vit_c", "proteines"]) {
        const a1 = apport(r1, cat, parCode, retention, id), a3 = apport(r3, cat, parCode, retention, id);
        assert.ok(Math.abs(a1.apres - a3.apres) <= 1e-6 * Math.max(1, a1.apres), `${r1.id} ${id} : ${a1.apres} contre ${a3.apres}`);
      }
    }
  }
  const huit = genererRecettes(entree("courge", null, { personnes: 50 }));
  assert.equal(huit.recettes[0].personnes, PERSONNES_MAX, "le nombre de personnes est plafonné");
});

test("sources principales d'un nutriment : parts cohérentes, trois au plus, chacune 10 % ou plus", () => {
  for (const { r } of toutesLesRecettes.slice(0, 40)) {
    for (const id of ["fer", "vit_a", "vit_c", "calcium"]) {
      const a = apport(r, cat, parCode, retention, id);
      const somme = a.parIngredient.reduce((s, x) => s + x.q, 0);
      assert.ok(Math.abs(somme - a.apres) <= 1e-6 * Math.max(1, a.apres), `${r.id} ${id} : somme ${somme} ≠ ${a.apres}`);
      const l = principalesSources(a);
      assert.ok(l.length <= 3);
      assert.ok(l.every((x) => x.part >= 0.1 && x.part <= 1));
      assert.ok(l.reduce((s, x) => s + x.part, 0) <= 1 + 1e-9);
      for (let k = 1; k < l.length; k++) assert.ok(l[k - 1].part >= l[k].part, "du plus au moins");
    }
  }
});
