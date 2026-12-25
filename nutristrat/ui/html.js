// @ts-check
// Petits outils d'affichage partagés par les vues.
import { tailleDuPlat } from "../storage/plat.js";

const ENTITES = /** @type {Record<string, string>} */ ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" });

/**
 * Échappe un texte avant de l'insérer dans du HTML (les noms de Ciqual contiennent des guillemets, des « & »…).
 * @param {unknown} s
 * @returns {string}
 */
export function echapper(s) {
  return String(s).replace(/[&<>"']/g, (c) => ENTITES[c]);
}

// Position de défilement de chaque écran, pour retrouver sa place en revenant en arrière.
/** @type {Map<string, number>} */
const positions = new Map();

/** @param {string} ancre @param {number} y */
export function sauverPosition(ancre, y) { positions.set(ancre, y); }

/** Remet l'écran à la position où la personne l'avait laissé, s'il y en a une. */
export function restaurerPosition() {
  const y = positions.get(location.hash);
  if (y) window.scrollTo(0, y);
}

/** Les trois étapes, toujours visibles en haut de l'onglet. @param {1 | 2 | 3} actuelle */
export function etapes(actuelle) {
  const nb = tailleDuPlat();
  const e = [
    { nom: "Nutriments", lien: "#/cuisiner", plus: "" },
    { nom: "Mon plat", lien: "#/cuisiner/plat", plus: nb ? `<span class="etape-compte">${nb} aliment${nb > 1 ? "s" : ""}</span>` : "" },
    { nom: "Recette", lien: "", plus: '<span class="etape-bientot">bientôt</span>' },
  ];
  return `<ol class="etapes" aria-label="Étapes">${e.map((x, i) => {
    const n = i + 1;
    const courant = n === actuelle ? ' aria-current="step"' : "";
    const contenu = `<span class="etape-num">${n}</span><span>${x.nom}</span>${x.plus}`;
    return `<li${courant}>${x.lien && n !== actuelle ? `<a class="etape" href="${x.lien}">${contenu}</a>` : `<span class="etape">${contenu}</span>`}</li>`;
  }).join("")}</ol>`;
}

/** Met à jour le compte d'aliments affiché dans l'étape « Mon plat », sans redessiner l'écran. @param {ParentNode} el */
export function rafraichirEtapes(el) {
  const ol = el.querySelector(".etapes");
  if (!ol) return;
  const actuelle = Number(ol.querySelector('[aria-current="step"] .etape-num')?.textContent ?? 1);
  ol.outerHTML = etapes(/** @type {1 | 2 | 3} */ (actuelle));
}

/** @type {number | undefined} */
let minuterieAnnonce;

/**
 * Petit bandeau en bas de l'écran, lu aussi par les lecteurs d'écran (« Ajouté à mon plat »).
 * @param {string} texte
 * @param {{ lien?: string, libelle?: string }} [action]
 */
export function annoncer(texte, action) {
  let b = document.getElementById("annonce");
  if (!b) {
    b = document.createElement("div");
    b.id = "annonce";
    b.className = "annonce";
    b.setAttribute("role", "status");
    document.body.append(b);
    // En changeant d'écran, le bandeau disparaît : il parlait de l'écran précédent.
    window.addEventListener("hashchange", () => document.getElementById("annonce")?.classList.remove("visible"));
  }
  b.innerHTML = `<span>${echapper(texte)}</span>${action?.lien ? `<a href="${echapper(action.lien)}">${echapper(action.libelle ?? "Voir")}</a>` : ""}`;
  b.classList.add("visible");
  clearTimeout(minuterieAnnonce);
  minuterieAnnonce = window.setTimeout(() => b?.classList.remove("visible"), 4000);
}
