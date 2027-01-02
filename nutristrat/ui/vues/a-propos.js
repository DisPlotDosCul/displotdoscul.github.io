// @ts-check
// À propos, sources et cagnotte.
import { montrerInstallation } from "../installer.js";

export const titre = "À propos";

/** @param {HTMLElement} el */
export function afficher(el) {
  el.innerHTML = `
    <h1 tabindex="-1">À propos</h1>
    <p class="chapeau">NutriStrat (nom provisoire) aide à manger mieux, plus simplement et sans se ruiner, en s'appuyant sur le fonctionnement réel du corps, pas sur les modes.</p>
    <section class="carte">
      <h2>Notre méthode</h2>
      <ul class="a-venir">
        <li>Les chiffres viennent de tables publiques et citées, jamais inventés.</li>
        <li>Quand une mesure manque, l'appli le dit au lieu de deviner.</li>
        <li>L'effet d'un geste (vinaigre, refroidissement…) est donné en fourchette, avec l'étude et son niveau de confiance.</li>
        <li>Aucun aliment n'est classé « bon » ou « mauvais ».</li>
      </ul>
    </section>
    <section class="carte">
      <h2>Sources</h2>
      <ul class="a-venir">
        <li>Composition des aliments : <a href="https://ciqual.anses.fr/" rel="noopener">table Ciqual</a> de l'ANSES (Agence nationale de sécurité sanitaire de l'alimentation, de l'environnement et du travail).</li>
        <li>Index glycémiques : tables internationales de l'indice glycémique (IG) et de la charge glycémique (CG), Atkinson et coll., <i>American Journal of Clinical Nutrition</i>, 2021.</li>
      </ul>
    </section>
    <section class="carte" data-installation hidden>
      <h2>Sur le téléphone</h2>
      <p>NutriStrat s'installe comme une vraie appli, avec son icône, et marche sans réseau.</p>
      <button class="installer-oui" type="button" data-installer>Installer l'appli</button>
    </section>
    <section class="carte">
      <h2>Vie privée</h2>
      <p>Gratuit, sans compte, sans publicité, sans traceur. Votre profil, vos favoris et vos réglages restent sur votre téléphone : rien n'est envoyé.</p>
    </section>
    <section class="carte">
      <h2>Cagnotte solidaire</h2>
      <p>Une cagnotte facultative aidera à payer les frais éventuels et, plus tard, une version en application. Le lien arrivera ici.</p>
    </section>`;
  montrerInstallation();
}
