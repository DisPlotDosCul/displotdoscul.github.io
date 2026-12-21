// @ts-check
// Onglet Chercher : recherche, favoris et calendrier de saison (jalon 6).
export const titre = "Chercher";

/** @param {HTMLElement} el */
export function afficher(el) {
  el.innerHTML = `
    <h1 tabindex="-1">Chercher</h1>
    <p class="chapeau">Un aliment, un nutriment, un objectif, une fiche ou une recette : tout au même endroit.</p>
    <section class="carte" aria-labelledby="chercher-bientot">
      <h2 id="chercher-bientot">Bientôt ici</h2>
      <ul class="a-venir">
        <li>La recherche instantanée, avec ou sans accents.</li>
        <li>Vos favoris, gardés sur ce téléphone.</li>
        <li>Les fruits et légumes de saison ce mois-ci, en premier ceux qui finissent bientôt.</li>
        <li>Une sauvegarde dans un fichier, pour tout retrouver sur un autre téléphone.</li>
      </ul>
    </section>`;
}
