// @ts-check
// Les aliments classés pour un nutriment : par portion réaliste par défaut, pour 100 g ou 100 kcal en bascule.
import { filtreExclusions } from "../../engine/exclusions.js";
import { chargerExclusions } from "../../storage/exclusions.js";
import { classer, couverture, NIVEAUX, KCAL_MIN_POUR_100 } from "../../engine/classement.js";
import { nombre, pourcent, masse, valeurCiqual } from "../../engine/affichage.js";
import { echapper, etapes, annoncer, rafraichirEtapes } from "../html.js";
import { platActuel, mettreDansLePlat, retirerDuPlat } from "../plat-etat.js";
import { reglagesExplorateur, enregistrerReglagesExplorateur } from "../../storage/preferences.js";
import { chargerProfil } from "../../storage/profil.js";
import { effectif } from "../../engine/profil.js";

/** @typedef {import("../donnees.js").Donnees} Donnees */
/** @typedef {import("../../engine/classement.js").Ligne} Ligne */

const PAS = 30;

export const LIBELLE_BASE = Object.freeze({ portion: "Par portion", "100g": "Pour 100 g", "100kcal": "Pour 100 kcal" });

const AIDE_BASE = Object.freeze({
  portion: "La quantité qu'on mange vraiment en une fois. Vous pouvez la changer dans la fiche de chaque aliment.",
  "100g": "Pour comparer à poids égal. Attention : les épices, les herbes et les aliments secs passent devant, alors qu'on en mange très peu.",
  "100kcal": "Pour comparer à calories égales. Attention : pour certains aliments il faudrait en manger beaucoup ; la quantité est indiquée.",
});

export const TYPE_REPERE = Object.freeze({
  RNP: "couvre les besoins de presque tous les adultes",
  AS: "apport jugé suffisant ; les études ne permettent pas de faire plus précis",
  objectif: "objectif conseillé",
  "borne basse": "bas de la fourchette conseillée",
  "par kilo": "repère exprimé par kilo de poids",
});

export const STATUT_PORTION = Object.freeze({ officiel: "officielle", "estimé": "estimée", provisoire: "provisoire" });

/** Nombre de lignes montrées, par nutriment, le temps de la visite. @type {Map<string, number>} */
const montrees = new Map();
/** Texte cherché, le temps de la visite. */
let recherche = "";

/**
 * Lien vers une source de data/sources.json.
 * @param {Donnees} d
 * @param {string | undefined} id
 * @param {string} [texte]
 */
export function lienSource(d, id, texte) {
  const s = id ? d.sources[id] : undefined;
  if (!s) return "";
  return `<a href="${echapper(s.url)}" rel="noopener" target="_blank">${echapper(texte ?? s.titre)}</a>`;
}

/**
 * La phrase qui dit à quoi le pourcentage est comparé.
 * @param {Donnees} d
 * @param {any} def
 * @returns {string} HTML
 */
export function phraseReference(d, def) {
  const u = echapper(def.unite);
  if (def.limiter) {
    if (!def.limite) return `<p class="reference">À limiter. Pas de limite officielle par jour qui se prête à un pourcentage : quantités seules.</p>`;
    return `<p class="reference">À limiter : <strong>pas plus de ${valeurCiqual(def.limite.valeur)} ${u} par jour</strong>${def.limite.detail ? " (" + echapper(def.limite.detail) + ")" : ""}. Le pourcentage compare à cette limite. <span class="note">Source : ${lienSource(d, def.limite.source)}</span></p>`;
  }
  if (!def.repere) return `<p class="reference">Pas de repère officiel chiffré : quantités seules, sans pourcentage.</p>`;
  const r = def.repere;
  const pour = r.profil ? `pour vous <span class="note">(${echapper(r.profil)}, <a href="#/profil">mon profil</a>)</span>` : "pour un adulte";
  const note = r.note ? ` <span class="note">${echapper(r.note)} Source : ${lienSource(d, r.noteSource)}</span>` : "";
  return `<p class="reference">Repère par jour ${pour} : <strong>${valeurCiqual(r.valeur)} ${u}</strong>, ${echapper(TYPE_REPERE[/** @type {keyof typeof TYPE_REPERE} */ (r.type)] ?? r.type)}.${r.detail ? ` <span class="note">${echapper(r.detail)}.</span>` : ""} <span class="note">Source : ${lienSource(d, r.source)}</span>${note}</p>`;
}

/**
 * Badges d'une ligne (niveau d'apport, petite quantité, limite dépassée).
 * @param {Ligne} l
 * @returns {string}
 */
export function badges(l) {
  const b = [];
  if (l.depasseLimite) b.push(`<span class="badge alerte">Une portion dépasse la limite de sécurité par jour</span>`);
  // Au-delà de la limite de sécurité, pas de badge flatteur : seul l'avertissement compte.
  else if (l.niveau === "eleve") b.push(`<span class="badge plein">Apport élevé</span>`);
  else if (l.niveau === "bon") b.push(`<span class="badge">Bon apport</span>`);
  if (l.aliment.petiteQuantite) b.push(`<span class="badge discret">Mangé en petite quantité</span>`);
  return b.length ? `<span class="badges">${b.join("")}</span>` : "";
}

/**
 * Bouton « + » à côté d'un aliment : ajoute sa portion à « Mon plat », ou l'en retire.
 * @param {string} nom @param {number} code @param {boolean} dedans
 */
export function boutonAjouter(nom, code, dedans) {
  const libelle = dedans ? `Retirer ${nom} de mon plat` : `Ajouter ${nom} à mon plat`;
  return `<button type="button" class="ajouter${dedans ? " dedans" : ""}" data-code="${code}" aria-pressed="${dedans}" aria-label="${echapper(libelle)}">${dedans ? "✓" : "+"}</button>`;
}

/**
 * @param {HTMLElement} el
 * @param {Donnees} d
 * @param {string} id
 */
export function afficher(el, d, id) {
  const def = d.nutriments.nutriments[id];
  const reglages = reglagesExplorateur();
  if (reglages.groupe && !(reglages.groupe in d.familles.groupes)) reglages.groupe = "";
  // Calories masquées par défaut : le classement « pour 100 kcal » n'apparaît que si la personne l'a demandé dans son profil.
  const calories = effectif(chargerProfil()).calories;
  if (!calories && reglages.base === "100kcal") reglages.base = "portion";
  const cov = couverture(d.cat, id);
  const peuConnu = cov.connus / cov.total < 0.5;
  const groupes = Object.entries(d.familles.groupes);
  const radio = (/** @type {string} */ nom, /** @type {string} */ valeur, /** @type {string} */ texte, /** @type {boolean} */ coche) =>
    `<label><input type="radio" name="${nom}" value="${valeur}"${coche ? " checked" : ""}><span>${texte}</span></label>`;

  el.innerHTML = `
    <p class="retour"><a href="#/cuisiner">← Tous les nutriments</a></p>
    <h1 tabindex="-1">${echapper(def.nom)}</h1>
    ${etapes(1)}
    ${phraseReference(d, def)}
    ${def.note ? `<p class="note">${echapper(def.note)}</p>` : ""}
    ${peuConnu ? `<p class="avertissement">Ciqual ne connaît la teneur que pour ${cov.connus.toLocaleString("fr-FR")} aliments sur ${cov.total.toLocaleString("fr-FR")}. Des aliments riches peuvent manquer à la liste.</p>` : ""}
    <fieldset class="segmente" aria-describedby="aide-base">
      <legend>Classer</legend>
      ${radio("base", "portion", "Par portion", reglages.base === "portion")}
      ${radio("base", "100g", "Pour 100 g", reglages.base === "100g")}
      ${calories ? radio("base", "100kcal", "Pour 100 kcal", reglages.base === "100kcal") : ""}
    </fieldset>
    <p class="note" id="aide-base"></p>
    <details class="filtres"${reglages.groupe || reglages.origine !== "toutes" || reglages.inclureACuire || recherche ? " open" : ""}>
      <summary>Filtrer</summary>
      <div class="champ">
        <label for="f-texte">Chercher un aliment</label>
        <input id="f-texte" type="search" autocomplete="off" enterkeyhint="search" value="${echapper(recherche)}">
      </div>
      <div class="champ">
        <label for="f-groupe">Type d'aliment</label>
        <select id="f-groupe">
          <option value="">Tous</option>
          ${groupes.map(([cle, nom]) => `<option value="${cle}"${cle === reglages.groupe ? " selected" : ""}>${echapper(nom)}</option>`).join("")}
        </select>
      </div>
      <fieldset class="segmente">
        <legend>Origine</legend>
        ${radio("origine", "toutes", "Toutes", reglages.origine === "toutes")}
        ${radio("origine", "vegetale", "Végétale", reglages.origine === "vegetale")}
        ${radio("origine", "animale", "Animale", reglages.origine === "animale")}
      </fieldset>
      <label class="case"><input type="checkbox" id="f-cuire"${reglages.inclureACuire ? " checked" : ""}> Montrer aussi les formes crues, sèches ou en poudre, avant préparation</label>
    </details>
    <p class="resume" id="resume" role="status"></p>
    <ol class="classement" id="liste"></ol>
    <button class="bouton-large" type="button" id="plus" hidden></button>
    <details class="approchees" id="approchees" hidden>
      <summary id="approchees-titre"></summary>
      <p class="note">Ciqual indique seulement « traces » ou « moins de… » : ces aliments ne sont pas classés, car ce ne sont pas des mesures.</p>
      <ul id="approchees-liste"></ul>
    </details>
    <p class="note" id="inconnus"></p>
    <details class="carte comment-lire">
      <summary>Comment lire ce classement</summary>
      <ul class="a-venir">
        <li>Le pourcentage compare la quantité au repère par jour de l'ANSES (Agence nationale de sécurité sanitaire de l'alimentation, de l'environnement et du travail), adapté à <a href="#/profil">votre profil</a> si vous l'avez rempli. Sans réponse, quand le repère n'est pas le même pour les hommes et les femmes, l'appli prend le plus haut. Il est arrondi à 5 % près, et plafonné à « 100 % et plus ».</li>
        <li>« Bon apport » : au moins ${NIVEAUX.bon} % du repère en une portion. « Apport élevé » : au moins ${NIVEAUX.eleve} %. Ce ne sont pas les mentions légales « source de » ou « riche en ».</li>
        <li>Portion « officielle » : repère chiffré de Santé publique France. « Estimée » : tirée d'enquêtes sur ce que les gens mangent. « Provisoire » : choix de l'appli, sans source pour l'instant.</li>
        <li>La fiabilité vient de Ciqual : A (très fiable) à D (peu fiable, donnée ancienne ou estimée).</li>
        <li>Une teneur inconnue n'est jamais comptée comme zéro : l'aliment est simplement retiré de la liste.</li>
        ${calories ? `<li>Pour 100 kcal, les aliments de moins de ${KCAL_MIN_POUR_100} kcal pour 100 g (eaux, thé, café…) sont retirés : il faudrait en boire plus d'un litre.</li>` : ""}
        <li>Les teneurs varient d'un produit à l'autre, selon la variété, la saison ou la cuisson : les chiffres sont des ordres de grandeur, arrondis à 2 chiffres.</li>
      </ul>
    </details>`;
  document.title = def.nom + " · NutriStrat";

  const liste = /** @type {HTMLOListElement} */ (el.querySelector("#liste"));
  const resume = /** @type {HTMLElement} */ (el.querySelector("#resume"));
  const plus = /** @type {HTMLButtonElement} */ (el.querySelector("#plus"));
  const aideBase = /** @type {HTMLElement} */ (el.querySelector("#aide-base"));
  const approchees = /** @type {HTMLDetailsElement} */ (el.querySelector("#approchees"));
  const inconnus = /** @type {HTMLElement} */ (el.querySelector("#inconnus"));
  const texte = /** @type {HTMLInputElement} */ (el.querySelector("#f-texte"));
  const groupe = /** @type {HTMLSelectElement} */ (el.querySelector("#f-groupe"));
  const cuire = /** @type {HTMLInputElement} */ (el.querySelector("#f-cuire"));

  function lireReglages() {
    reglages.base = /** @type {any} */ (/** @type {HTMLInputElement} */ (el.querySelector('input[name="base"]:checked')).value);
    reglages.origine = /** @type {any} */ (/** @type {HTMLInputElement} */ (el.querySelector('input[name="origine"]:checked')).value);
    reglages.groupe = groupe.value;
    reglages.inclureACuire = cuire.checked;
    recherche = texte.value;
    enregistrerReglagesExplorateur(reglages);
  }

  /** @param {boolean} depuisLeDebut */
  function dessiner(depuisLeDebut) {
    if (depuisLeDebut) montrees.set(id, PAS);
    const n = montrees.get(id) ?? PAS;
    const c = classer(d.cat, id, {
      base: reglages.base,
      groupes: reglages.groupe ? [reglages.groupe] : [],
      origine: reglages.origine,
      inclureACuire: reglages.inclureACuire,
      texte: recherche,
      garder: filtreExclusions(chargerExclusions()),
    });
    aideBase.textContent = AIDE_BASE[reglages.base];
    const unite = echapper(def.unite);
    const suffixe = c.reference ? (c.reference.sorte === "limite" ? " de la limite" : " du repère") : "";
    const dansLePlat = new Set(platActuel(d).map((e) => e.code));
    liste.innerHTML = c.mesures.slice(0, n).map((l) => {
      const al = l.aliment;
      const largeur = l.pourcent === null ? 0 : Math.min(100, l.pourcent);
      let quoi;
      if (reglages.base === "portion") quoi = `Portion ${masse(/** @type {number} */ (l.masse))}${al.portion.mesure ? " (" + echapper(al.portion.mesure) + ")" : ""}, ${STATUT_PORTION[al.portion.statut]}`;
      else if (reglages.base === "100g") quoi = "Pour 100 g";
      else quoi = `${masse(/** @type {number} */ (l.masse))} pour 100 kcal`;
      const fiab = l.teneur.type === "mesure" && l.teneur.confiance ? ` · fiabilité ${l.teneur.confiance}` : "";
      return `<li class="ligne-li"><a class="ligne" href="#/cuisiner/a/${al.code}/${encodeURIComponent(id)}">
        <span class="ligne-haut"><span class="ligne-nom">${echapper(al.nom)}</span>
          <span class="ligne-qte"><strong>${nombre(/** @type {number} */ (l.quantite))} ${unite}</strong>${l.pourcent !== null ? `<span class="ligne-pc">${pourcent(l.pourcent)}${suffixe}</span>` : ""}</span></span>
        ${l.pourcent !== null ? `<span class="barre${c.reference?.sorte === "limite" ? " barre-limite" : ""}" aria-hidden="true"><span style="width:${largeur.toFixed(1)}%"></span></span>` : ""}
        <span class="ligne-meta">${quoi}${fiab}</span>
        ${badges(l)}
      </a>${boutonAjouter(al.nom, al.code, dansLePlat.has(al.code))}</li>`;
    }).join("");
    const nb = c.mesures.length;
    resume.textContent = nb === 0
      ? "Aucun aliment chiffré avec ces filtres."
      : `${nb.toLocaleString("fr-FR")} aliment${nb > 1 ? "s" : ""} classé${nb > 1 ? "s" : ""}, du plus riche au moins riche.`;
    const reste = nb - n;
    plus.hidden = reste <= 0;
    plus.textContent = `Voir ${Math.min(PAS, reste)} de plus`;
    approchees.hidden = c.approchees.length === 0;
    /** @type {HTMLElement} */ (el.querySelector("#approchees-titre")).textContent =
      `Traces ou très peu : ${c.approchees.length.toLocaleString("fr-FR")} aliment${c.approchees.length > 1 ? "s" : ""}, non classés`;
    /** @type {HTMLElement} */ (el.querySelector("#approchees-liste")).innerHTML = c.approchees.map((l) => {
      const t = l.teneur.type === "traces" ? "traces" : `moins de ${nombre(/** @type {number} */ (l.quantite))} ${unite}`;
      return `<li><a href="#/cuisiner/a/${l.aliment.code}/${encodeURIComponent(id)}">${echapper(l.aliment.nom)}</a> : ${t}</li>`;
    }).join("");
    const morceaux = [];
    if (c.exclus) morceaux.push(`${c.exclus.toLocaleString("fr-FR")} aliment${c.exclus > 1 ? "s" : ""} retiré${c.exclus > 1 ? "s" : ""} par <a href="#/exclusions">ce que je ne mange pas</a>.`);
    if (c.inconnus) morceaux.push(`Teneur inconnue dans Ciqual pour ${c.inconnus.toLocaleString("fr-FR")} aliment${c.inconnus > 1 ? "s" : ""} : ils ne sont pas affichés.`);
    if (c.sansEnergie) morceaux.push(`${c.sansEnergie.toLocaleString("fr-FR")} aliment${c.sansEnergie > 1 ? "s" : ""} presque sans calories retiré${c.sansEnergie > 1 ? "s" : ""} de la vue pour 100 kcal.`);
    inconnus.innerHTML = morceaux.join(" ");
  }

  el.querySelectorAll('input[type="radio"], #f-groupe, #f-cuire').forEach((x) => x.addEventListener("change", () => { lireReglages(); dessiner(true); }));
  /** @type {number | undefined} */
  let minuterie;
  texte.addEventListener("input", () => { clearTimeout(minuterie); minuterie = window.setTimeout(() => { lireReglages(); dessiner(true); }, 200); });
  liste.addEventListener("click", (ev) => {
    const b = /** @type {HTMLElement} */ (ev.target).closest("button.ajouter");
    if (!b) return;
    const code = Number(/** @type {HTMLElement} */ (b).dataset.code);
    const al = d.parCode.get(code);
    if (!al) return;
    const dedans = b.getAttribute("aria-pressed") === "true";
    if (dedans) {
      retirerDuPlat(d, code);
      annoncer(`${al.nom} : retiré de mon plat.`);
    } else {
      mettreDansLePlat(d, code, al.portion.g, id);
      annoncer(`${al.nom} : ${masse(al.portion.g)} ajoutés à mon plat.`, { lien: "#/cuisiner/plat", libelle: "Voir mon plat" });
    }
    b.outerHTML = boutonAjouter(al.nom, code, !dedans);
    /** @type {HTMLElement | null} */ (liste.querySelector(`button.ajouter[data-code="${code}"]`))?.focus();
    rafraichirEtapes(el);
  });
  plus.addEventListener("click", () => {
    const avant = montrees.get(id) ?? PAS;
    montrees.set(id, avant + PAS);
    dessiner(false);
    // Le focus va au premier aliment ajouté, pour continuer la lecture là où elle s'arrêtait.
    /** @type {HTMLElement | null} */ (liste.children[avant]?.querySelector("a"))?.focus();
  });
  dessiner(!montrees.has(id));
}
