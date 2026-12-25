// @ts-check
// Ce qui dépend de l'endroit où l'appli tourne (navigateur ou, plus tard, Capacitor).
// Pour l'emballer en appli native, on écrira platform/capacitor.js avec les mêmes fonctions.

/** Enregistre le service worker, qui garde l'appli et ses données pour le hors-ligne. */
export function activerHorsLigne() {
  // Sous Capacitor les fichiers sont déjà sur le téléphone : pas de service worker.
  if (/** @type {any} */ (window).Capacitor) return;
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("sw.js", { scope: "./" }).catch(() => {});
}

// ---------- Installation sur le téléphone ----------
// Chrome, Edge et Samsung Internet proposent l'installation par un événement : on le garde pour le moment où la personne touche le bouton.
/** @type {any} */
let invitation = null;
let vientDEtreInstallee = false;
/** @type {() => void} */
let auChangement = () => {};
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); invitation = e; });
window.addEventListener("appinstalled", () => { vientDEtreInstallee = true; invitation = null; auChangement(); });

/** @param {() => void} f appelée quand l'appli vient d'être installée */
export function quandInstallee(f) { auChangement = f; }

/** @returns {boolean} vrai si l'appli est ouverte depuis son icône, ou vient d'être installée */
export function estInstallee() {
  const w = /** @type {any} */ (window);
  return vientDEtreInstallee || !!w.Capacitor || matchMedia("(display-mode: standalone)").matches || w.navigator.standalone === true;
}

/** Ouvre la fenêtre d'installation du téléphone. @returns {boolean} faux si le navigateur n'en propose pas */
export function proposerInstallation() {
  if (!invitation) return false;
  const i = invitation;
  invitation = null; // une invitation ne sert qu'une fois
  i.prompt();
  return true;
}

/** @returns {{ gestes: string[], note: string }} les gestes à faire à la main */
export function gestesInstallation() {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1))
    return { gestes: ["Toucher Partager, le carré avec une flèche vers le haut.", "Choisir « Sur l'écran d'accueil », puis « Ajouter »."], note: "Rien de tout ça à l'écran ? Ouvrir d'abord cette page dans Safari." };
  if (/Android/.test(ua))
    return { gestes: ["Toucher ⋮, en haut à droite.", "Choisir « Ajouter à l'écran d'accueil », puis « Installer »."], note: "Rien de tout ça à l'écran ? Ouvrir d'abord cette page dans Chrome. Si l'appli est déjà installée, elle est rangée parmi les applis du téléphone." };
  return { gestes: ["Ouvrir cette page dans Chrome ou Edge.", "Cliquer sur l'icône d'installation, au bout de la barre d'adresse."], note: "" };
}

// ---------- Partager ou copier un texte (liste de courses) ----------
/**
 * Ouvre le partage du téléphone (SMS, messagerie, notes…) ; sinon copie le texte.
 * @param {string} titre
 * @param {string} texte
 * @returns {Promise<"partage" | "copie" | "annule" | "echec">}
 */
export async function partagerTexte(titre, texte) {
  if (navigator.share) {
    try { await navigator.share({ title: titre, text: texte }); return "partage"; }
    catch (e) { if (/** @type {any} */ (e)?.name === "AbortError") return "annule"; }
  }
  return copierTexte(texte);
}

/**
 * @param {string} texte
 * @returns {Promise<"copie" | "echec">}
 */
export async function copierTexte(texte) {
  try { await navigator.clipboard.writeText(texte); return "copie"; }
  catch { return "echec"; }
}

/** @returns {boolean} vrai si le téléphone sait partager directement */
export function peutPartager() { return typeof navigator.share === "function"; }

// ---------- Écran allumé pendant la recette ----------
/** @type {any} */
let verrou = null;
let veutEcranAllume = false;

async function demanderVerrou() {
  const wl = /** @type {any} */ (navigator).wakeLock;
  if (!wl || !veutEcranAllume || verrou) return;
  try {
    verrou = await wl.request("screen");
    verrou.addEventListener("release", () => { verrou = null; });
  } catch { verrou = null; }
}
// Le téléphone relâche le verrou quand l'appli passe en arrière-plan : on le redemande au retour.
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") demanderVerrou(); });

/** @returns {boolean} vrai si le navigateur sait garder l'écran allumé */
export function peutGarderEcranAllume() { return "wakeLock" in navigator; }

/**
 * Garde l'écran allumé (ou le laisse s'éteindre à nouveau).
 * @param {boolean} oui
 * @returns {Promise<boolean>} vrai si l'écran restera allumé
 */
export async function garderEcranAllume(oui) {
  veutEcranAllume = oui;
  if (oui) { await demanderVerrou(); return verrou !== null; }
  if (verrou) { try { await verrou.release(); } catch { /* déjà relâché */ } verrou = null; }
  return false;
}

/** Fait vibrer le téléphone, s'il sait le faire (fin d'un minuteur). @param {number[]} motif */
export function vibrer(motif) {
  if (typeof navigator.vibrate === "function") navigator.vibrate(motif);
}
