// @ts-check
// Onglet Outils. Premier outil : la charge glycémique d'une portion, à partir de valeurs que la personne saisit.
// Au jalon 2, on choisira l'aliment dans la liste et l'IG et les glucides viendront des tables sourcées.
import { cg, badge } from "../../engine/cg.js";

export const titre = "Outils";

/** @param {string} texte */
function nombre(texte) {
  const t = texte.trim().replace(",", ".");
  if (t === "" || !/^\d+(\.\d+)?$/.test(t)) return NaN;
  return Number(t);
}

/** @param {HTMLElement} el */
export function afficher(el) {
  el.innerHTML = `
    <h1 tabindex="-1">Outils</h1>
    <section class="carte" aria-labelledby="outil-cg">
      <h2 id="outil-cg">Charge glycémique d'une portion</h2>
      <p class="note">Charge glycémique (CG) = indice glycémique (IG) × glucides disponibles de la portion ÷ 100. Bientôt, il suffira de choisir l'aliment et son poids.</p>
      <form id="form-cg" novalidate>
        <div class="champ">
          <label for="cg-ig">Indice glycémique (IG)</label>
          <span class="aide" id="cg-ig-aide">Valeur mesurée, de 0 à 110 (le glucose vaut 100).</span>
          <input id="cg-ig" inputmode="decimal" autocomplete="off" aria-describedby="cg-ig-aide">
        </div>
        <div class="champ">
          <label for="cg-g">Glucides disponibles dans la portion (g)</label>
          <span class="aide" id="cg-g-aide">Les glucides hors fibres, en grammes.</span>
          <input id="cg-g" inputmode="decimal" autocomplete="off" aria-describedby="cg-g-aide">
        </div>
      </form>
      <div class="resultat" id="cg-resultat" aria-live="polite"></div>
      <p class="note">Repères par portion : 10 ou moins = basse ; 10,1 à 19,9 = modérée ; 20 ou plus = élevée.</p>
    </section>
    <section class="carte">
      <h2>Bientôt</h2>
      <ul class="a-venir">
        <li>Remplacer un ingrédient sans casser l'équilibre du plat.</li>
        <li>Le coût par portion, avec la date des prix.</li>
        <li>Garder l'écran allumé pendant la cuisson.</li>
      </ul>
    </section>`;

  const ig = /** @type {HTMLInputElement} */ (el.querySelector("#cg-ig"));
  const g = /** @type {HTMLInputElement} */ (el.querySelector("#cg-g"));
  const sortie = /** @type {HTMLElement} */ (el.querySelector("#cg-resultat"));
  el.querySelector("#form-cg")?.addEventListener("submit", (e) => e.preventDefault());

  function calculer() {
    const vIg = nombre(ig.value), vG = nombre(g.value);
    if (ig.value.trim() === "" || g.value.trim() === "") { sortie.textContent = ""; return; }
    if (!(vIg >= 0 && vIg <= 110)) { sortie.innerHTML = `<p class="note">L'IG doit être un nombre entre 0 et 110.</p>`; return; }
    if (!(vG >= 0 && vG <= 1000)) { sortie.innerHTML = `<p class="note">Les glucides doivent être un nombre de grammes positif.</p>`; return; }
    const b = badge(cg(vIg, vG));
    sortie.innerHTML = `<span class="badge-cg ${b.categorie}"><span class="valeur">CG ${b.texte}</span><span class="libelle">${b.libelle}</span></span>`;
  }
  ig.addEventListener("input", calculer);
  g.addEventListener("input", calculer);
}
