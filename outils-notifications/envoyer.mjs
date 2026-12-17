// Robot du Ciné-club : toutes les 10 minutes (GitHub Actions), il regarde ce qui est arrivé pour chaque membre inscrit aux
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
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SA)) });
webpush.setVapidDetails("mailto:cineclub@displotdoscul.github.io", VAPID_PUBLIC, process.env.VAPID_PRIVATE);
const db = admin.firestore();

const abos = await db.collection("abonnements").get();
if (abos.empty) { console.log("Aucun appareil inscrit."); process.exit(0); }
const profils = {};
(await db.collection("profils").get()).forEach((d) => { profils[d.id] = d.data() || {}; });
const nom = (u) => (profils[u] && profils[u].pseudo) || "Un membre";
const premiere = Date.now() - 15 * 60 * 1000;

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
  const vu = a.vu || new Date(Math.max(premiere, Date.parse(a.inscrit || 0) || premiere)).toISOString();
  const [msgs, prives, idees] = await Promise.all([
    db.collection("messages").where("to", "==", uid).get(),
    db.collection("prives").where("to", "==", uid).get(),
    db.collection("idees").where("uid", "==", uid).get(),
  ]);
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
  const ignores = { lus: 0, anciens: 0 };
  msgs.forEach((d) => { const x = d.data() || {}; if (x.lu) ignores.lus++; else if (x.ajout && x.ajout <= vu) ignores.anciens++; });
  prives.forEach((d) => { const x = d.data() || {}; if (x.lu) ignores.lus++; else if (x.ajout && x.ajout <= vu) ignores.anciens++; });
  console.log("Abonné " + numero + " : " + Object.keys(apps).length + " appareil(s), " + items.length + " nouveauté(s) à envoyer, " + ignores.lus + " déjà lue(s), " + ignores.anciens + " déjà annoncée(s) ou trop ancienne(s).");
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
