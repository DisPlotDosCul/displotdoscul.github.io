import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { construireCatalogue } from "../engine/aliments.js";
import { classer } from "../engine/classement.js";
import {
  ALLERGENES, allergenesDe, estVegetarien, estVegetalien, motifExclusion, filtreExclusions, aucuneExclusion, exclusionsActives,
} from "../engine/exclusions.js";

const lireJson = (f) => JSON.parse(readFileSync(new URL("../data/" + f, import.meta.url), "utf8"));
const cat = construireCatalogue(lireJson("aliments.json"), lireJson("familles.json"), lireJson("nutriments.json"));
/** Premier aliment dont le nom commence par ce texte. */
const al = (debut) => {
  const a = cat.aliments.find((x) => x.nom.startsWith(debut));
  assert.ok(a, `aliment introuvable : ${debut}`);
  return a;
};

test("les 14 allergènes de l'annexe II sont tous là, une fois chacun", () => {
  assert.equal(ALLERGENES.length, 14);
  assert.equal(new Set(ALLERGENES.map((a) => a.id)).size, 14);
});

test("allergènes repérés : vrais positifs", () => {
  const cas = [
    ["Sauce soja", ["soja", "gluten"]], ["Miso", ["soja"]], ["Moutarde", ["moutarde"]], ["Cacahuète, sans sel", ["arachides"]],
    ["Sésame, graine", ["sesame"]], ["Tahin", ["sesame"]], ["Crevette, cuite", ["crustaces"]], ["Moule, bouillie", ["mollusques"]],
    ["Pâtes sèches, standard, cuites", ["gluten"]], ["Pâtes sèches, aux oeufs, cuites", ["gluten", "oeufs"]],
    ["Huile de foie de morue", ["poissons"]], ["Céleri-rave, cru", ["celeri"]], ["Lupin", ["lupin"]], ["Vinaigre de cidre", ["sulfites"]],
    ["Noix de cajou, grillée, salée", ["fruits_a_coque"]], ["Beurre à 80% MG, salé", ["lait"]], ["Chocolat au lait, tablette", ["lait"]],
    ["Seitan", ["gluten"]], ["Tofu nature", ["soja"]], ["Sauce nuoc", ["poissons"]],
  ];
  for (const [nom, attendus] of cas) {
    const a = cat.aliments.find((x) => x.nom.startsWith(nom));
    if (!a) continue; // un aliment absent de cette version de la table n'invalide pas la règle
    const l = allergenesDe(a);
    for (const id of attendus) assert.ok(l.includes(id), `${a.nom} : ${id} attendu, trouvé ${l.join(", ") || "rien"}`);
  }
});

test("allergènes repérés : pas de faux positifs sur des noms trompeurs", () => {
  const cas = [
    ["Laitue, crue", "lait"], ["Haricot beurre, cru", "lait"], ["Courge butternut (doubeurre), chair sans peau, crue", "lait"],
    ["Lait de coco", "lait"], ["Beurre de cacahuète", "lait"], ["Noix de coco", "fruits_a_coque"],
    ["Coquille Saint-Jacques, noix et corail, crue", "fruits_a_coque"], ["Fruits à coques et cacahuète, salé", "mollusques"],
    ["Groseille à maquereau", "poissons"], ["Polenta ou semoule de maïs, cuite", "gluten"], ["Boisson au soja, nature, non enrichie", "lait"],
    ["Pomme de terre noisette", "fruits_a_coque"], ["Beurre de cacahuète ou pâte d'arachide", "gluten"],
  ];
  for (const [nom, id] of cas) {
    const a = cat.aliments.find((x) => x.nom.startsWith(nom));
    if (!a) continue;
    assert.ok(!allergenesDe(a).includes(id), `${a.nom} ne contient pas : ${id}`);
  }
});

test("végétarien et végétalien", () => {
  assert.equal(estVegetarien(al("Tomate côtelée ou coeur de boeuf")), true, "la tomate cœur de bœuf est végétarienne");
  assert.equal(estVegetarien(al("Bouillon de boeuf")), false);
  assert.equal(estVegetarien(al("Gélatine")), false);
  assert.equal(estVegetarien(al("Huile de foie de morue")), false);
  assert.equal(estVegetarien(al("Beurre à 80% MG, salé")), true);
  assert.equal(estVegetalien(al("Beurre à 80% MG, salé")), false);
  assert.equal(estVegetalien(al("Miel")), false);
  assert.equal(estVegetalien(al("Melon miel")), true);
  assert.equal(estVegetalien(al("Lait de coco")), true);
  assert.equal(estVegetalien(al("Pâtes sèches, aux oeufs, cuites")), false);
  assert.equal(estVegetalien(al("Tofu nature")), true);
  for (const a of cat.aliments) if (a.origine === "animale") assert.equal(estVegetalien(a), false, `${a.nom} est d'origine animale`);
});

test("motif d'exclusion et filtre : aliment retiré, régime, allergène", () => {
  const ex = aucuneExclusion();
  assert.equal(exclusionsActives(ex), false);
  const parmesan = al("Parmesan");
  assert.equal(motifExclusion(parmesan, ex), null);
  ex.allergenes.add("lait");
  assert.match(/** @type {string} */ (motifExclusion(parmesan, ex)), /lait/);
  ex.allergenes.clear();
  ex.aliments.add(parmesan.code);
  assert.equal(motifExclusion(parmesan, ex), "retiré à votre demande");
  ex.aliments.clear();
  ex.regime = "vegetalien";
  assert.equal(filtreExclusions(ex)(parmesan), false);
});

test("le classement retire les aliments exclus et les compte", () => {
  const sans = classer(cat, "fer", { base: "portion" });
  const ex = aucuneExclusion();
  ex.regime = "vegetarien";
  const avec = classer(cat, "fer", { base: "portion", garder: filtreExclusions(ex) });
  assert.equal(sans.exclus, 0);
  assert.ok(avec.exclus > 0);
  assert.equal(avec.total + avec.exclus, sans.total);
  assert.ok(avec.mesures.every((l) => estVegetarien(l.aliment)));
});
