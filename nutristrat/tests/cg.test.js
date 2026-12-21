import { test } from "node:test";
import assert from "node:assert/strict";
import { arrondir, enFrancais, somme } from "../engine/nombres.js";
import { cg, glucidesDans, categorie, badge } from "../engine/cg.js";

test("arrondir : moitié vers le haut, même quand le calcul flottant tombe juste en dessous", () => {
  assert.equal(Math.round(1.005 * 100) / 100, 1); // le piège que la fonction évite : 1,005 × 100 = 100,49999999999999
  assert.equal(arrondir(1.005, 2), 1.01);
  assert.equal(arrondir(8.45), 8.5);
  assert.equal(arrondir(1.05), 1.1);
  assert.equal(arrondir(10.04), 10);
  assert.equal(arrondir(10.05), 10.1);
  assert.equal(arrondir(19.95), 20);
  assert.equal(arrondir(0), 0);
  assert.equal(arrondir(2.675, 2), 2.68);
});

test("arrondir refuse ce qui n'est pas un nombre positif", () => {
  assert.throws(() => arrondir(NaN), RangeError);
  assert.throws(() => arrondir(-1), RangeError);
  assert.throws(() => arrondir(Infinity), RangeError);
});

test("enFrancais : virgule et décimale fixe", () => {
  assert.equal(enFrancais(8.4), "8,4");
  assert.equal(enFrancais(10), "10,0");
  assert.equal(enFrancais(8.45), "8,5");
  assert.equal(enFrancais(0.04), "0,0");
});

test("somme compensée : pas d'erreur cumulée", () => {
  assert.equal(somme([0.1, 0.2, 0.3]), 0.6);
  assert.equal(somme(Array(10).fill(0.1)), 1);
  assert.equal(somme([]), 0);
});

test("cg = IG × glucides / 100", () => {
  assert.equal(cg(50, 30), 15);
  assert.equal(cg(100, 25), 25);
  assert.equal(cg(0, 40), 0);
  assert.equal(cg(70, 0), 0);
  assert.throws(() => cg(-5, 10), RangeError);
  assert.throws(() => cg(50, NaN), RangeError);
});

test("glucidesDans : grammes de glucides dans une masse", () => {
  assert.equal(glucidesDans(20, 150), 30);
  assert.equal(glucidesDans(0, 500), 0);
  assert.throws(() => glucidesDans(120, 10), RangeError);
  assert.throws(() => glucidesDans(20, -1), RangeError);
});

test("catégorie décidée sur la valeur affichée : badge et chiffre toujours d'accord", () => {
  assert.equal(categorie(10), "basse");
  assert.equal(categorie(10.04), "basse"); // affiché 10,0
  assert.equal(categorie(10.05), "moderee"); // affiché 10,1
  assert.equal(categorie(19.94), "moderee"); // affiché 19,9
  assert.equal(categorie(19.95), "elevee"); // affiché 20,0
  assert.equal(categorie(20), "elevee");
  assert.equal(categorie(0), "basse");
});

test("pour toute valeur, le badge affiché respecte les seuils écrits dans le cahier des charges", () => {
  for (let i = 0; i <= 30000; i++) {
    const v = i / 1000;
    const b = badge(v);
    const lu = Number(b.texte.replace(",", "."));
    const attendue = lu <= 10 ? "basse" : lu <= 19.9 ? "moderee" : "elevee";
    assert.equal(b.categorie, attendue, `valeur ${v}, affichée ${b.texte}`);
  }
});
