// Robot du Ciné-club : toutes les 10 minutes (GitHub Actions), il regarde ce qui est arrivé pour chaque membre inscrit aux
// notifications et l'envoie sur ses appareils. Conseils reçus, messages privés, demandes d'ami, réponses à un avis de recherche.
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

let envoyees = 0;
for (const doc of abos.docs) {
  const uid = doc.id, a = doc.data() || {}, apps = a.appareils || {};
  if (!Object.keys(apps).length || (profils[uid] || {}).bulle) continue;
  // « vu » : la date du dernier élément déjà annoncé. À la première inscription, on ne rappelle pas le passé.
  const vu = a.vu || new Date(Math.max(premiere, Date.parse(a.inscrit || 0) || premiere)).toISOString();
  const [msgs, prives] = await Promise.all([
    db.collection("messages").where("to", "==", uid).get(),
    db.collection("prives").where("to", "==", uid).get(),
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
  if (!items.length) continue;
  items.sort((p, q) => (p.at < q.at ? -1 : 1));
  const last = items[items.length - 1].at;
  const n = items.length === 1 ? items[0] : { title: "Ciné-club : " + items.length + " nouveautés", body: items.slice(-3).map((i) => i.title.replace(/^\S+ /, "")).join(" · "), url: SITE + "#com=pourmoi", tag: "plusieurs" };
  const morts = {};
  for (const [id, ap] of Object.entries(apps)) {
    try {
      await webpush.sendNotification({ endpoint: ap.endpoint, keys: { p256dh: ap.p256dh, auth: ap.auth } }, JSON.stringify(n), { TTL: 6 * 3600 });
      envoyees++;
    } catch (e) {
      // Appareil désinscrit ou appli désinstallée : on l'oublie.
      if (e && (e.statusCode === 404 || e.statusCode === 410)) morts["appareils." + id] = admin.firestore.FieldValue.delete();
      else console.log("Échec d'envoi (" + (e && e.statusCode) + ")");
    }
  }
  await doc.ref.update(Object.assign({ vu: last }, morts));
}
console.log(envoyees + " notification(s) envoyée(s).");
