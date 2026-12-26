import { test } from "node:test";
import assert from "node:assert/strict";
import { joindre, coller, texteErreur } from "../platform/dictee.js";
import { lireConnexion, empreinte, estAdministratrice, champsFirestore, PREFIXE_NOTE } from "../platform/administratrice.js";
import { chiffrerPour, versBase64, depuisBase64, CLE_PUBLIQUE_TACHE } from "../platform/chiffrement.js";
import { idNote, statutNote, STATUTS } from "../storage/crayon.js";

test("dictée : les résultats répétés d'Android ne doublent pas les mots", () => {
  assert.equal(joindre(["je", "je veux", "je veux une recette"]), "je veux une recette");
  assert.equal(joindre(["Je veux une recette", "je veux"]), "Je veux une recette");
  assert.equal(joindre(["une recette rapide", "avec des lentilles"]), "une recette rapide avec des lentilles");
  assert.equal(joindre(["", "  ", "Ça marche  bien"]), "Ça marche bien");
  assert.equal(coller("", "ajoute un bouton"), "Ajoute un bouton");
  assert.equal(coller("Ajoute un bouton", "en haut"), "Ajoute un bouton en haut");
  assert.equal(coller("Déjà écrit  ", ""), "Déjà écrit  ");
  assert.match(texteErreur("not-allowed"), /micro/i);
  assert.match(texteErreur("inconnu"), /n'a pas pu démarrer/);
});

test("connexion du Ciné-club : lue telle que Firebase la range, refusée si incomplète", () => {
  const brut = { uid: "u1", email: "Test@Exemple.fr", emailVerified: true, stsTokenManager: { refreshToken: "r", accessToken: "a", expirationTime: 123 } };
  assert.deepEqual(lireConnexion(brut), { uid: "u1", email: "Test@Exemple.fr", verifie: true, rafraichir: "r", jeton: "a", expire: 123 });
  assert.deepEqual(lireConnexion(JSON.stringify(brut)), lireConnexion(brut));
  assert.equal(lireConnexion(null), null);
  assert.equal(lireConnexion("pas du json"), null);
  assert.equal(lireConnexion({ uid: "u1" }), null);
  assert.equal(lireConnexion({ ...brut, stsTokenManager: undefined })?.rafraichir, "");
});

test("seule l'adresse de l'administratrice, vérifiée, ouvre le crayon", async () => {
  assert.equal(await empreinte("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  const autre = lireConnexion({ uid: "u", email: "quelqu.un@exemple.fr", emailVerified: true });
  assert.equal(await estAdministratrice(autre), false);
  assert.equal(await estAdministratrice(null), false);
});

test("champs au format Firestore : nombres entiers et textes", () => {
  assert.deepEqual(champsFirestore({ k: "a", v: 1, d: "2026-12-25" }), {
    fields: { k: { stringValue: "a" }, v: { integerValue: "1" }, d: { stringValue: "2026-12-25" } },
  });
});

test("chiffrement : seule la clé privée relit la note", async () => {
  const subtle = globalThis.crypto.subtle;
  const paire = await subtle.generateKey({ name: "RSA-OAEP", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["encrypt", "decrypt"]);
  const pub = versBase64(await subtle.exportKey("spki", paire.publicKey));
  const note = { t: "Ajoute un minuteur « œufs mollets »", w: "écran « Recette »", d: "2026-12-25T22:00:00.000Z", app: "nutristrat" };
  const { k, iv, c } = await chiffrerPour(note, pub);
  assert.doesNotMatch(c, /minuteur/);
  const aes = await subtle.decrypt({ name: "RSA-OAEP" }, paire.privateKey, depuisBase64(k));
  const cle = await subtle.importKey("raw", aes, "AES-GCM", false, ["decrypt"]);
  const clair = await subtle.decrypt({ name: "AES-GCM", iv: depuisBase64(iv) }, cle, depuisBase64(c));
  assert.deepEqual(JSON.parse(new TextDecoder().decode(clair)), note);
});

test("la clé publique de la tâche du soir est une clé RSA valable", async () => {
  const cle = await globalThis.crypto.subtle.importKey("spki", depuisBase64(CLE_PUBLIQUE_TACHE), { name: "RSA-OAEP", hash: "SHA-256" }, true, ["encrypt"]);
  assert.equal(/** @type {any} */ (cle.algorithm).modulusLength, 2048);
});

test("notes : identifiant propre à NutriStrat, et statut de la tâche seulement pour la dernière version", () => {
  const id = idNote("2026-12-25T22:41:05.123Z");
  assert.equal(id, "nutristrat_20261225224105123");
  assert.ok(id.startsWith(PREFIXE_NOTE));
  // La tâche du Ciné-club ne lit que les identifiants « n_… » : ceux de NutriStrat ne doivent jamais y ressembler.
  assert.ok(!id.startsWith("n_"));
  const n = { id, t: "x", d: "2026-12-25T22:41:05.123Z", maj: "2026-12-25T22:41:05.123Z", w: "", envoyee: true };
  assert.equal(statutNote(n, {}), "");
  assert.equal(statutNote(n, { [id]: { maj: n.maj, statut: "fait" } }), "fait");
  assert.equal(statutNote(n, { [id]: { maj: "2026-12-25T20:00:00.000Z", statut: "fait" } }), "", "note modifiée depuis le passage de la tâche");
  assert.equal(statutNote(n, { [id]: { maj: n.maj, statut: "bizarre" } }), "");
  assert.deepEqual(Object.keys(STATUTS), ["fait", "deja_fait", "question", "a_voir", "ignore"]);
});
