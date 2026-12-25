// @ts-check
// Onglet Comprendre : les fiches Stratégies & Mécanismes (jalon 3).
export const titre = "Comprendre";

const THEMES = [
  ["Charge glycémique", "Pourquoi la quantité compte autant que l'aliment."],
  ["Biodisponibilité", "Trempage, germination : ce qui aide le corps à profiter des minéraux."],
  ["Cuissons douces", "Feu coupé, couvercle fermé : garder les vitamines et économiser l'énergie."],
  ["Chrononutrition", "Des repères selon le moment de la journée, sans horaires imposés."],
  ["Synergies", "Les associations qui aident à assimiler (gras et carotènes, vitamine C et fer)."],
  ["Anti-gaspi et budget", "Bien manger avec ce qu'on a, sans dépenser plus."],
];

/** @param {HTMLElement} el */
export function afficher(el) {
  el.innerHTML = `
    <h1 tabindex="-1">Comprendre</h1>
    <p class="chapeau">Chaque fiche donne d'abord la règle simple à appliquer en cuisine, puis, si vous voulez, le mécanisme expliqué avec ses sources et son niveau de preuve.</p>
    ${THEMES.map(([t, d]) => `<section class="carte"><h2>${t}</h2><p>${d}</p><span class="etiquette">Fiches à venir</span></section>`).join("")}`;
}
