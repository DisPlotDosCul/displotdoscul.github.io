// @ts-check
// Dictée vocale en français (reconnaissance vocale du navigateur), reprise du crayon du Ciné-club, qui a déjà réglé
// les soucis d'Android : écoute continue (pas de bip à chaque phrase), mots répétés retirés, relance seule après
// une pause, arrêt seul après environ une minute de silence, et un message clair quand le micro ne démarre pas.

const UA = typeof navigator === "undefined" ? "" : navigator.userAgent || "";
const ANDROID = /Android/i.test(UA);
const TELEPHONE = /Android|iPhone|iPad/i.test(UA);
const WINDOWS = /Windows/i.test(UA);
const MAC = /Macintosh|Mac OS/i.test(UA) && !/iPhone|iPad/i.test(UA);
const FIREFOX = /Firefox\//i.test(UA);
const AUTRE_SOLUTION = WINDOWS ? "Autre solution : touche dans le cadre puis appuie sur la touche Windows + H (dictée de Windows)."
  : TELEPHONE ? "Autre solution : le micro du clavier du téléphone."
  : "Autre solution : la dictée du système (sur Mac, deux fois la touche Fn).";
const REGLAGES_SON = WINDOWS ? "Paramètres › Système › Son › Entrée" : MAC ? "Réglages Système › Son › Entrée" : "les réglages de son de l'ordinateur";

/** Pourquoi la dictée ne marche pas, et quoi faire. */
const ERREURS = {
  "not-allowed": "Le micro est refusé pour ce site. Touche le cadenas à gauche de l'adresse, mets Micro sur « Autoriser », puis réessaie.",
  "service-not-allowed": WINDOWS ? "Windows bloque la dictée en ligne : Paramètres › Confidentialité › Voix, puis active « Reconnaissance vocale en ligne »."
    : MAC ? "Le Mac bloque la dictée : Réglages Système › Clavier, puis active la Dictée."
    : "Ce navigateur ne propose pas la dictée sur ce site.",
  "audio-capture": TELEPHONE ? "Aucun micro n'a été trouvé, ou une autre appli l'utilise déjà." : "Aucun micro n'a été trouvé, ou un autre logiciel l'utilise déjà. Vérifie : " + REGLAGES_SON + ".",
  "network": "La dictée du navigateur ne répond pas : elle passe par Internet. Vérifie la connexion ; un VPN ou un bloqueur peuvent la couper.",
  "language-not-supported": "Ce navigateur ne sait pas écouter le français.",
  "timeout": "Le micro ne démarre pas. Une demande d'autorisation est peut-être restée cachée près de l'adresse, ou une autre appli utilise le micro.",
  "unsupported": FIREFOX ? "Firefox n'a pas de dictée. Ouvre NutriStrat dans Chrome ou Edge." : "Ce navigateur n'a pas de dictée. Ouvre NutriStrat dans Chrome, Edge ou Safari.",
};

export const ECOUTE = "J'écoute… Parle normalement, le texte s'écrit au fur et à mesure.";

/** @param {string} code */
export function texteErreur(code) {
  return (ERREURS[/** @type {keyof typeof ERREURS} */ (code)] || "La dictée n'a pas pu démarrer.") + " " + AUTRE_SOLUTION;
}

/** @param {string} s texte simplifié pour comparer deux morceaux entendus */
function cle(s) {
  return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}

/**
 * Les morceaux entendus, mis bout à bout. Sur Android, chaque résultat reprend souvent le précédent en plus long
 * (« je », « je veux », « je veux une recette ») : on remplace au lieu d'ajouter, ce qui évite les mots en double.
 * @param {string[]} morceaux
 */
export function joindre(morceaux) {
  /** @type {string[]} */
  const sortie = [];
  for (const brut of morceaux) {
    const t = String(brut || "").replace(/\s+/g, " ").trim();
    const b = cle(t);
    if (!b) continue;
    const dernier = sortie.length ? sortie[sortie.length - 1] : "";
    const a = cle(dernier);
    if (dernier && b.startsWith(a)) sortie[sortie.length - 1] = t;
    else if (dernier && a.startsWith(b)) continue;
    else sortie.push(t);
  }
  return sortie.join(" ");
}

/**
 * Ajoute ce qui vient d'être dit à ce qui était déjà écrit (majuscule au début d'une note vide).
 * @param {string} base
 * @param {string} dit
 */
export function coller(base, dit) {
  if (!dit) return base;
  if (!base) return dit.charAt(0).toUpperCase() + dit.slice(1);
  return base.replace(/\s*$/, " ") + dit;
}

/** @returns {any} le constructeur de reconnaissance vocale du navigateur, s'il existe */
function Reconnaissance() {
  const w = /** @type {any} */ (globalThis);
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

/**
 * @param {Object} r
 * @param {() => string} r.texteActuel ce qui est écrit dans le cadre au démarrage
 * @param {(texte: string) => void} r.ecrire nouveau texte du cadre
 * @param {(message: string, erreur: boolean) => void} r.dire message d'état (vide pour l'effacer)
 * @param {() => void} r.fin la dictée s'est arrêtée seule (bouton à remettre sur « Dicter »)
 * @param {number} [r.max] longueur maximale du texte
 */
export function creerDictee({ texteActuel, ecrire, dire, fin, max = 1000 }) {
  let voulu = false; // vrai tant qu'on n'a pas appuyé sur « Arrêter »
  /** @type {any} */
  let rec = null;
  let base = "", texte = "", muet = 0, entendu = false, essais = 0, actif = false, message = "", erreur = false;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let relance;
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let attente;

  /** @param {string} m @param {boolean} [err] */
  function annonce(m, err = false) { message = m; erreur = err; dire(m, err); }

  /** @param {boolean} jeter on jette ce qui n'est pas encore écrit ; sinon le dernier morceau s'écrit encore */
  function couper(jeter) {
    voulu = false; clearTimeout(relance); clearTimeout(attente);
    const r = rec; if (!r) return;
    if (jeter) { rec = null; try { r.abort(); } catch { /* rien */ } }
    else { try { r.stop(); } catch { rec = null; } }
  }

  /** @param {string} code */
  function echec(code) {
    couper(true);
    annonce(texteErreur(code), true);
    fin();
  }

  // Le micro n'a pas encore démarré : le plus souvent le navigateur attend un « Autoriser » qu'on ne voit pas.
  function guetter() {
    clearTimeout(attente); actif = false;
    attente = setTimeout(() => {
      if (!voulu || actif || entendu) return;
      annonce("Le navigateur attend ton autorisation : touche « Autoriser » dans la petite fenêtre près de l'adresse.");
      attente = setTimeout(() => { if (voulu && !actif && !entendu) annonce(texteErreur("timeout"), true); }, 12000);
    }, 1800);
  }

  function enDirect() {
    actif = true; clearTimeout(attente);
    if (voulu && message && (erreur || /autorisation/.test(message))) annonce(ECOUTE);
  }

  function ecouter() {
    if (!voulu) return;
    const R = Reconnaissance();
    /** @type {any} */
    let r;
    try { r = new R(); } catch { echec(""); return; }
    r.lang = "fr-FR"; r.continuous = true; r.interimResults = true; r.maxAlternatives = 1;
    let entendus = "";
    r.onstart = r.onaudiostart = () => { if (rec === r) enDirect(); };
    r.onresult = (/** @type {any} */ e) => {
      if (rec !== r) return;
      /** @type {string[]} */
      const morceaux = [];
      for (let i = 0; i < e.results.length; i++) morceaux.push(e.results[i][0].transcript);
      entendus = joindre(morceaux); muet = 0; entendu = true; enDirect();
      texte = coller(base, entendus).slice(0, max);
      ecrire(texte);
      if (message && !erreur) annonce("");
    };
    r.onerror = (/** @type {any} */ e) => {
      if (rec !== r) return;
      const c = (e && e.error) || "";
      if (c === "no-speech" || c === "aborted") return;
      if (c in ERREURS || !entendu) echec(c);
    };
    r.onend = () => {
      if (rec !== r) return;
      rec = null; base = texte;
      if (!entendus) muet++;
      if (voulu && muet === 2 && !entendu) annonce(TELEPHONE ? "Je n'entends rien. Vérifie que le micro du téléphone n'est pas couvert, et que le site a le droit de l'utiliser." : "Je n'entends rien. Vérifie que le bon micro est choisi (" + REGLAGES_SON + ") et qu'il n'est pas coupé.");
      // Relance après une pause ; au bout d'environ une minute de silence, la dictée s'arrête d'elle-même.
      if (voulu && muet < 12) { clearTimeout(relance); relance = setTimeout(ecouter, ANDROID ? 250 : 80); return; }
      if (voulu) annonce("Dictée arrêtée après un long silence.");
      voulu = false; fin();
    };
    try { r.start(); rec = r; essais = 0; }
    catch {
      rec = null;
      // Une relance trop rapide peut être refusée : on réessaie un peu plus tard avant d'abandonner.
      if (entendu && essais++ < 4) { clearTimeout(relance); relance = setTimeout(ecouter, 400); } else echec("");
    }
  }

  return {
    /** @returns {boolean} vrai si la dictée est en marche */
    enCours: () => voulu,
    demarrer() {
      if (voulu) return;
      if (!Reconnaissance()) { annonce(texteErreur("unsupported"), true); fin(); return; }
      if (rec) { const o = rec; rec = null; try { o.abort(); } catch { /* rien */ } }
      texte = base = texteActuel();
      voulu = true; muet = 0; entendu = false;
      annonce(ECOUTE);
      guetter(); ecouter();
    },
    /** @param {boolean} [jeter] */
    arreter(jeter = false) {
      const r0 = rec;
      couper(jeter);
      if (!jeter) annonce("");
      // Si le navigateur ne répond plus, on coupe quand même.
      setTimeout(() => { if (r0 && rec === r0) { rec = null; try { r0.abort(); } catch { /* rien */ } } }, 1500);
    },
    /** Une correction à la main pendant la dictée : on repart de ce qui est écrit. @param {string} t */
    corriger(t) {
      texte = base = t;
      if (!rec) return;
      const r = rec; rec = null;
      try { r.abort(); } catch { /* rien */ }
      if (voulu) { clearTimeout(relance); relance = setTimeout(ecouter, 80); }
    },
  };
}
