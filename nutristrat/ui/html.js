// @ts-check
// Petits outils d'affichage partagés par les vues.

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
  const e = [["Nutriments", "#/cuisiner"], ["Mon plat", ""], ["Recette", ""]];
  return `<ol class="etapes" aria-label="Étapes">${e.map(([nom, lien], i) => {
    const n = i + 1;
    const courant = n === actuelle ? ' aria-current="step"' : "";
    const contenu = `<span class="etape-num">${n}</span><span>${nom}</span>${lien ? "" : '<span class="etape-bientot">bientôt</span>'}`;
    return `<li${courant}>${lien && n !== actuelle ? `<a class="etape" href="${lien}">${contenu}</a>` : `<span class="etape">${contenu}</span>`}</li>`;
  }).join("")}</ol>`;
}
