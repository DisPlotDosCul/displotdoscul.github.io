// @ts-check
// Onglet Cuisiner. Étape 1 : l'explorateur de nutriments (catégories → nutriment → aliments classés → fiche).
// Étape 2 : mon plat et la liste de courses. Étape 3 : les recettes proposées, puis la recette choisie.
//   #/cuisiner                 catégories et nutriments
//   #/cuisiner/n/<nutriment>   aliments classés pour ce nutriment
//   #/cuisiner/a/<code>/<nut>  fiche d'un aliment (le nutriment est facultatif)
//   #/cuisiner/plat            étape 2 : mon plat
//   #/cuisiner/courses         la liste de courses du plat
//   #/cuisiner/recette         étape 3 : temps, placard et recettes proposées
//   #/cuisiner/recette/<id>    une recette
import { chargerDonnees } from "../donnees.js";
import { couverture } from "../../engine/classement.js";
import { echapper, etapes, restaurerPosition } from "../html.js";
import { chargerProfil } from "../../storage/profil.js";
import { avertissements, profilRempli } from "../../engine/profil.js";
import * as nutriment from "./nutriment.js";
import * as aliment from "./aliment.js";
import * as plat from "./plat.js";
import * as courses from "./courses.js";
import * as recette from "./recette.js";

export const titre = "Cuisiner";

/** Numéro de l'affichage en cours : un chargement qui finit après un changement d'écran ne l'écrase pas. */
let jeton = 0;

/** @param {HTMLElement} el */
export function afficher(el) {
  const parties = location.hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent);
  const monJeton = ++jeton;
  const encore = () => monJeton === jeton;
  el.innerHTML = `<h1 tabindex="-1">Cuisiner</h1><p class="note" role="status">Chargement des aliments…</p>`;
  chargerDonnees()
    .then((d) => {
      if (!encore()) return;
      if (parties[1] === "n" && parties[2] && parties[2] in d.nutriments.nutriments) nutriment.afficher(el, d, parties[2]);
      else if (parties[1] === "a" && parties[2]) aliment.afficher(el, d, Number(parties[2]), parties[3]);
      else if (parties[1] === "plat") plat.afficher(el, d);
      else if (parties[1] === "courses") courses.afficher(el, d);
      else if (parties[1] === "recette") recette.afficher(el, d, parties[2]);
      else afficherAccueil(el, d);
      remettreFocus(el);
      restaurerPosition();
    })
    .catch((e) => {
      if (!encore()) return;
      el.innerHTML = `<h1 tabindex="-1">Cuisiner</h1>
        <p>Les données des aliments n'ont pas pu être chargées. Vérifiez la connexion, puis rouvrez l'appli : ensuite, elles resteront sur le téléphone.</p>
        <p class="note">${echapper(e.message)}</p>`;
    });
}

/** Le titre de chargement avait le focus et vient d'être remplacé : le lecteur d'écran repart du nouveau titre. @param {HTMLElement} el */
function remettreFocus(el) {
  if (document.activeElement === document.body || document.activeElement === null)
    /** @type {HTMLElement | null} */ (el.querySelector("h1"))?.focus({ preventScroll: true });
}

/** Catégories ouvertes, le temps de la visite. @type {Set<string>} */
const ouvertes = new Set();

/** Part des aliments dont Ciqual connaît la teneur, calculée une fois. @type {Map<string, number>} */
const parts = new Map();

/**
 * @param {HTMLElement} el
 * @param {import("../donnees.js").Donnees} d
 */
function afficherAccueil(el, d) {
  const defs = d.nutriments.nutriments;
  const part = (/** @type {string} */ id) => {
    if (!parts.has(id)) { const c = couverture(d.cat, id); parts.set(id, c.connus / c.total); }
    return /** @type {number} */ (parts.get(id));
  };
  const categories = d.nutriments.categories.map((/** @type {any} */ c) => `
    <details class="carte categorie"${ouvertes.has(c.id) ? " open" : ""} data-categorie="${echapper(c.id)}">
      <summary><span class="categorie-nom">${echapper(c.nom)}</span><span class="categorie-resume">${echapper(c.resume ?? "")}</span></summary>
      ${c.groupes.map((/** @type {any} */ g) => `
        <h3>${echapper(g.nom)}</h3>
        <ul class="puces">${g.nutriments.map((/** @type {string} */ id) => `
          <li><a class="puce" href="#/cuisiner/n/${encodeURIComponent(id)}">${echapper(defs[id].nom)}${part(id) < 0.3 ? '<span class="puce-note">peu de données</span>' : ""}</a></li>`).join("")}
        </ul>`).join("")}
    </details>`).join("");
  const profil = chargerProfil();
  const reperes = profilRempli(profil)
    ? `Repères : ANSES, adaptés à <a href="#/profil">votre profil</a>.`
    : `Repères : ANSES, pour un adulte. <a href="#/profil">Les adapter à vous</a>.`;
  el.innerHTML = `
    <h1 tabindex="-1">Cuisiner</h1>
    ${etapes(1)}
    <p class="chapeau">Choisissez ce que vous voulez apporter à votre corps : l'appli montre les aliments qui en donnent le plus, pour une portion qu'on mange vraiment.</p>
    ${avertissements(profil).map((a) => `<p class="avertissement">${echapper(a.texte)} <a href="#/profil">Mon profil</a></p>`).join("")}
    ${categories}
    <p class="note">Teneurs : table Ciqual 2025 de l'ANSES (Agence nationale de sécurité sanitaire de l'alimentation, de l'environnement et du travail), ${d.cat.aliments.length.toLocaleString("fr-FR")} aliments de base (plats tout prêts, biscuits et boissons sucrées non compris). ${reperes}</p>`;
  document.title = "Cuisiner · NutriStrat";
  el.querySelectorAll("details[data-categorie]").forEach((x) => x.addEventListener("toggle", () => {
    const det = /** @type {HTMLDetailsElement} */ (x);
    const id = /** @type {string} */ (det.dataset.categorie);
    if (det.open) ouvertes.add(id); else ouvertes.delete(id);
  }));
}
