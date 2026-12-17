// Règles des Bulles d'idées et du Carnet SPM (17 décembre 2026). Lancer comme regles_firestore.mjs.
import { createHash } from "node:crypto";
import fs from "node:fs";
import { initializeTestEnvironment, assertSucceeds as oui, assertFails as non } from "@firebase/rules-unit-testing";
import { doc, setDoc, getDoc, deleteDoc, collection, getDocs } from "firebase/firestore";
const H = createHash("sha256").update("admin@test.invalid").digest("hex");
const rules = fs.readFileSync(new URL("../firestore.rules", import.meta.url), "utf8").replace(/== '[0-9a-f]{64}'/, "== '" + H + "'");
const env = await initializeTestEnvironment({ projectId: "demo-applis", firestore: { rules, host: "127.0.0.1", port: 8085 } });
let ok = 0, ko = 0;
const t = async (n, p) => { try { await p; ok++; } catch (e) { ko++; console.log("ÉCHEC", n, e.message.slice(0, 200)); } };
const A = env.authenticatedContext("alice").firestore(), B = env.authenticatedContext("bob").firestore(), Z = env.unauthenticatedContext().firestore();
const L = env.authenticatedContext("adm", { email: "admin@test.invalid", email_verified: true }).firestore(), F = env.authenticatedContext("faux", { email: "admin@test.invalid", email_verified: false }).firestore();
await t("ses idées", oui(setDoc(doc(A, "bulles/users/alice/i1"), { t: "x", at: 1 })));
await t("relire ses idées", oui(getDocs(collection(A, "bulles/users/alice"))));
await t("sa voix", oui(setDoc(doc(A, "bulles/users/alice/lists/voix/moi"), { p: 3 })));
await t("supprimer", oui(deleteDoc(doc(A, "bulles/users/alice/i1"))));
for (const [n, d] of [["Bob", B], ["sans compte", Z], ["administratrice", L]]) {
  await t(n + " ne lit pas les idées d'Alice", non(getDocs(collection(d, "bulles/users/alice"))));
  await t(n + " ne lit pas la voix d'Alice", non(getDoc(doc(d, "bulles/users/alice/lists/voix/moi"))));
  await t(n + " n'écrit pas chez Alice", non(setDoc(doc(d, "bulles/users/alice/i2"), { t: "x" })));
}
await t("carnet de l'administratrice", oui(setDoc(doc(L, "spm/users/adm/spm"), { name: "" })));
await t("jours de l'administratrice", oui(setDoc(doc(L, "spm/users/adm/spm/days/2026-12-17"), { s: {} })));
await t("relire ses jours", oui(getDocs(collection(L, "spm/users/adm/spm/days"))));
await t("Alice ne peut pas envoyer son carnet", non(setDoc(doc(A, "spm/users/alice/spm/days/2026-12-17"), { s: {} })));
await t("adresse non vérifiée", non(setDoc(doc(F, "spm/users/faux/spm"), { name: "" })));
for (const [n, d] of [["Alice", A], ["sans compte", Z]]) await t(n + " ne lit pas le carnet", non(getDocs(collection(d, "spm/users/adm/spm/days"))));
console.log(`${ok} réussis, ${ko} échoués`); await env.cleanup(); process.exit(ko ? 1 : 0);
