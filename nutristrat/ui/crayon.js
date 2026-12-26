// @ts-check
// Crayon à idées de l'administratrice : un onglet sur le bord droit, visible par elle seule (connectée au Ciné-club
// dans ce navigateur). Chaque note est gardée sur le téléphone, puis chiffrée et transmise à la tâche du soir de
// Claude, qui applique ce qu'elle peut et envoie un récapitulatif. Sans réseau, la note attend et part plus tard.
import { chargerNotes, garderNotes, idNote, statutNote as statut, STATUTS } from "../storage/crayon.js";
import { echapper } from "./html.js";
import { compteAdministratrice, deposerNote, retirerNote } from "../platform/administratrice.js";
import { chiffrerPour } from "../platform/chiffrement.js";
import { creerDictee } from "../platform/dictee.js";
import { copierTexte } from "../platform/web.js";

const MAX = 1000;
/** Heure de passage de la tâche du soir (heure de Paris), pour le dire dans le message. */
const HEURE_TACHE = "22 h 40";

/** @typedef {import("../storage/crayon.js").Note} Note */

let etat = chargerNotes();
/** @param {Note} n */
const statutNote = (n) => statut(n, suivi);
function garder() { garderNotes(etat); }

/** @type {import("../storage/crayon.js").Suivi} */
let suivi = {};

async function lireSuivi() {
  try {
    const r = await fetch("outils/notes-claude-traitees.json", { cache: "no-store" });
    if (r.ok) { const j = await r.json(); if (j && typeof j === "object") suivi = j; }
  } catch { /* hors connexion : on garde le dernier état */ }
}

/** @returns {string} l'endroit de l'appli où l'on écrit, pour que Claude s'y retrouve */
function ici() {
  const theme = document.documentElement.classList.contains("theme-crepuscule") ? "Crépuscule" : "Jour";
  return ("écran « " + document.title.replace(/ · NutriStrat$/, "") + " » (" + (location.hash || "#/cuisiner") + ") · " + theme + " · " + window.innerWidth + " px").slice(0, 200);
}

/** @param {string} iso */
function quand(iso) {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "" : d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) + ", " + d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

/**
 * @param {import("../platform/administratrice.js").Compte} compte
 * @param {Note} n
 */
async function transmettre(compte, n) {
  const chiffre = await chiffrerPour({ t: n.t, w: n.w, d: n.d, app: "nutristrat" });
  await deposerNote(compte, n.id, { ...chiffre, d: n.d, maj: n.maj, v: 1 });
}

/**
 * Installe le crayon si l'administratrice est connectée ; ne fait rien (et n'appelle aucun site) sinon.
 * @returns {Promise<boolean>} vrai si le crayon est affiché
 */
export async function brancherCrayon() {
  const trouve = await compteAdministratrice().catch(() => null);
  if (!trouve) return false;
  const compte = trouve;

  document.body.insertAdjacentHTML("beforeend",
    '<button type="button" class="crayon-bouton" id="crayon-bouton" aria-expanded="false" aria-controls="crayon-panneau" aria-label="Mes idées pour NutriStrat">' +
    '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/></svg></button>' +
    '<div class="crayon-panneau" id="crayon-panneau" role="dialog" aria-label="Mes idées pour NutriStrat" hidden></div>');
  const bouton = /** @type {HTMLButtonElement} */ (document.getElementById("crayon-bouton"));
  const panneau = /** @type {HTMLElement} */ (document.getElementById("crayon-panneau"));

  let brouillon = "", edition = -1, petit = false, liste = false, confirmerEffacer = false, message = "", erreur = false;

  const dictee = creerDictee({
    texteActuel: () => /** @type {HTMLTextAreaElement | null} */ (document.getElementById("crayon-texte"))?.value ?? brouillon,
    ecrire: (t) => {
      brouillon = t;
      const ta = /** @type {HTMLTextAreaElement | null} */ (document.getElementById("crayon-texte"));
      if (ta && ta.value !== t) { ta.value = t; ta.scrollTop = ta.scrollHeight; }
    },
    dire: (m, err) => dire(m, err),
    fin: () => peindre(false),
    max: MAX,
  });

  /** @param {string} m @param {boolean} [err] */
  function dire(m, err = false) {
    message = m; erreur = err;
    const p = document.getElementById("crayon-message");
    if (!p) return;
    p.textContent = m; p.hidden = !m;
    p.classList.toggle("erreur", err);
    p.classList.toggle("ecoute", dictee.enCours());
  }

  function htmlNotes() {
    if (!etat.notes.length) return '<p class="crayon-vide">Rien de noté pour l\'instant.</p>';
    if (!liste && edition < 0) return '<button type="button" class="crayon-liste-bouton" data-crayon="liste" aria-expanded="false">Mes notes (' + etat.notes.length + ') ▸</button>';
    return '<button type="button" class="crayon-liste-bouton" data-crayon="liste" aria-expanded="true">Mes notes (' + etat.notes.length + ') ▾</button>' +
      '<ol class="crayon-liste">' + etat.notes.map((n, i) => i === edition
        ? '<li class="crayon-edition"><textarea id="crayon-edite" rows="3" maxlength="' + MAX + '" aria-label="Modifier cette note">' + echapper(n.t) + '</textarea>' +
          '<span class="crayon-actions"><button type="button" class="bouton-discret" data-crayon="enregistrer" data-i="' + i + '">Enregistrer</button>' +
          '<button type="button" class="bouton-discret" data-crayon="annuler">Annuler</button></span></li>'
        : '<li><span>' + echapper(n.t) + '<small>' + echapper(quand(n.d)) + ' · ' + etiquette(n) + '</small></span>' +
          '<button type="button" data-crayon="modifier" data-i="' + i + '" aria-label="Modifier cette note">✎</button>' +
          '<button type="button" data-crayon="effacer" data-i="' + i + '" aria-label="Effacer cette note">✕</button></li>').join("") + '</ol>' +
      (etat.notes.some((n) => statutNote(n)) ? '<button type="button" class="crayon-tout-effacer" data-crayon="effacer-traitees">' +
        (confirmerEffacer ? "Vraiment effacer les notes traitées ?" : "Effacer les notes déjà traitées") + '</button>' : "");
  }

  /** @param {Note} n */
  function etiquette(n) {
    const s = statutNote(n);
    if (s) return STATUTS[/** @type {keyof typeof STATUTS} */ (s)];
    return n.envoyee ? "transmise, en attente de la tâche du soir" : "pas encore transmise";
  }

  /** @param {string | false} [focus] identifiant du cadre où mettre le curseur ; false pour ne pas y toucher */
  function peindre(focus = "crayon-texte") {
    const ecoute = dictee.enCours();
    panneau.classList.toggle("petit", petit);
    panneau.innerHTML =
      '<div class="crayon-tete"><b>Mes idées pour NutriStrat</b><span>' +
      '<button type="button" class="crayon-x" data-crayon="petit" aria-label="' + (petit ? "Agrandir" : "Réduire") + '">' + (petit ? "▴" : "▾") + '</button>' +
      '<button type="button" class="crayon-x" data-crayon="fermer" aria-label="Fermer">✕</button></span></div>' +
      '<textarea id="crayon-texte" rows="3" maxlength="' + MAX + '" placeholder="Une idée, un défaut, une envie…" aria-label="Ma note">' + echapper(brouillon) + '</textarea>' +
      '<div class="crayon-actions"><button type="button" class="crayon-noter" data-crayon="noter">Noter</button>' +
      '<button type="button" class="bouton-discret crayon-micro" data-crayon="micro" aria-pressed="' + ecoute + '">' +
      '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4"/></svg>' +
      (ecoute ? "Arrêter la dictée" : "Dicter") + '</button>' +
      (petit ? "" : '<button type="button" class="bouton-discret" data-crayon="copier">Tout copier</button>') + '</div>' +
      '<p class="crayon-message' + (erreur ? " erreur" : "") + (ecoute ? " ecoute" : "") + '" id="crayon-message" role="status" aria-live="polite"' + (message ? "" : " hidden") + '>' + echapper(message) + '</p>' +
      (petit ? "" : htmlNotes());
    if (focus) {
      const ta = /** @type {HTMLTextAreaElement | null} */ (document.getElementById(focus));
      if (ta) { ta.focus({ preventScroll: true }); try { ta.setSelectionRange(ta.value.length, ta.value.length); } catch { /* rien */ } }
    }
  }

  function ouvrir() { confirmerEffacer = false; edition = -1; panneau.hidden = false; bouton.setAttribute("aria-expanded", "true"); peindre(); }
  function fermer() { dictee.arreter(true); message = ""; panneau.hidden = true; bouton.setAttribute("aria-expanded", "false"); bouton.focus(); }

  /** @param {Note} n */
  async function envoyer(n) {
    try { await transmettre(compte, n); n.envoyee = true; garder(); return true; }
    catch { n.envoyee = false; garder(); return false; }
  }

  // Les notes pas encore parties, et les retraits demandés hors connexion, partent dès que possible.
  async function rattraper() {
    for (const n of etat.notes.filter((x) => !x.envoyee)) await envoyer(n);
    for (const id of etat.retraits.slice()) {
      try { await retirerNote(compte, id); etat.retraits = etat.retraits.filter((x) => x !== id); garder(); } catch { /* plus tard */ }
    }
    if (!panneau.hidden && edition < 0) peindre(false);
  }

  bouton.addEventListener("click", () => {
    if (!panneau.hidden) { fermer(); return; }
    ouvrir();
    lireSuivi().then(() => { if (!panneau.hidden && edition < 0) peindre(false); });
  });

  panneau.addEventListener("click", async (ev) => {
    const cible = /** @type {HTMLElement} */ (ev.target).closest("[data-crayon]");
    if (!(cible instanceof HTMLElement)) return;
    const action = cible.dataset.crayon;
    const i = Number(cible.dataset.i);
    if (action === "fermer") { fermer(); return; }
    if (action === "petit") { petit = !petit; peindre(false); return; }
    if (action === "liste") { liste = !liste; peindre(false); return; }
    if (action === "micro") {
      if (dictee.enCours()) dictee.arreter(false); else dictee.demarrer();
      peindre(false);
      return;
    }
    if (action === "noter") {
      dictee.arreter(true);
      const ta = /** @type {HTMLTextAreaElement} */ (document.getElementById("crayon-texte"));
      const t = ta.value.trim().slice(0, MAX);
      if (!t) { ta.focus(); return; }
      const d = new Date().toISOString();
      const n = { id: idNote(d), t, d, maj: d, w: ici(), envoyee: false };
      etat.notes.push(n); garder(); brouillon = ""; message = "";
      peindre();
      const ok = await envoyer(n);
      dire(ok ? "✓ Notée et transmise à Claude, qui s'en occupe à la tâche du soir (" + HEURE_TACHE + ")." : "Notée sur le téléphone. Elle partira dès que la connexion revient.", !ok);
      if (!panneau.hidden && edition < 0) peindre(false);
      return;
    }
    if (action === "modifier") { edition = i; peindre("crayon-edite"); return; }
    if (action === "annuler") { edition = -1; peindre(false); return; }
    if (action === "enregistrer") {
      const v = (/** @type {HTMLTextAreaElement | null} */ (document.getElementById("crayon-edite"))?.value ?? "").trim().slice(0, MAX);
      const n = etat.notes[i];
      edition = -1;
      if (n && v && v !== n.t) {
        n.t = v; n.maj = new Date().toISOString(); n.envoyee = false; garder(); peindre(false);
        const ok = await envoyer(n);
        dire(ok ? "✓ Modification transmise à Claude." : "Modifiée sur le téléphone. Elle partira dès que la connexion revient.", !ok);
      }
      peindre(false);
      return;
    }
    if (action === "effacer") {
      const [n] = etat.notes.splice(i, 1);
      edition = -1;
      if (n && !statutNote(n)) {
        // Une note effacée avant le passage de la tâche ne doit pas être appliquée : on la retire aussi de sa boîte.
        etat.retraits.push(n.id); garder(); peindre(false);
        try { await retirerNote(compte, n.id); etat.retraits = etat.retraits.filter((x) => x !== n.id); garder(); } catch { /* plus tard */ }
      }
      peindre(false);
      return;
    }
    if (action === "effacer-traitees") {
      if (!confirmerEffacer) { confirmerEffacer = true; peindre(false); return; }
      confirmerEffacer = false;
      // Seulement sur le téléphone : la tâche a déjà vu ces notes, et celles qui attendent encore restent.
      etat.notes = etat.notes.filter((n) => !statutNote(n)); garder(); peindre(false);
      return;
    }
    if (action === "copier") {
      const texte = etat.notes.length ? "Mes idées pour NutriStrat (" + etat.notes.length + ")\n" + etat.notes.map((n, k) => (k + 1) + ". " + n.t + " (" + quand(n.d) + " · " + n.w + ")").join("\n") : "";
      if (!texte) { dire("Rien à copier pour l'instant."); return; }
      const ok = (await copierTexte(texte)) === "copie";
      dire(ok ? "✓ Copié." : "La copie a échoué.", !ok);
    }
  });

  panneau.addEventListener("input", (ev) => {
    const ta = /** @type {HTMLElement} */ (ev.target);
    if (ta.id !== "crayon-texte") return;
    brouillon = /** @type {HTMLTextAreaElement} */ (ta).value;
    if (dictee.enCours()) dictee.corriger(brouillon);
  });

  document.addEventListener("keydown", (ev) => {
    if (panneau.hidden) return;
    if (ev.key === "Escape") fermer();
    if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey) && /** @type {HTMLElement} */ (ev.target).id === "crayon-texte") {
      /** @type {HTMLElement | null} */ (panneau.querySelector('[data-crayon="noter"]'))?.click();
    }
  });

  window.addEventListener("online", rattraper);
  rattraper();
  return true;
}
