import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lireValeur, proprietesParNom, construireCatalogue, teneur } from "../engine/aliments.js";
import { classer, reference, pourcentArrondi, niveau, normaliser, massePourBase, couverture, KCAL_MIN_POUR_100 } from "../engine/classement.js";
import { nombre, valeurCiqual, pourcent, masse } from "../engine/affichage.js";
import { messages, consignes } from "../engine/biodispo.js";

const lireJson = (f) => JSON.parse(readFileSync(new URL("../data/" + f, import.meta.url), "utf8"));
const table = lireJson("aliments.json");
const familles = lireJson("familles.json");
const nutriments = lireJson("nutriments.json");
const biodispo = lireJson("biodispo.json");
const sources = lireJson("sources.json");
const cat = construireCatalogue(table, familles, nutriments);
const trouver = (nom) => {
  const a = cat.aliments.find((x) => x.nom === nom);
  assert.ok(a, "aliment absent : " + nom);
  return a;
};

// ---------- Petit catalogue fabriqué, pour vérifier les règles une par une ----------
const mini = construireCatalogue(
  {
    constituants: ["energie_kcal", "fer", "ag_epa", "ag_dha", "vit_e_alpha", "vit_e", "retinol", "vit_a"],
    aliments: [
      { c: 1, n: "Lentille, cuite", f: "legumineuses", v: [116, 3.3, null, null, 0.1, null, 0, 0], q: "AAAAAAAA" },
      { c: 2, n: "Thym, séché", f: "herbes-sechees", v: [276, 124, null, null, null, 7.5, 0, 190], q: "BB---BBB" },
      { c: 3, n: "Sardine, cuite", f: "poissons", v: [208, 2.9, 0.47, 0.51, 2, null, 30, 30], q: "AAABA-AA" },
      { c: 4, n: "Eau minérale", f: "eaux", v: [0, "t", null, null, null, null, null, null], q: "AA------" },
      { c: 5, n: "Foie de veau, cuit", f: "viandes", v: [140, "<0.5", 0, "t", null, null, 21000, 21000], q: "AAAA--AA" },
      { c: 6, n: "Lentille, sèche", f: "legumineuses-seches", v: [330, 7, null, null, null, null, 0, 0], q: "AA----AA" },
      { c: 7, n: "Saumon, cuit", f: "poissons", v: [180, null, 0.5, "<0.01", null, null, 10, 10], q: "A-AA--AA" },
    ],
  },
  familles,
  nutriments
);

test("lireValeur : « - » reste inconnu, jamais 0 ; traces et « < x » restent à part", () => {
  assert.deepEqual(lireValeur(null), { type: "inconnu" });
  assert.deepEqual(lireValeur(0), { type: "mesure", n: 0 });
  assert.deepEqual(lireValeur(3.3), { type: "mesure", n: 3.3 });
  assert.deepEqual(lireValeur("t"), { type: "traces" });
  assert.deepEqual(lireValeur("<0.5"), { type: "max", n: 0.5 });
  assert.throws(() => lireValeur("abc"), RangeError);
  assert.throws(() => lireValeur(-1), RangeError);
});

test("teneur : repli, somme EPA + DHA, conversion en mg, confiance la moins bonne", () => {
  const [lentille, thym, sardine, eau, foie, , saumon] = mini.aliments;
  assert.deepEqual(teneur(mini, lentille, "vit_e"), { type: "mesure", n: 0.1, confiance: "A", col: "vit_e_alpha" });
  assert.deepEqual(teneur(mini, thym, "vit_e"), { type: "mesure", n: 7.5, confiance: "B", col: "vit_e" });
  const s = teneur(mini, sardine, "epa_dha");
  assert.equal(s.type, "mesure");
  assert.ok(Math.abs(s.n - 980) < 1e-9);
  assert.equal(s.confiance, "B");
  assert.equal(teneur(mini, lentille, "epa_dha").type, "inconnu");
  assert.deepEqual(teneur(mini, foie, "epa_dha"), { type: "mesure", n: 0, confiance: "A", col: "ag_epa+ag_dha" });
  const saum = teneur(mini, saumon, "epa_dha");
  assert.equal(saum.type, "max");
  assert.ok(Math.abs(saum.n - 510) < 1e-9);
  assert.deepEqual(teneur(mini, eau, "fer"), { type: "traces", confiance: "A", col: "fer" });
  assert.equal(teneur(mini, saumon, "fer").type, "inconnu");
});

test("classer par portion : mesures du plus riche au moins riche, traces et « < x » à part, inconnus comptés", () => {
  const c = classer(mini, "fer");
  assert.deepEqual(c.mesures.map((l) => l.aliment.nom), ["Lentille, cuite", "Sardine, cuite", "Thym, séché"]);
  assert.deepEqual(c.approchees.map((l) => l.aliment.nom), ["Eau minérale", "Foie de veau, cuit"]);
  assert.equal(c.inconnus, 1);
  assert.equal(c.total, 6, "la lentille sèche, à cuire, est masquée par défaut");
  const lentille = c.mesures[0];
  assert.equal(lentille.masse, 100);
  assert.ok(Math.abs(lentille.quantite - 3.3) < 1e-12);
  assert.ok(Math.abs(lentille.pourcent - 30) < 1e-9);
  assert.equal(lentille.niveau, "eleve");
  assert.equal(c.mesures[2].aliment.petiteQuantite, true, "le thym est signalé « petite quantité »");
});

test("classer pour 100 g : le thym séché passe devant, et le badge de niveau disparaît", () => {
  const c = classer(mini, "fer", { base: "100g" });
  assert.equal(c.mesures[0].aliment.nom, "Thym, séché");
  assert.ok(c.mesures.every((l) => l.niveau === null));
});

test("classer pour 100 kcal : les aliments presque sans énergie sont retirés et comptés", () => {
  const c = classer(mini, "fer", { base: "100kcal" });
  assert.equal(c.sansEnergie, 1);
  assert.ok(!c.approchees.some((l) => l.aliment.nom === "Eau minérale"));
  const lentille = c.mesures.find((l) => l.aliment.nom === "Lentille, cuite");
  assert.ok(Math.abs(lentille.masse - 10000 / 116) < 1e-9);
  assert.equal(massePourBase(mini, mini.aliments[3], "100kcal"), null);
  assert.ok(KCAL_MIN_POUR_100 > 0);
});

test("filtres : origine, formes à cuire, recherche sans accents", () => {
  assert.deepEqual(classer(mini, "fer", { origine: "animale" }).mesures.map((l) => l.aliment.nom), ["Sardine, cuite"]);
  const avecCrues = classer(mini, "fer", { inclureACuire: true });
  assert.ok(avecCrues.mesures.some((l) => l.aliment.nom === "Lentille, sèche" && l.masse === 40));
  assert.deepEqual(classer(mini, "fer", { texte: "lentille cuite" }).mesures.map((l) => l.aliment.nom), ["Lentille, cuite"]);
  assert.deepEqual(classer(mini, "fer", { texte: "THYM SECHE" }).mesures.map((l) => l.aliment.nom), ["Thym, séché"]);
  assert.equal(classer(mini, "fer", { groupes: ["poissons"] }).total, 2);
});

test("portion choisie par la personne", () => {
  const c = classer(mini, "fer", { portions: { 1: 200 } });
  assert.ok(Math.abs(c.mesures[0].quantite - 6.6) < 1e-12);
});

test("limite de sécurité : la vitamine A du foie (rétinol) est signalée, celle des végétaux non", () => {
  const c = classer(mini, "vit_a");
  const foie = c.mesures.find((l) => l.aliment.nom === "Foie de veau, cuit");
  assert.equal(foie.depasseLimite, true);
  const thym = c.mesures.find((l) => l.aliment.nom === "Thym, séché");
  assert.equal(thym.depasseLimite, false);
});

test("référence : repère ANSES, ou limite pour le sodium et le sel, ou rien", () => {
  assert.deepEqual(reference(nutriments.nutriments.fer), { valeur: 11, sorte: "repere" });
  assert.deepEqual(reference(nutriments.nutriments.sodium), { valeur: 2300, sorte: "limite" });
  assert.equal(reference(nutriments.nutriments.sucres), null);
  assert.equal(reference(nutriments.nutriments.glucides), null);
});

test("pourcentages arrondis à 5 % et niveaux décidés sur la valeur affichée", () => {
  assert.equal(pourcentArrondi(12.4), 10);
  assert.equal(pourcentArrondi(12.5), 15);
  assert.equal(pourcentArrondi(2.4), 0);
  assert.equal(niveau(12.5), "bon", "affiché 15 % : bon apport");
  assert.equal(niveau(12.4), null, "affiché 10 % : pas de badge");
  assert.equal(niveau(27.5), "eleve");
  assert.equal(pourcent(2), "moins de 5\u202F%");
  assert.equal(pourcent(42), "40\u202F%");
  assert.equal(pourcent(99), "100\u202F% et plus");
  assert.equal(pourcent(250), "100\u202F% et plus");
});

test("mise en forme des nombres à la française", () => {
  assert.equal(nombre(0), "0");
  assert.equal(nombre(2.857), "2,9");
  assert.equal(nombre(13.2), "13");
  assert.equal(nombre(0.0033), "0,0033");
  assert.equal(nombre(1600), "1\u202F600");
  assert.equal(nombre(99.6), "100");
  assert.equal(nombre(0.00000012), "0,00000012");
  assert.equal(valeurCiqual(13.2), "13,2");
  assert.equal(valeurCiqual(1600), "1\u202F600");
  assert.equal(masse(80), "80\u202Fg");
  assert.equal(masse(862.07), "862\u202Fg");
  assert.equal(masse(1250), "1,3\u202Fkg");
  assert.equal(normaliser("Œuf à la coque, Crème"), "oeuf a la coque, creme");
});

test("biodisponibilité : bons messages au bon endroit", () => {
  const [lentille, thym, sardine] = mini.aliments;
  assert.deepEqual(messages(biodispo, lentille, "fer").map((m) => m.id), ["fer-vegetal", "phytates"]);
  assert.deepEqual(messages(biodispo, sardine, "fer").map((m) => m.id), []);
  assert.deepEqual(messages(biodispo, thym, "fer").map((m) => m.id), ["fer-vegetal"]);
  const spiruline = trouver("Spiruline (Spirulina sp.), séchée ou déshydratée");
  assert.ok(messages(biodispo, spiruline, "vit_b12").some((m) => m.id === "b12-non-fiable"));
  const epinard = cat.aliments.find((a) => /^épinard/i.test(a.nom));
  assert.ok(messages(biodispo, epinard, "calcium").some((m) => m.id === "calcium-oxalates"));
  const haricot = cat.aliments.find((a) => /^haricot rouge/i.test(a.nom));
  assert.deepEqual(consignes(biodispo, haricot).map((m) => m.id), ["haricots-rouges"]);
});

// ---------- Cohérence des fichiers de données réels ----------

test("données : chaque aliment a une famille, un groupe, une origine et une portion positive", () => {
  const exclus = table.aliments.filter((a) => /^édulcorant/i.test(a.n)).length;
  assert.ok(exclus > 0);
  assert.equal(cat.aliments.length, table.aliments.length - exclus, "seuls les édulcorants sont retirés");
  for (const a of cat.aliments) {
    assert.ok(a.portion.g > 0, a.nom);
    assert.ok(["officiel", "estimé", "provisoire"].includes(a.portion.statut), a.nom);
    assert.ok(a.groupe in familles.groupes, a.nom + " : groupe " + a.groupe);
    assert.ok(["vegetale", "animale", "autre"].includes(a.origine), a.nom);
  }
});

test("données : toute source citée existe dans sources.json", () => {
  const cites = new Set();
  for (const f of Object.values(familles.familles)) if (f.source) cites.add(f.source);
  for (const r of familles.par_nom) if (r.source) cites.add(r.source);
  for (const n of Object.values(nutriments.nutriments)) {
    if (n.repere?.source) cites.add(n.repere.source);
    if (n.limite?.source) cites.add(n.limite.source);
  }
  for (const r of [...biodispo.regles, ...biodispo.preparation]) cites.add(r.source);
  for (const s of cites) assert.ok(s in sources.sources, "source absente : " + s);
  for (const [id, s] of Object.entries(sources.sources)) assert.match(s.url, /^https:\/\//, id);
});

test("données : chaque nutriment des catégories est défini et lit des constituants qui existent", () => {
  const cols = new Set(table.constituants);
  for (const c of nutriments.categories)
    for (const g of c.groupes)
      for (const id of g.nutriments) {
        const n = nutriments.nutriments[id];
        assert.ok(n, "nutriment non défini : " + id);
        for (const col of [n.col, n.repli, n.limite?.col, ...(n.somme ?? [])].filter(Boolean))
          assert.ok(cols.has(col), id + " : constituant inconnu " + col);
      }
  for (const r of biodispo.regles)
    for (const id of r.nutriments) assert.ok(id in nutriments.nutriments, r.id + " : nutriment inconnu " + id);
});

test("données réelles : la goji séchée garde ses chiffres Ciqual et sa portion provisoire de 15 g", () => {
  const goji = trouver("Baie de goji, séchée");
  assert.equal(goji.portion.g, 15);
  assert.equal(goji.portion.statut, "provisoire");
  assert.equal(goji.petiteQuantite, true);
  const c = teneur(cat, goji, "vit_c");
  assert.equal(c.type, "mesure");
  assert.equal(c.n, 13.2);
});

test("données réelles : les portions par nom s'appliquent (riz cuit, beurre animal, huîtres crues visibles)", () => {
  const riz = trouver("Riz blanc, cuit, sans sel ajouté");
  assert.equal(riz.portion.g, 130);
  assert.equal(riz.portion.statut, "estimé");
  assert.equal(trouver("Beurre à 80% MG minimum, doux").origine, "animale");
  assert.equal(trouver("Huître creuse, crue").aCuire, false);
  assert.equal(trouver("Oeuf, jaune (jaune d'oeuf), cru").portion.g, 17);
  const poudre = trouver("Lait en poudre, écrémé");
  assert.equal(poudre.aCuire, true);
  assert.equal(poudre.portion.g, 25);
  assert.equal(poudre.portion.mesure, undefined, "pas de « 1 verre » pour une poudre");
  assert.equal(trouver("Pomme de terre, sans peau, crue").aCuire, true);
});

test("données réelles : fer par portion, aucun aliment à cuire ni inconnu dans la liste", () => {
  const c = classer(cat, "fer");
  assert.ok(c.mesures.length > 500);
  assert.ok(c.mesures.every((l) => !l.aliment.aCuire));
  assert.ok(c.mesures.every((l) => l.teneur.type === "mesure"));
  for (let i = 1; i < c.mesures.length; i++) assert.ok(c.mesures[i - 1].quantite >= c.mesures[i].quantite);
  const k2 = couverture(cat, "vit_k2");
  assert.ok(k2.connus < k2.total / 5, "la vitamine K2 est peu renseignée dans Ciqual");
});
