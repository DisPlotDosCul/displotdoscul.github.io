// Robot du Ciné-club : toutes les 2 minutes (cron-job.org lance le workflow GitHub Actions), il regarde ce qui est arrivé pour chaque membre inscrit aux
// notifications et l'envoie sur ses appareils. Conseils reçus, messages privés, demandes d'ami, réponses à un avis de recherche,
// et ses idées ou bugs signalés marqués « faits » (17 décembre).
// Secrets GitHub : FIREBASE_SA (le fichier JSON de la clé de service Firebase) et VAPID_PRIVATE.
import admin from "firebase-admin";
import webpush from "web-push";

const VAPID_PUBLIC = "BPhQKHNjvYi5mxY85qGLNSf9g74KDa99AnxuO1B6Ssl0ln7mQRcY70bAjVdPuOis0ur1cpSfddvULP38ArnSF7k";
const SITE = "https://displotdoscul.github.io/carnet-de-films/";

if (!process.env.FIREBASE_SA || !process.env.VAPID_PRIVATE) {
  console.log("Secrets FIREBASE_SA ou VAPID_PRIVATE absents : rien à faire. (Voir docs/NOTIFICATIONS.md.)");
  process.exit(0);
}
// 18 décembre : quota gratuit Firebase du jour dépassé (code 8) → pas un échec : on réessaie au prochain passage,
// sans faire partir un mail d'erreur GitHub toutes les 2 minutes.
process.on("uncaughtException", (e) => {
  if (e && (e.code === 8 || /RESOURCE_EXHAUSTED/.test(String(e.message)))) { console.log("Quota Firebase du jour dépassé : rien envoyé, on réessaiera au prochain passage."); process.exit(0); }
  console.error(e); process.exit(1);
});
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SA)) });
webpush.setVapidDetails("mailto:cineclub@displotdoscul.github.io", VAPID_PUBLIC, process.env.VAPID_PRIVATE);
const db = admin.firestore();

const abos = await db.collection("abonnements").get();
if (abos.empty) { console.log("Aucun appareil inscrit."); process.exit(0); }
const premiere = Date.now() - 15 * 60 * 1000;
// 18 décembre : le quota gratuit de Firebase (50 000 lectures par jour) était dépassé, car chaque passage relisait
// tous les profils et tous les messages de chaque abonné, toutes les 2 minutes. Maintenant on ne lit que les
// nouveautés : une seule requête par collection, sur la date (index simple, rien à créer), depuis le plus ancien « vu »
// des abonnés, sans remonter à plus de 24 h. Puis seulement les profils utiles (nom de l'expéditeur, « bulle »).
const vuDe = (a) => a.vu || new Date(Math.max(premiere, Date.parse(a.inscrit || 0) || premiere)).toISOString();
const plancher = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
let depuis = null;
abos.docs.forEach((d) => { const v = vuDe(d.data() || {}); if (!depuis || v < depuis) depuis = v; });
if (depuis < plancher) depuis = plancher;
const [mAll, pAll, iAll] = await Promise.all([
  db.collection("messages").where("ajout", ">", depuis).get(),
  db.collection("prives").where("ajout", ">", depuis).get(),
  db.collection("idees").where("fait", ">", depuis).get(),
]);
const parDest = (snap, champ) => { const m = {}; snap.forEach((d) => { const k = (d.data() || {})[champ]; if (k) (m[k] = m[k] || []).push(d); }); return m; };
const mPar = parDest(mAll, "to"), pPar = parDest(pAll, "to"), iPar = parDest(iAll, "uid");
console.log("Nouveautés lues : " + mAll.size + " message(s), " + pAll.size + " privé(s), " + iAll.size + " idée(s) faite(s).");
// Profils utiles seulement : les abonnés qui ont quelque chose, et les expéditeurs.
const besoin = new Set();
abos.docs.forEach((d) => { if (mPar[d.id] || pPar[d.id] || iPar[d.id]) besoin.add(d.id); });
[mAll, pAll].forEach((snap) => snap.forEach((d) => { const x = d.data() || {}; if (x.from && besoin.has(x.to)) besoin.add(x.from); }));
const profils = {};
if (besoin.size) (await db.getAll(...[...besoin].map((u) => db.collection("profils").doc(u)))).forEach((d) => { if (d.exists) profils[d.id] = d.data() || {}; });
const nom = (u) => (profils[u] && profils[u].pseudo) || "Un membre";
const vide = { forEach() {} };
const snapDe = (arr) => (arr ? { forEach: (fn) => arr.forEach(fn) } : vide);

let envoyees = 0, numero = 0;
// Journal sans données personnelles (le dépôt est public) : un numéro par abonné, des nombres seulement.
console.log(abos.size + " compte(s) inscrit(s).");
for (const doc of abos.docs) {
  const uid = doc.id, a = doc.data() || {}, apps = a.appareils || {};
  numero++;
  // 17 décembre : « M'envoyer une notification de test » (menu Aa) : une notification sur chaque appareil de ce compte.
  if (a.test && (!a.testFait || a.test > a.testFait) && Object.keys(apps).length) {
    const morts = {};
    for (const [id, ap] of Object.entries(apps)) {
      try {
        await webpush.sendNotification({ endpoint: ap.endpoint, keys: { p256dh: ap.p256dh, auth: ap.auth } }, JSON.stringify({ title: "🎬 Test réussi !", body: "Les notifications du Ciné-club arrivent bien sur cet appareil.", url: SITE, tag: "test" }), { TTL: 3600 });
        console.log("Abonné " + numero + " : test envoyé à un appareil (" + (ap.nom || "?") + ").");
      } catch (e) {
        console.log("Abonné " + numero + " : test refusé par un appareil (" + (ap.nom || "?") + ", code " + (e && e.statusCode) + ").");
        if (e && (e.statusCode === 404 || e.statusCode === 410)) morts["appareils." + id] = admin.firestore.FieldValue.delete();
      }
    }
    await doc.ref.update(Object.assign({ testFait: a.test }, morts));
  }
  if (!Object.keys(apps).length || (profils[uid] || {}).bulle) { console.log("Abonné " + numero + " : " + (Object.keys(apps).length ? "dans sa bulle" : "aucun appareil") + ", ignoré."); continue; }
  // « vu » : la date du dernier élément déjà annoncé. À la première inscription, on ne rappelle pas le passé.
  const vu = vuDe(a);
  const msgs = snapDe(mPar[uid]), prives = snapDe(pPar[uid]), idees = snapDe(iPar[uid]);
  const items = [];
  msgs.forEach((d) => {
    const x = d.data() || {};
    if (!x.ajout || x.ajout <= vu || x.lu || x.from === uid) return;
    if (x.type === "ami-dem") items.push({ at: x.ajout, title: nom(x.from) + " veut être ton ami", body: "Touche pour répondre", url: SITE + "#com=membres", tag: "ami" });
    else if (x.type === "avis-rep") items.push({ at: x.ajout, title: "🔎 Réponse à ton avis de recherche", body: nom(x.from) + " pense que c'est « " + (x.titre || "?") + " »", url: SITE + "#com=avis", tag: "avis" });
    else if (!/^ami-/.test(String(x.type || "")) && x.type !== "avis") items.push({ at: x.ajout, title: "🎁 " + nom(x.from) + " te conseille « " + (x.titre || "un film") + " »", body: x.mot || "Touche pour voir le film", url: SITE + "#com=pourmoi", tag: "conseil" });
  });
  prives.forEach((d) => {
    const x = d.data() || {};
    if (!x.ajout || x.ajout <= vu || x.lu || x.from === uid) return;
    items.push({ at: x.ajout, title: "✉️ " + nom(x.from), body: String(x.texte || "").slice(0, 140), url: SITE + "#dm=" + encodeURIComponent(x.from), tag: "dm-" + x.from });
  });
  // Une idée ou un bug signalé par ce membre, marqué « fait » par Licia.
  idees.forEach((d) => {
    const x = d.data() || {};
    if (x.statut !== "faite" || !x.fait || x.fait <= vu) return;
    const quoi = String(x.texte || x.nom || "").slice(0, 120);
    items.push({ at: x.fait, title: x.kind === "bug" ? "🛠️ Le souci que tu as signalé est corrigé" : "🎉 Ton idée est en ligne !", body: quoi + " · Merci !", url: SITE, tag: "idee-" + d.id });
  });
  console.log("Abonné " + numero + " : " + Object.keys(apps).length + " appareil(s), " + items.length + " nouveauté(s) à envoyer.");
  if (!items.length) continue;
  items.sort((p, q) => (p.at < q.at ? -1 : 1));
  const last = items[items.length - 1].at;
  const n = items.length === 1 ? items[0] : { title: "Ciné-club : " + items.length + " nouveautés", body: items.slice(-3).map((i) => i.title.replace(/^\S+ /, "")).join(" · "), url: SITE + "#com=pourmoi", tag: "plusieurs" };
  const morts = {};
  for (const [id, ap] of Object.entries(apps)) {
    try {
      await webpush.sendNotification({ endpoint: ap.endpoint, keys: { p256dh: ap.p256dh, auth: ap.auth } }, JSON.stringify(n), { TTL: 6 * 3600 });
      envoyees++;
      console.log("Abonné " + numero + " : envoyée à un appareil (" + (ap.nom || "?") + ").");
    } catch (e) {
      // Appareil désinscrit ou appli désinstallée : on l'oublie.
      if (e && (e.statusCode === 404 || e.statusCode === 410)) { morts["appareils." + id] = admin.firestore.FieldValue.delete(); console.log("Abonné " + numero + " : appareil désinscrit (" + (ap.nom || "?") + ", code " + e.statusCode + "), oublié."); }
      else console.log("Abonné " + numero + " : échec d'envoi (" + (ap.nom || "?") + ", code " + (e && e.statusCode) + ").");
    }
  }
  await doc.ref.update(Object.assign({ vu: last }, morts));
}
console.log(envoyees + " notification(s) envoyée(s).");
