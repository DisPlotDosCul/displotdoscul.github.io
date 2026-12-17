// Vérifie dans l'émulateur Firestore les règles de La Clairière et du Chapiteau (15 décembre 2026).
// Lancer comme regles_firestore.mjs. L'adresse de l'administratrice n'est jamais écrite : empreinte fictive pour le test.
import { createHash } from "node:crypto";
import fs from "node:fs";
import { initializeTestEnvironment, assertSucceeds as oui, assertFails as non } from "@firebase/rules-unit-testing";
import { doc, setDoc, getDoc, updateDoc, deleteDoc, collection, query, where, getDocs } from "firebase/firestore";
const H = createHash("sha256").update("admin@test.invalid").digest("hex");
const rules = fs.readFileSync(new URL("../firestore.rules", import.meta.url), "utf8").replace(/== '[0-9a-f]{64}'/, "== '" + H + "'");
const env = await initializeTestEnvironment({ projectId: "demo-clubs", firestore: { rules, host: "127.0.0.1", port: 8085 } });
let ok = 0, ko = 0;
const t = async (n, p) => { try { await p; ok++; } catch (e) { ko++; console.log("ÉCHEC", n, e.message.slice(0, 200)); } };
const db = (u, x) => u ? env.authenticatedContext(u, x || {}).firestore() : env.unauthenticatedContext().firestore();
const A = db("alice"), B = db("bob"), C = db("carol"), Z = db(null), ad = db("adm", { email: "admin@test.invalid", email_verified: true });
await env.withSecurityRulesDisabled(async c => { const f = c.firestore(); for (const u of ["alice", "bob", "carol"]) await setDoc(doc(f, "profils/" + u), { pseudo: u }); await setDoc(doc(f, "profils/bulle"), { pseudo: "b", bulle: true }); });
const r = (uid, vis, lect, x) => Object.assign({ uid, vis, lect, mot: "", ajout: "2026-12-15T10:00:00.000Z", titre: "T", par: "", img: "", lien: "", ref: "", genre: "", lieu: "", ville: "", debut: "", fin: "", prix: "" }, x || {});
const a = (uid, reco, vis, lect, x) => Object.assign({ uid, reco, vis, lect, v: "adore", e: false, mot: "", ajout: "x" }, x || {});
for (const [R, V] of [["musiques", "avisMusiques"], ["spectacles", "avisSpectacles"]]) {
  await t(R + " à tous", oui(setDoc(doc(A, R + "/t"), r("alice", "tous", []))));
  await t(R + " à Bob", oui(setDoc(doc(A, R + "/b"), r("alice", "qqn", ["bob"]))));
  await t(R + " pour soi", oui(setDoc(doc(A, R + "/m"), r("alice", "moi", []))));
  await t("au nom d'un autre", non(setDoc(doc(A, R + "/x"), r("bob", "tous", []))));
  await t("sans compte", non(setDoc(doc(Z, R + "/x"), r("alice", "tous", []))));
  await t("sans titre", non(setDoc(doc(A, R + "/x"), r("alice", "tous", [], { titre: "" }))));
  await t("mot trop long", non(setDoc(doc(A, R + "/x"), r("alice", "tous", [], { mot: "a".repeat(501) }))));
  await t("champ inconnu", non(setDoc(doc(A, R + "/x"), r("alice", "tous", [], { z: 1 }))));
  await t("depuis la bulle", non(setDoc(doc(db("bulle"), R + "/x"), r("bulle", "tous", []))));
  await t("bulle : pour soi", oui(setDoc(doc(db("bulle"), R + "/x"), r("bulle", "moi", []))));
  await t("modifier refusé", non(updateDoc(doc(A, R + "/t"), { mot: "z" })));
  await t("Carol lit public", oui(getDoc(doc(C, R + "/t"))));
  await t("Bob lit le sien", oui(getDoc(doc(B, R + "/b"))));
  await t("Carol ne lit pas celui de Bob", non(getDoc(doc(C, R + "/b"))));
  await t("personne ne lit « pour soi »", non(getDoc(doc(B, R + "/m"))));
  await t("sans compte ne lit pas", non(getDoc(doc(Z, R + "/t"))));
  for (const [k, o, v] of [["vis", "==", "tous"], ["lect", "array-contains", "carol"], ["uid", "==", "carol"]]) for (const X of [R, V]) await t("requête " + X + " " + k, oui(getDocs(query(collection(C, X), where(k, o, v)))));
  await t("requête de tout refusée", non(getDocs(collection(C, R))));
  await t("avis public", oui(setDoc(doc(C, V + "/t__carol"), a("carol", "t", "tous", []))));
  await t("avis changé", oui(setDoc(doc(C, V + "/t__carol"), a("carol", "t", "tous", [], { v: "", e: true }))));
  await t("avis de Bob sur le sien", oui(setDoc(doc(B, V + "/b__bob"), a("bob", "b", "qqn", ["bob", "alice"]))));
  await t("réponse de l'auteure", oui(setDoc(doc(A, V + "/b__alice"), a("alice", "b", "qqn", ["bob", "alice"], { mot: "oui" }))));
  await t("avis rendu public refusé", non(setDoc(doc(B, V + "/b__bob"), a("bob", "b", "tous", []))));
  await t("Carol ne note pas un conseil privé", non(setDoc(doc(C, V + "/b__carol"), a("carol", "b", "qqn", ["bob", "alice"]))));
  await t("Alice lit l'avis de Bob", oui(getDoc(doc(A, V + "/b__bob"))));
  await t("Carol ne lit pas cet avis", non(getDoc(doc(C, V + "/b__bob"))));
  await t("mauvais identifiant", non(setDoc(doc(C, V + "/zz"), a("carol", "t", "tous", []))));
  await t("supprimer celui d'un autre", non(deleteDoc(doc(B, R + "/t"))));
  await t("supprimer le sien", oui(deleteDoc(doc(A, R + "/b"))));
  await t("administratrice supprime", oui(deleteDoc(doc(ad, R + "/t"))));
}
console.log(`${ok} réussis, ${ko} échoués`); await env.cleanup(); process.exit(ko ? 1 : 0);
