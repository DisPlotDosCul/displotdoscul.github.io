import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { construireCatalogue } from "../engine/aliments.js";
import { nettoyerPlat, total, depasseLimitePlat, nutrimentsSuivis, aAcheter, G_MAX } from "../engine/plat.js";

const lireJson = (f) => JSON.parse(readFileSync(new URL("../data/" + f, import.meta.url), "utf8"));
const familles = lireJson("familles.json");
const nutriments = lireJson("nutriments.json");
const achats = lireJson("achats.json");
const sources = lireJson("sources.json");
const cat = construireCatalogue(lireJson("aliments.json"), familles, nutriments);
const parCode = new Map(cat.aliments.map((a) => [a.code, a]));
const ids = new Set(Object.keys(nutriments.nutriments));
const trouver = (nom) => {
  const a = cat.aliments.find((x) => x.nom === nom);
  assert.ok(a, "aliment absent : " + nom);
  return a;
};

const mini = construireCatalogue(
  {
    constituants: ["energie_kcal", "fer", "retinol", "vit_a"],
    aliments: [
      { c: 1, n: "Lentille, cuite", f: "legumineuses", v: [116, 3.3, 0, 0], q: "AAAA" },
      { c: 2, n: "Épinard, cuit", f: "legumes", v: [25, 2.1, 0, 500], q: "AAAA" },
      { c: 3, n: "Eau minérale", f: "eaux", v: [0, "t", null, null], q: "AA--" },
      { c: 4, n: "Algue mystère", f: "algues", v: [300, null, null, null], q: "A---" },
      { c: 5, n: "Foie de veau, cuit", f: "viandes", v: [140, 7, 21000, 21000], q: "AAAA" },
    ],
  },
  familles,
  nutriments
);
const miniParCode = new Map(mini.aliments.map((a) => [a.code, a]));

test("nettoyerPlat : garde seulement des éléments valides, sans doublon", () => {
  const codes = new Set([1, 2, 3]);
  const brut = [
    { code: 1, g: 100, nut: "fer", aiDeja: true },
    { code: 1, g: 50 },
    { code: 2, g: "80", nut: "inexistant", dansPanier: true },
    { code: 9, g: 100 },
    { code: 3, g: 0 },
    { code: 3, g: G_MAX + 1 },
    null,
    "texte",
  ];
  assert.deepEqual(nettoyerPlat(brut, codes, ids), [
    { code: 1, g: 100, aiDeja: true, dansPanier: false, nut: "fer" },
    { code: 2, g: 80, aiDeja: false, dansPanier: true },
  ]);
  assert.deepEqual(nettoyerPlat(undefined, codes, ids), []);
  assert.deepEqual(nettoyerPlat({ code: 1 }, codes, ids), []);
});

test("total : somme des mesures, inconnus et traces signalés à part", () => {
  const plat = [{ code: 1, g: 200 }, { code: 2, g: 100 }, { code: 3, g: 250 }, { code: 4, g: 5 }];
  const t = total(mini, plat, miniParCode, "fer");
  assert.equal(t.type, "mesure");
  assert.ok(Math.abs(t.n - (6.6 + 2.1)) < 1e-12);
  assert.equal(t.inconnus, 1, "l'algue n'a pas de teneur connue : le total est un minimum");
  assert.equal(t.approches, 1, "l'eau a des traces");
  assert.deepEqual(total(mini, [{ code: 4, g: 5 }], miniParCode, "fer"), { type: "inconnu", n: 0, inconnus: 1, approches: 0 });
  assert.deepEqual(total(mini, [], miniParCode, "fer"), { type: "inconnu", n: 0, inconnus: 0, approches: 0 });
});

test("limite du plat : la vitamine A se juge sur le rétinol seulement", () => {
  assert.equal(depasseLimitePlat(mini, [{ code: 2, g: 1000 }], miniParCode, "vit_a"), false, "5 000 µg ER d'épinards, mais 0 de rétinol");
  assert.equal(depasseLimitePlat(mini, [{ code: 5, g: 20 }], miniParCode, "vit_a"), true, "20 g de foie : 4 200 µg de rétinol");
  assert.equal(depasseLimitePlat(mini, [{ code: 1, g: 100 }], miniParCode, "fer"), false);
});

test("nutriments suivis : dans l'ordre du premier choix, sans doublon", () => {
  assert.deepEqual(nutrimentsSuivis([{ nut: "fer" }, {}, { nut: "vit_c" }, { nut: "fer" }]), ["fer", "vit_c"]);
});

test("à acheter : le riz, les pâtes, les lentilles et les haricots cuits s'achètent secs", () => {
  const riz = aAcheter(trouver("Riz blanc, cuit, sans sel ajouté"), 130, achats);
  assert.equal(riz.nom, "riz sec");
  assert.ok(Math.abs(riz.g - 130 / 2.98) < 1e-12);
  const lentille = aAcheter(trouver("Lentille verte, bouillie/cuite à l'eau"), 100, achats);
  assert.equal(lentille.nom, "lentilles sèches");
  assert.ok(Math.abs(lentille.g - 100 / 2.73) < 1e-12);
  assert.equal(aAcheter(trouver("Riz blanc étuvé, cuit, sans sel ajouté"), 100, achats).rendement, 2.9);
  assert.equal(aAcheter(trouver("Pâtes sèches, standard, cuites, sans sel ajouté"), 160, achats).nom, "pâtes sèches");
  assert.equal(aAcheter(trouver("Haricot rouge, bouilli/cuit à l'eau"), 100, achats).nom, "haricots secs");
  const conserve = aAcheter(trouver("Haricot rouge, appertisé, égoutté"), 100, achats);
  assert.deepEqual(conserve, { g: 100, nom: null, rendement: null }, "une conserve s'achète telle quelle");
  assert.equal(aAcheter(trouver("Riz blanc, précuit, cuit, sans sel ajouté"), 100, achats).nom, null, "riz précuit : pas de rendement mesuré");
});

test("données d'achat : chaque règle a un rendement mesuré et une source qui existe", () => {
  for (const r of achats.regles) {
    assert.ok(r.rendement > 1 && r.rendement < 4, r.motif);
    assert.ok(r.source in sources.sources, r.motif);
    assert.doesNotThrow(() => new RegExp(r.motif, "iu"));
  }
});
