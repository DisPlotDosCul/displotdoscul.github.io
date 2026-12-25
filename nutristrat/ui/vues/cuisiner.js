// @ts-check
// Onglet Cuisiner : le générateur de recettes (jalons 4 et 5). Pour l'instant, ce qui arrive.
export const titre = "Cuisiner";

/** @param {HTMLElement} el */
export function afficher(el) {
  el.innerHTML = `
    <h1 tabindex="-1">Cuisiner</h1>
    <p class="chapeau">Des recettes faites pour vous, à partir de ce que vous avez, de votre moment de la journée et de votre budget.</p>
    <section class="carte" aria-labelledby="cuisiner-bientot">
      <h2 id="cuisiner-bientot">Bientôt ici</h2>
      <ul class="a-venir">
        <li>Ce qu'il y a dans le placard ou le frigo, pour ne rien jeter.</li>
        <li>Le moment : matin, midi ou soir.</li>
        <li>Le temps, le budget et les aliments à éviter (végétarien, végan, allergies).</li>
        <li>Une fiche recette avec sa charge glycémique calculée, le « pourquoi ça marche » et des étapes à cocher.</li>
        <li>Des smoothies de saison pour le matin.</li>
      </ul>
    </section>
    <p class="note">Tout fonctionne sur votre téléphone, même sans réseau. Aucun compte, aucune publicité.</p>`;
}
