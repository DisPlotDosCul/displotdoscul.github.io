import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  PROFIL_VIDE, QUESTIONS, TRANCHES_POIDS, PAR_SEXE, ZINC_PHYTATES_900, ENERGIE_REF, SIGNAUX,
  nettoyerProfil, effectif, profilRempli, reperesAdaptes, avertissements, pistes, selonEnergie, chiffresSignificatifs, heureAvant,
} from "../engine/profil.js";

const lireJson = (f) => JSON.parse(readFileSync(new URL("../data/" + f, import.meta.url), "utf8"));
const defs = lireJson("nutriments.json").nutriments;
const sources = lireJson("sources.json").sources;
const profil = (champs) => nettoyerProfil({ ...PROFIL_VIDE, ...champs });
/** Repère utilisé pour un profil : adapté s'il change, sinon celui des données. */
const repere = (p, id) => reperesAdaptes(p, defs)[id] ?? defs[id].repere;
/** Tout le texte que le profil peut afficher. */
const toutLeTexte = (p) => JSON.stringify([reperesAdaptes(p, defs), avertissements(p), pistes(p)]);

test("profil : une valeur inconnue devient « sans réponse », la tranche de poids n'accepte que les tranches prévues", () => {
  const p = nettoyerProfil({ age: "99", table: "femme", situations: ["double", "pirate", "double"], poids: 57, sansChiffres: "oui", calories: true });
  assert.equal(p.age, null);
  assert.equal(p.table, "femme");
  assert.deepEqual(p.situations, ["double"]);
  assert.equal(p.poids, null);
  assert.equal(p.sansChiffres, false);
  assert.equal(p.calories, true);
  assert.equal(nettoyerProfil({ poids: 50 }).poids, 50);
  assert.deepEqual(nettoyerProfil(null), { ...PROFIL_VIDE, situations: [], quotidien: [] });
  // Le mode sans chiffres retire la tranche et les calories.
  const sc = nettoyerProfil({ poids: 50, calories: true, sansChiffres: true });
  assert.equal(sc.poids, null);
  assert.equal(sc.calories, false);
  assert.equal(profilRempli(PROFIL_VIDE), false);
  assert.equal(profilRempli(profil({ quotidien: ["assis"] })), true);
});

test("profil : une réponse à une question masquée ne compte plus", () => {
  const p = profil({ table: "homme", etat: "menopause", regles: "oui" });
  const e = effectif(p);
  assert.equal(e.etat, null);
  assert.equal(e.regles, null);
  assert.equal(effectif(profil({ table: "femme", etat: "menopause", regles: "oui" })).regles, null);
  assert.deepEqual(effectif(profil({ activite: "aucun", heures: "5-10", situations: ["double"] })).situations, []);
  assert.equal(effectif(profil({ age: "moins18", poids: 50 })).poids, null);
  for (const q of QUESTIONS) assert.ok(q.choix.length >= 2, q.id);
});

test("repères : sans profil, les valeurs restent celles des données (la plus haute des deux)", () => {
  const adaptes = reperesAdaptes(PROFIL_VIDE, defs);
  for (const [id, r] of Object.entries(adaptes)) assert.equal(r.valeur, defs[id].repere.valeur, id + " ne doit pas changer de valeur sans profil");
  for (const [id, v] of Object.entries(PAR_SEXE)) {
    assert.equal(defs[id].repere.valeur, v.homme, id + " : la donnée par défaut doit être la valeur homme");
    assert.ok(v.homme >= v.femme, id + " : la valeur homme doit être la plus haute");
  }
  // « Je préfère ne pas répondre » = sans réponse.
  for (const id of Object.keys(PAR_SEXE)) assert.equal(repere(profil({ table: "nr" }), id).valeur, defs[id].repere.valeur);
});

test("repères : les calculs selon l'énergie retrouvent les valeurs des données pour 2600 kcal", () => {
  const h = selonEnergie(ENERGIE_REF.homme);
  for (const id of ["vit_b1", "vit_b3", "ag_ala", "ag_linoleique", "proteines"]) assert.equal(h[id], defs[id].repere.valeur, id);
  // Et les valeurs femme écrites dans les détails des données (2100 kcal).
  const f = selonEnergie(ENERGIE_REF.femme);
  assert.deepEqual([f.vit_b1, f.vit_b3, f.ag_ala, f.ag_linoleique, f.proteines], [0.88, 14.1, 2.4, 9.5, 52.5]);
  assert.equal(chiffresSignificatifs(1.088, 2), 1.1);
  assert.equal(chiffresSignificatifs(17.41, 3), 17.4);
});

test("repères femme : vitamines, minéraux et repères liés à l'énergie", () => {
  const p = profil({ table: "femme", age: "25-49", regles: "non" });
  for (const [id, v] of Object.entries(PAR_SEXE)) {
    assert.equal(repere(p, id).valeur, v.femme, id);
    assert.ok(repere(p, id).profil, id + " doit dire qu'il vient du profil");
  }
  assert.equal(repere(p, "vit_b1").valeur, 0.88);
  assert.equal(repere(p, "vit_b3").valeur, 14.1);
  assert.equal(repere(p, "proteines").valeur, 52.5);
  assert.equal(repere(p, "calcium").valeur, 950);
  assert.equal(repere(p, "fer").valeur, 11);
  // Repères homme : mêmes valeurs que sans profil, mais marquées « pour vous ».
  const h = profil({ table: "homme" });
  assert.equal(repere(h, "vit_a").valeur, 750);
  assert.equal(repere(h, "vit_a").profil, "repères homme");
});

test("repères : calcium selon l'âge, fer selon les règles et la ménopause", () => {
  assert.equal(repere(profil({ age: "18-24" }), "calcium").valeur, 1000);
  assert.equal(repere(profil({ age: "65+" }), "calcium").valeur, 950);
  assert.equal(repere(profil({ age: "moins18" }), "calcium").valeur, 1000);
  const fer = (champs) => repere(profil({ table: "femme", ...champs }), "fer").valeur;
  assert.equal(fer({ regles: "oui" }), 16);
  assert.equal(fer({ regles: "nsp" }), 16);
  assert.equal(fer({}), 16, "sans réponse sur les règles : la valeur la plus prudente");
  assert.equal(fer({ regles: "non" }), 11);
  assert.equal(fer({ regles: "nc" }), 11);
  assert.equal(fer({ etat: "menopause", regles: "oui" }), 11, "dès la ménopause : 11 mg, la réponse sur les règles ne compte plus");
  assert.equal(repere(profil({ table: "homme" }), "fer").valeur, 11);
});

test("repères : après 65 ans, protéines à 1 g/kg et énergie de référence plus basse", () => {
  const h = profil({ age: "65+", table: "homme" });
  assert.equal(repere(h, "proteines").valeur, 65.1);
  assert.equal(repere(h, "vit_b1").valeur, 0.97);
  assert.equal(repere(h, "vit_b3").valeur, 15.5);
  const f = profil({ age: "65+", table: "femme" });
  assert.equal(repere(f, "proteines").valeur, 55.6);
  assert.equal(repere(f, "vit_b1").valeur, 0.79);
  assert.equal(repere(f, "vit_b3").valeur, 12.6);
  assert.match(repere(f, "fibres").note, /25 g/);
  // Avec une tranche de poids : 1 g par kilo au milieu de la tranche, sans écrire la tranche.
  const t = profil({ age: "65+", table: "femme", poids: 60 });
  assert.equal(repere(t, "proteines").valeur, 65);
  assert.doesNotMatch(repere(t, "proteines").detail, /\b60\b|\d+ ?kg\b/);
});

test("repères : alimentation végétarienne, zinc pour 900 mg de phytates et rappel B12 pour les végétaliens", () => {
  assert.equal(repere(profil({ alimentation: "vegetarien" }), "zinc").valeur, ZINC_PHYTATES_900.homme);
  assert.equal(repere(profil({ alimentation: "vegetalien", table: "femme" }), "zinc").valeur, ZINC_PHYTATES_900.femme);
  assert.match(repere(profil({ alimentation: "vegetalien" }), "vit_b12").note, /B12/);
  assert.equal(repere(profil({ alimentation: "vegetarien" }), "vit_b12").note, undefined);
});

test("calories : jamais d'énergie en kcal dans les repères, sauf si la personne les demande", () => {
  assert.doesNotMatch(toutLeTexte(PROFIL_VIDE), /kcal/);
  assert.doesNotMatch(toutLeTexte(profil({ table: "femme", age: "65+", activite: "endurance", heures: "10-20", coucher: "23-00" })), /kcal/);
  assert.match(repere(profil({ calories: true, table: "femme" }), "vit_b1").detail, /2100 kcal/);
  assert.doesNotMatch(repere(profil({ calories: true, sansChiffres: true }), "vit_b1").detail, /kcal/);
});

test("tranche de poids : jamais écrite, et ignorée avant 18 ans et en mode sans chiffres", () => {
  for (const [bas] of TRANCHES_POIDS) {
    const p = profil({ poids: bas, age: "25-49", table: "femme", activite: "force", heures: "5-10", situations: ["double"], coucher: "22-23" });
    const texte = toutLeTexte(p);
    assert.doesNotMatch(texte, new RegExp(`\\b${bas} ?(à|-) ?${bas + 9}\\b`), "la tranche ne doit pas apparaître");
    assert.doesNotMatch(texte, /\d+ ?kg\b/, "aucun poids en kilos");
  }
  const sport = profil({ poids: 50, age: "25-49", activite: "force", heures: "5-10" });
  assert.equal(repere(sport, "proteines").valeur, 66, "1,2 g par kilo au milieu de la tranche");
  assert.match(JSON.stringify(pistes(sport)), /environ 65 à 110 g par jour/);
  const mineur = profil({ poids: 50, age: "moins18", activite: "force", heures: "5-10" });
  assert.doesNotMatch(JSON.stringify(pistes(mineur)), /par kilo|environ \d+ à \d+ g/);
  const sc = nettoyerProfil({ ...PROFIL_VIDE, poids: 50, sansChiffres: true, activite: "force", heures: "5-10" });
  assert.doesNotMatch(JSON.stringify(pistes(sc)), /par kilo|environ \d+ à \d+ g/);
});

test("pistes : sport et situations, avec une source citée ou « aucune étude » dite", () => {
  const p = profil({ age: "25-49", activite: "artistique", heures: "10-20", situations: ["longues", "double", "soir", "inversions"], quotidien: ["assis", "longues", "physique", "nuit", "seul", "budget", "temps"], coucher: "variable", objectif: "deux", alimentation: "vegetarien", table: "femme" });
  const sections = pistes(p);
  assert.deepEqual(sections.map((s) => s.id), ["sport", "moments", "quotidien", "objectif"]);
  for (const s of sections) for (const x of s.pistes) {
    for (const id of x.sources) assert.ok(sources[id], "source inconnue : " + id);
    if (x.sources.length === 0) assert.ok(["très faible", ""].includes(x.confiance), "sans source, la confiance doit être très faible : " + x.texte);
  }
  const texte = JSON.stringify(sections);
  assert.match(texte, /Aucune étude ne porte sur l'alimentation en cirque ou en contorsion/);
  assert.match(texte, /6 à 10 g par kilo/);
  assert.match(texte, /extrapolation/);
  assert.match(texte, /n'est pas proposée pour la performance/);
  for (const interdit of [/détox/i, /anti-inflammatoire/i, /superaliment/i, /alcalinisant/i, /calories brûlées/i, /IMC/]) assert.doesNotMatch(texte, interdit);
  // Les sources des repères et des signaux existent aussi.
  for (const r of Object.values(reperesAdaptes(p, defs))) {
    if (r.source) assert.ok(sources[r.source], r.source);
    if (r.noteSource) assert.ok(sources[r.noteSource], r.noteSource);
  }
  for (const s of SIGNAUX) assert.ok(sources[s.source], s.source);
});

test("pistes : 8 à 12 g de glucides par kilo seulement pour l'endurance à plus de 20 h", () => {
  const g = (activite) => JSON.stringify(pistes(profil({ activite, heures: "plus20" })));
  assert.match(g("endurance"), /8 à 12 g par kilo/);
  assert.match(g("artistique"), /6 à 10 g par kilo/);
  assert.doesNotMatch(g("artistique"), /8 à 12/);
});

test("pistes : heure limite de la caféine et plafond le plus prudent", () => {
  assert.equal(heureAvant(23, 528), "14 h 12");
  assert.equal(heureAvant(22, 528), "13 h 12");
  assert.equal(heureAvant(24, 528), "15 h 12");
  assert.equal(heureAvant(2, 528), "17 h 12");
  const texte = (champs) => JSON.stringify(pistes(profil(champs)));
  assert.match(texte({ coucher: "23-00" }), /dernier café vers 14 h 12/);
  assert.match(texte({ coucher: "23-00" }), /Au plus 200 mg de caféine par prise et 400 mg par jour/);
  assert.match(texte({ coucher: "23-00", poids: 40, age: "25-49" }), /Au plus 135 mg de caféine par prise pour vous/);
  assert.match(texte({ quotidien: ["nuit"] }), /aucun dans les 6 heures avant le coucher/);
});

test("avertissements : moins de 18 ans, grossesse et allaitement", () => {
  assert.deepEqual(avertissements(PROFIL_VIDE), []);
  assert.match(avertissements(profil({ age: "moins18" }))[0].texte, /ceux des adultes/);
  assert.match(avertissements(profil({ table: "femme", etat: "enceinte" }))[0].texte, /La grossesse n'est pas encore prise en compte/);
  assert.match(avertissements(profil({ table: "femme", etat: "allaite" }))[0].texte, /allaitement/);
  // Enceinte avec repères homme : impossible, la question est masquée.
  assert.deepEqual(avertissements(profil({ table: "homme", etat: "enceinte" })), []);
});

test("signaux : la question sur les règles ne vise que les femmes non ménopausées, celle sur la libido les hommes", () => {
  const vis = (champs) => SIGNAUX.filter((s) => !s.visible || s.visible(profil(champs))).map((s) => s.id);
  assert.deepEqual(vis({ table: "femme" }), ["regles3mois", "fracture", "fatigue", "place"]);
  assert.deepEqual(vis({ table: "femme", etat: "menopause" }), ["fracture", "fatigue", "place"]);
  assert.deepEqual(vis({ table: "homme" }), ["fracture", "libido", "fatigue", "place"]);
  assert.deepEqual(vis({}), ["fracture", "fatigue", "place"]);
});
