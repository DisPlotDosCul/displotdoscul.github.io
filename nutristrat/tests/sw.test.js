import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..");
// Ce qui n'est pas servi à l'appli : outils de développement et tests.
const HORS_APPLI = new Set(["tests", "outils", "package.json", "sw.js", "README.md"]);

function fichiersDe(dossier) {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    const rel = relative(RACINE, chemin);
    if (HORS_APPLI.has(rel)) return [];
    return statSync(chemin).isDirectory() ? fichiersDe(chemin) : [rel.split("\\").join("/")];
  });
}

function listeDuServiceWorker() {
  const sw = readFileSync(join(RACINE, "sw.js"), "utf8");
  const bloc = sw.match(/var FICHIERS = \[([\s\S]*?)\];/);
  assert.ok(bloc, "liste FICHIERS introuvable dans sw.js");
  return [...bloc[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]).filter((f) => f !== "./");
}

test("le service worker garde tous les fichiers de l'appli, et seulement des fichiers qui existent", () => {
  const liste = listeDuServiceWorker();
  for (const f of liste) assert.ok(existsSync(join(RACINE, f)), `${f} est dans sw.js mais n'existe pas`);
  const manquants = fichiersDe(RACINE).filter((f) => !liste.includes(f));
  assert.deepEqual(manquants, [], "fichiers absents de la liste FICHIERS de sw.js (l'appli ne marcherait pas hors-ligne)");
});

// Seule exception : le crayon à idées de l'administratrice, qui écrit dans la base du Ciné-club. Il ne contacte ces
// deux adresses que si elle est connectée (vérifié sur l'appareil, voir platform/administratrice.js).
const EXCEPTIONS = {
  "platform/administratrice.js": ["https://firestore.googleapis.com/v1/projects/", "https://securetoken.googleapis.com/v1/token"],
};

test("aucune requête vers un site tiers dans les fichiers chargés par l'appli", () => {
  for (const f of fichiersDe(RACINE).filter((f) => /\.(html|css|js|webmanifest)$/.test(f))) {
    let texte = readFileSync(join(RACINE, f), "utf8");
    for (const permis of EXCEPTIONS[f] ?? []) texte = texte.split(permis).join("");
    // Les liens cliquables (<a href>) vers les sources sont permis ; rien d'autre ne doit pointer dehors.
    const sansLiens = texte.replace(/<a\s[^>]*href="https?:\/\/[^"]*"/g, "");
    assert.doesNotMatch(sansLiens, /https?:\/\//, `${f} charge quelque chose depuis un autre site`);
  }
});

test("le manifest est valide et ses icônes existent", () => {
  const m = JSON.parse(readFileSync(join(RACINE, "manifest.webmanifest"), "utf8"));
  assert.equal(m.display, "standalone");
  assert.ok(m.icons.some((i) => i.sizes === "512x512" && i.purpose === "maskable"));
  for (const i of m.icons) assert.ok(existsSync(join(RACINE, i.src)), `icône manquante : ${i.src}`);
});
