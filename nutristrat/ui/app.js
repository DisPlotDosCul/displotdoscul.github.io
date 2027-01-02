// @ts-check
// Démarrage de l'appli : thème, routeur par ancre (#/cuisiner…), barre d'onglets.
// Aucune logique nutritionnelle ici : elle vit dans engine/.
import * as cuisiner from "./vues/cuisiner.js";
import * as comprendre from "./vues/comprendre.js";
import * as chercher from "./vues/chercher.js";
import * as outils from "./vues/outils.js";
import * as aPropos from "./vues/a-propos.js";
import * as profil from "./vues/profil.js";
import * as exclusions from "./vues/exclusions.js";
import { choixTheme, enregistrerTheme, CHOIX_THEME } from "../storage/preferences.js";
import { activerHorsLigne } from "../platform/web.js";
import { brancherInstallation } from "./installer.js";
import { brancherCrayon } from "./crayon.js";
import { sauverPosition } from "./html.js";

/** @type {Record<string, { titre: string, afficher: (el: HTMLElement) => void }>} */
const VUES = { cuisiner, comprendre, chercher, outils, "a-propos": aPropos, profil, exclusions };
const PAR_DEFAUT = "cuisiner";

const racine = /** @type {HTMLElement} */ (document.getElementById("vue"));
let premiere = true;

function route() {
  const nom = location.hash.replace(/^#\/?/, "").split("/")[0];
  return nom in VUES ? nom : PAR_DEFAUT;
}

function afficherRoute() {
  const nom = route();
  const vue = VUES[nom];
  vue.afficher(racine);
  document.title = vue.titre + " · NutriStrat";
  document.querySelectorAll(".onglets a").forEach((a) => {
    if (a.getAttribute("href") === "#/" + nom) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  const boutonProfil = document.getElementById("bouton-profil");
  if (nom === "profil" || nom === "exclusions") boutonProfil?.setAttribute("aria-current", "page");
  else boutonProfil?.removeAttribute("aria-current");
  // Au changement d'onglet, le lecteur d'écran repart du titre de la page.
  if (!premiere) /** @type {HTMLElement | null} */ (racine.querySelector("h1"))?.focus();
  premiere = false;
  window.scrollTo(0, 0);
}

// ---------- Thème : Auto (Crépuscule de 19 h à 7 h), Jour ou Crépuscule ----------
const LIBELLE_THEME = { auto: "Auto", jour: "Jour", crepuscule: "Crépuscule" };

/** @param {Date} d */
function crepusculeA(d) {
  const h = d.getHours();
  return h >= 19 || h < 7;
}

function appliquerTheme() {
  const choix = choixTheme();
  const sombre = choix === "crepuscule" || (choix === "auto" && crepusculeA(new Date()));
  document.documentElement.classList.toggle("theme-crepuscule", sombre);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", sombre ? "#1E1915" : "#F6F0E5");
  const bouton = document.getElementById("bouton-theme");
  const texte = document.getElementById("texte-theme");
  if (bouton && texte) {
    texte.textContent = LIBELLE_THEME[choix];
    bouton.setAttribute("aria-label", "Thème : " + LIBELLE_THEME[choix] + ". Changer de thème");
  }
}

document.getElementById("bouton-theme")?.addEventListener("click", () => {
  const i = CHOIX_THEME.indexOf(choixTheme());
  enregistrerTheme(CHOIX_THEME[(i + 1) % CHOIX_THEME.length]);
  appliquerTheme();
});

appliquerTheme();
setInterval(appliquerTheme, 5 * 60 * 1000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) appliquerTheme(); });
// En quittant un écran, on note où on en était, pour y revenir au même endroit avec « Retour ».
let ancre = location.hash;
window.addEventListener("hashchange", () => {
  sauverPosition(ancre, window.scrollY);
  ancre = location.hash;
  afficherRoute();
});
afficherRoute();
activerHorsLigne();
brancherInstallation();
// Crayon à idées : seulement pour l'administratrice, connectée au Ciné-club dans ce navigateur.
brancherCrayon().catch(() => {});
