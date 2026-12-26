// @ts-check
// Le crayon à idées n'apparaît que pour l'administratrice. NutriStrat n'a pas de compte : on regarde si elle est
// connectée au Ciné-club dans ce navigateur. Les deux applis sont sur le même site, donc le téléphone garde la
// connexion au même endroit, et on la lit sans charger Firebase.
// Pour toutes les autres personnes, rien ne part sur Internet : la vérification se fait sur l'appareil.
//
// Les notes vont dans la collection « pourclaude » de la base du Ciné-club. Ses règles (firestore.rules) sont déjà
// publiées : tout le monde peut lire des notes chiffrées, seule l'administratrice peut écrire. Les identifiants
// commencent par « nutristrat_ » : la tâche du soir du Ciné-club ne lit que les siens (« n_… »), celle de NutriStrat
// que ceux-ci.

// Clé du projet Firebase du Ciné-club. Ce n'est pas un secret : elle est déjà écrite dans la page du Ciné-club.
const CLE_API = "AIzaSyAjvzP8i2UYZxJqfJUygmCq1jo3sSoVZys";
const PROJET = "cineclub-displotdoscul";
// Empreinte (SHA-256) de l'adresse de l'administratrice, la même que dans le Ciné-club et dans firestore.rules :
// l'adresse elle-même n'apparaît nulle part.
const EMPREINTE_ADMIN = "65c788e6acf1bcd06aca88fd2ff5d057db1a7ebe900419c2daec3e35c77673a2";
const ENTREE = "firebase:authUser:" + CLE_API + ":[DEFAULT]";
const NOTES = "https://firestore.googleapis.com/v1/projects/" + PROJET + "/databases/(default)/documents/pourclaude/";
const JETON = "https://securetoken.googleapis.com/v1/token?key=" + CLE_API;

/** Début de l'identifiant des notes NutriStrat dans la collection partagée. */
export const PREFIXE_NOTE = "nutristrat_";

/**
 * @typedef {Object} Compte
 * @property {string} uid
 * @property {string} email
 * @property {boolean} verifie adresse vérifiée (les règles de la base l'exigent)
 * @property {string} rafraichir jeton qui permet d'en obtenir un neuf
 * @property {string} jeton jeton d'identité actuel
 * @property {number} expire fin de validité du jeton (ms depuis 1970)
 */

/**
 * Lit la connexion telle que Firebase la range (un objet, ou son texte JSON).
 * @param {unknown} brut
 * @returns {Compte | null}
 */
export function lireConnexion(brut) {
  let u = brut;
  if (typeof u === "string") { try { u = JSON.parse(u); } catch { return null; } }
  if (!u || typeof u !== "object") return null;
  const o = /** @type {Record<string, any>} */ (u);
  if (typeof o.uid !== "string" || typeof o.email !== "string" || !o.uid || !o.email) return null;
  const s = o.stsTokenManager && typeof o.stsTokenManager === "object" ? o.stsTokenManager : {};
  return {
    uid: o.uid, email: o.email, verifie: o.emailVerified === true,
    rafraichir: typeof s.refreshToken === "string" ? s.refreshToken : "",
    jeton: typeof s.accessToken === "string" ? s.accessToken : "",
    expire: Number(s.expirationTime) || 0,
  };
}

/** @param {string} texte @returns {Promise<string>} empreinte SHA-256 en hexadécimal */
export async function empreinte(texte) {
  const b = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(texte));
  return Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");
}

/**
 * La connexion rangée par Firebase dans IndexedDB, sans jamais créer la base si elle n'existe pas
 * (une base vide gênerait Firebase au prochain passage sur le Ciné-club).
 * @returns {Promise<unknown>}
 */
function lireIndexedDB() {
  return new Promise((fin) => {
    /** @type {IDBOpenDBRequest} */
    let req;
    try { req = indexedDB.open("firebaseLocalStorageDb"); } catch { fin(null); return; }
    req.onupgradeneeded = () => { try { req.transaction?.abort(); } catch { /* rien */ } };
    req.onerror = () => fin(null);
    req.onblocked = () => fin(null);
    req.onsuccess = () => {
      const db = req.result;
      try {
        if (!db.objectStoreNames.contains("firebaseLocalStorage")) { db.close(); fin(null); return; }
        const g = db.transaction("firebaseLocalStorage", "readonly").objectStore("firebaseLocalStorage").get(ENTREE);
        g.onsuccess = () => { db.close(); fin(g.result ? g.result.value : null); };
        g.onerror = () => { db.close(); fin(null); };
      } catch { db.close(); fin(null); }
    };
  });
}

/**
 * @param {Compte | null} c
 * @returns {Promise<boolean>} vrai si c'est l'administratrice, adresse vérifiée
 */
export async function estAdministratrice(c) {
  return !!c && c.verifie && (await empreinte(c.email.toLowerCase())) === EMPREINTE_ADMIN;
}

/** @returns {Promise<Compte | null>} le compte de l'administratrice si elle est connectée au Ciné-club ici, sinon null */
export async function compteAdministratrice() {
  /** @type {unknown} */
  let brut = null;
  if (typeof indexedDB !== "undefined") brut = await lireIndexedDB().catch(() => null);
  if (!brut) { try { brut = localStorage.getItem(ENTREE); } catch { brut = null; } }
  const c = lireConnexion(brut);
  return (await estAdministratrice(c)) ? c : null;
}

/**
 * Un jeton d'identité encore valable au moins une minute ; sinon on en demande un neuf.
 * @param {Compte} c
 */
async function jetonValable(c) {
  if (c.jeton && c.expire - Date.now() > 60_000) return c.jeton;
  if (!c.rafraichir) throw new Error("pas de jeton");
  const r = await fetch(JETON, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=refresh_token&refresh_token=" + encodeURIComponent(c.rafraichir),
  });
  if (!r.ok) throw new Error("jeton refusé (" + r.status + ")");
  const j = await r.json();
  c.jeton = String(j.id_token || "");
  c.expire = Date.now() + (Number(j.expires_in) || 3600) * 1000;
  if (j.refresh_token) c.rafraichir = String(j.refresh_token);
  return c.jeton;
}

/**
 * Les champs d'un document au format de l'interface web de Firestore.
 * @param {Record<string, string | number>} champs
 */
export function champsFirestore(champs) {
  /** @type {Record<string, { stringValue: string } | { integerValue: string }>} */
  const f = {};
  for (const [k, v] of Object.entries(champs)) f[k] = typeof v === "number" ? { integerValue: String(Math.trunc(v)) } : { stringValue: String(v) };
  return { fields: f };
}

/**
 * Dépose (ou remplace) une note chiffrée.
 * @param {Compte} c
 * @param {string} id
 * @param {Record<string, string | number>} champs
 */
export async function deposerNote(c, id, champs) {
  const r = await fetch(NOTES + encodeURIComponent(id), {
    method: "PATCH",
    headers: { Authorization: "Bearer " + await jetonValable(c), "Content-Type": "application/json" },
    body: JSON.stringify(champsFirestore(champs)),
  });
  if (!r.ok) throw new Error("note refusée (" + r.status + ")");
}

/**
 * Retire une note (effacée sur le téléphone avant le passage de la tâche).
 * @param {Compte} c
 * @param {string} id
 */
export async function retirerNote(c, id) {
  const r = await fetch(NOTES + encodeURIComponent(id), { method: "DELETE", headers: { Authorization: "Bearer " + await jetonValable(c) } });
  if (!r.ok && r.status !== 404) throw new Error("retrait refusé (" + r.status + ")");
}
