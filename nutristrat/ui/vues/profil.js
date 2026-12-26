// @ts-check
// Mon profil (bouton en haut à droite) : questions à choix, toutes facultatives ; réglages d'affichage (sans chiffres,
// calories, tranche de poids jamais affichée) ; ce que les réponses changent, avec sources et confiance ;
// signaux d'alerte facultatifs, dont les réponses ne sont jamais enregistrées.
import { QUESTIONS, TRANCHES_POIDS, SIGNAUX, MESSAGE_SIGNAL, pistes, avertissements, effectif } from "../../engine/profil.js";
import { valeurCiqual } from "../../engine/affichage.js";
import { chargerProfil, garderProfil, effacerProfil } from "../../storage/profil.js";
import { chargerDonnees, appliquerProfil } from "../donnees.js";
import { echapper, annoncer } from "../html.js";
import { lienSource } from "./nutriment.js";

/** @typedef {import("../../engine/profil.js").Profil} Profil */
/** @typedef {import("../donnees.js").Donnees} Donnees */

export const titre = "Mon profil";

const PARTIES = Object.freeze([
  ["reperes", "Vos repères"],
  ["activite", "Votre activité"],
  ["quotidien", "Votre quotidien"],
]);

/**
 * @param {import("../../engine/profil.js").Question} q
 * @param {Profil} p
 */
function question(q, p) {
  const type = q.multiple ? "checkbox" : "radio";
  const valeur = /** @type {any} */ (p)[q.id];
  const coche = (/** @type {string} */ v) => (q.multiple ? valeur.includes(v) : valeur === v);
  return `<div class="question" data-q="${q.id}">
    <fieldset class="segmente"${q.aide ? ` aria-describedby="aide-${q.id}"` : ""}>
      <legend>${echapper(q.titre)}</legend>
      ${q.choix.map(([v, lib]) => `<label><input type="${type}" name="${q.id}" value="${v}"${coche(v) ? " checked" : ""}><span>${echapper(lib)}</span></label>`).join("")}
    </fieldset>
    ${q.aide ? `<p class="note" id="aide-${q.id}">${echapper(q.aide)}</p>` : ""}
  </div>`;
}

/** @param {Profil} p @param {boolean} changer */
function blocPoids(p, changer) {
  const e = effectif(p);
  if (p.sansChiffres || e.age === "moins18") return "";
  const aide = `<p class="note" id="aide-poids">Seulement pour calculer des quantités en grammes (protéines, glucides, caféine). La tranche n'est jamais affichée, ni ici ni ailleurs.</p>`;
  if (p.poids !== null && !changer) {
    return `<h3>Tranche de poids</h3>
      <p>Tranche enregistrée, jamais affichée.</p>
      <div class="rangee"><button class="bouton-petit" type="button" data-poids="changer">Changer</button><button class="bouton-petit" type="button" data-poids="retirer">Retirer</button></div>
      ${aide}`;
  }
  return `<div class="champ">
      <label for="f-poids">Tranche de poids (facultatif)</label>
      <select id="f-poids" aria-describedby="aide-poids">
        <option value="">Pas de tranche</option>
        ${TRANCHES_POIDS.map(([bas, lib]) => `<option value="${bas}">${echapper(lib)}</option>`).join("")}
      </select>
    </div>${aide}`;
}

/**
 * Lien court vers une source : le titre sans ses précisions (« Thomas, Erdman et Burke 2016 »).
 * @param {Donnees} d
 * @param {string | undefined} id
 */
function lienCourt(d, id) {
  const titre = id ? d.sources[id]?.titre : undefined;
  return titre ? lienSource(d, id, titre.split(" : ")[0].replace(/\s*\(.*$/, "")) : "";
}

/**
 * @param {Donnees} d
 * @param {import("../../engine/profil.js").Piste} x
 */
function piste(d, x) {
  const liens = x.sources.map((s) => lienCourt(d, s)).filter(Boolean).join(", ");
  const meta = x.confiance === "" ? "" : `<span class="piste-meta">Confiance : ${echapper(x.confiance)} · ${liens ? "Sources : " + liens : "Aucune étude trouvée"}</span>`;
  return `<li>${echapper(x.texte)}${meta}</li>`;
}

/**
 * Ce que le profil change : un tableau des repères modifiés, les remarques, puis les pistes par section.
 * @param {Donnees} d
 * @param {Profil} p
 */
function rendrePistes(d, p) {
  appliquerProfil(d);
  const defs = d.nutriments.nutriments;
  const lignes = [];
  const remarques = [];
  const sourcesReperes = new Set();
  for (const [id, origine] of Object.entries(d.reperesOrigine)) {
    const r = defs[id].repere;
    const u = echapper(defs[id].unite);
    if (r.valeur !== origine.valeur) {
      lignes.push(`<tr><th scope="row"><a href="#/cuisiner/n/${encodeURIComponent(id)}">${echapper(defs[id].nom)}</a>${r.profil ? `<span class="piste-meta">${echapper(r.profil)}</span>` : ""}</th>
        <td><strong>${valeurCiqual(r.valeur)} ${u}</strong></td><td>${valeurCiqual(origine.valeur)} ${u}</td></tr>`);
      if (r.source) sourcesReperes.add(r.source);
    }
    if (r.note) remarques.push(`<li>${echapper(defs[id].nom)} : ${echapper(r.note)} <span class="piste-meta">Source : ${lienCourt(d, r.noteSource)}</span></li>`);
  }
  const tableau = lignes.length
    ? `<table class="composition tableau-profil"><thead><tr><th scope="col">Par jour</th><th scope="col">Pour vous</th><th scope="col">Sans profil</th></tr></thead><tbody>${lignes.join("")}</tbody></table>
       <p class="piste-meta">Sources : ${[...sourcesReperes].map((s) => lienCourt(d, s)).filter(Boolean).join(", ")}. L'explorateur, le plat et les recettes calculent leurs pourcentages avec ces repères.</p>`
    : `<p class="note">Aucun repère ne change avec vos réponses actuelles : l'appli garde les repères adultes de l'ANSES (Agence nationale de sécurité sanitaire de l'alimentation, de l'environnement et du travail), en prenant le plus haut quand femmes et hommes diffèrent.</p>`;
  const sections = pistes(p);
  return `<h3>Vos repères</h3>${tableau}${remarques.length ? `<ul class="pistes">${remarques.join("")}</ul>` : ""}`
    + sections.map((s) => `<h3>${echapper(s.titre)}</h3><ul class="pistes">${s.pistes.map((x) => piste(d, x)).join("")}</ul>`).join("")
    + (sections.length ? "" : `<p class="note">Répondez aux questions sur votre activité et votre quotidien : des pistes adaptées apparaîtront ici.</p>`);
}

/** @param {Profil} p */
function rendreAlertes(p) {
  return avertissements(p).map((a) => `<p class="avertissement">${echapper(a.texte)}</p>`).join("");
}

/** @param {HTMLElement} el */
export function afficher(el) {
  let p = chargerProfil();
  let changerPoids = false;
  el.innerHTML = `
    <h1 tabindex="-1">Mon profil</h1>
    <p class="chapeau">Quelques questions pour adapter les repères à vous. Tout est facultatif. Vos réponses restent sur ce téléphone : rien n'est envoyé.</p>
    <div id="profil-alertes">${rendreAlertes(p)}</div>
    <a class="bouton-large lien-courses" href="#/exclusions">Ce que je ne mange pas : allergies, aliments retirés</a>
    <form id="profil-form" novalidate>
      ${PARTIES.map(([partie, nom]) => `
        <section class="carte" aria-labelledby="t-${partie}">
          <h2 id="t-${partie}">${nom}</h2>
          ${QUESTIONS.filter((q) => q.partie === partie).map((q) => question(q, p)).join("")}
        </section>`).join("")}
      <section class="carte" aria-labelledby="t-affichage">
        <h2 id="t-affichage">Affichage</h2>
        <label class="case"><input type="checkbox" name="sansChiffres"${p.sansChiffres ? " checked" : ""}> <span>Je préfère une appli sans chiffres de poids ni de calories</span></label>
        <p class="note">Les quantités par kilo, la tranche de poids et les calories disparaissent.</p>
        <div id="bloc-calories">
          <label class="case"><input type="checkbox" name="calories"${p.calories ? " checked" : ""}> <span>Montrer les calories</span></label>
          <p class="note">Le classement « pour 100 kcal » de l'explorateur et l'énergie de référence des repères. Masquées par défaut.</p>
        </div>
        <div id="bloc-poids"></div>
      </section>
    </form>
    <section class="carte" aria-labelledby="t-pistes">
      <h2 id="t-pistes">Ce que ça change pour vous</h2>
      <div id="profil-pistes" aria-live="polite"><p class="note" role="status">Chargement…</p></div>
    </section>
    <details class="carte signaux" id="signaux">
      <summary>Signaux à surveiller (facultatif)</summary>
      <p class="note">Quelques questions, surtout utiles si vous faites beaucoup de sport. Vos réponses ne sont pas enregistrées.</p>
      ${SIGNAUX.map((s) => `
        <fieldset class="segmente" data-signal="${s.id}">
          <legend>${echapper(s.texte)}</legend>
          <label><input type="radio" name="sig-${s.id}" value="oui"><span>Oui</span></label>
          <label><input type="radio" name="sig-${s.id}" value="non"><span>Non</span></label>
          <label><input type="radio" name="sig-${s.id}" value="nc"><span>Pas concerné·e</span></label>
          ${s.contraception ? `<label><input type="radio" name="sig-${s.id}" value="pilule"><span>Je prends une contraception hormonale</span></label>` : ""}
        </fieldset>`).join("")}
      <div id="signaux-message" role="status"></div>
    </details>
    <div id="effacer-zone">
      <button class="bouton-large" type="button" id="profil-effacer">Effacer mon profil</button>
    </div>`;

  const form = /** @type {HTMLFormElement} */ (el.querySelector("#profil-form"));
  const zonePistes = /** @type {HTMLElement} */ (el.querySelector("#profil-pistes"));
  const zonePoids = /** @type {HTMLElement} */ (el.querySelector("#bloc-poids"));
  const zoneCalories = /** @type {HTMLElement} */ (el.querySelector("#bloc-calories"));
  const zoneAlertes = /** @type {HTMLElement} */ (el.querySelector("#profil-alertes"));
  const messageSignal = /** @type {HTMLElement} */ (el.querySelector("#signaux-message"));
  /** @type {Donnees | null} */
  let donnees = null;

  function rafraichir() {
    const e = effectif(p);
    for (const q of QUESTIONS) {
      const bloc = /** @type {HTMLElement | null} */ (el.querySelector(`[data-q="${q.id}"]`));
      if (bloc) bloc.hidden = Boolean(q.visible && !q.visible(e));
    }
    for (const s of SIGNAUX) {
      const bloc = /** @type {HTMLElement | null} */ (el.querySelector(`[data-signal="${s.id}"]`));
      if (bloc) bloc.hidden = Boolean(s.visible && !s.visible(p));
    }
    zoneCalories.hidden = p.sansChiffres;
    zonePoids.innerHTML = blocPoids(p, changerPoids);
    zoneAlertes.innerHTML = rendreAlertes(p);
    if (donnees) zonePistes.innerHTML = rendrePistes(donnees, p);
  }

  function garder() {
    garderProfil(p);
    p = chargerProfil();
    rafraichir();
  }

  form.addEventListener("submit", (ev) => ev.preventDefault());
  form.addEventListener("change", (ev) => {
    const cible = /** @type {HTMLInputElement | HTMLSelectElement} */ (ev.target);
    /** @type {any} */
    const nouveau = { ...p };
    if (cible.id === "f-poids") {
      nouveau.poids = cible.value === "" ? null : Number(cible.value);
      changerPoids = false;
      p = nouveau;
      garder();
      if (nouveau.poids !== null) annoncer("Tranche enregistrée, jamais affichée");
      return;
    }
    const nom = cible.getAttribute("name");
    if (!nom) return;
    const q = QUESTIONS.find((x) => x.id === nom);
    if (q?.multiple) nouveau[nom] = [...form.querySelectorAll(`input[name="${nom}"]:checked`)].map((x) => /** @type {HTMLInputElement} */ (x).value);
    else if (q) nouveau[nom] = cible.value;
    else if (nom === "sansChiffres" || nom === "calories") nouveau[nom] = /** @type {HTMLInputElement} */ (cible).checked;
    else return;
    if (nouveau.sansChiffres) { nouveau.poids = null; nouveau.calories = false; }
    p = nouveau;
    garder();
    const cal = /** @type {HTMLInputElement} */ (form.querySelector('input[name="calories"]'));
    cal.checked = p.calories;
  });

  zonePoids.addEventListener("click", (ev) => {
    const bouton = /** @type {HTMLElement} */ (ev.target).closest("[data-poids]");
    if (!bouton) return;
    if (bouton.getAttribute("data-poids") === "retirer") {
      p = { ...p, poids: null };
      changerPoids = false;
      garder();
      annoncer("Tranche de poids retirée");
    } else {
      changerPoids = true;
      rafraichir();
      /** @type {HTMLSelectElement | null} */ (el.querySelector("#f-poids"))?.focus();
    }
  });

  // Signaux : un « oui » mène au message d'orientation, sans score, et passe l'appli en mode sans chiffres.
  el.querySelector("#signaux")?.addEventListener("change", () => {
    const oui = SIGNAUX.some((s) => (!s.visible || s.visible(p)) && /** @type {HTMLInputElement | null} */ (el.querySelector(`input[name="sig-${s.id}"][value="oui"]`))?.checked);
    if (!oui) return;
    const d = donnees;
    const sources = d ? [...new Set(SIGNAUX.map((s) => s.source))].map((s) => lienCourt(d, s)).filter(Boolean).join(", ") : "";
    let ajout = "";
    if (!p.sansChiffres) {
      p = { ...p, sansChiffres: true, poids: null, calories: false };
      garder();
      /** @type {HTMLInputElement} */ (form.querySelector('input[name="sansChiffres"]')).checked = true;
      /** @type {HTMLInputElement} */ (form.querySelector('input[name="calories"]')).checked = false;
      ajout = `<p>Le mode sans chiffres est activé. Vous pouvez le retirer dans « Affichage », plus haut.</p>`;
    }
    messageSignal.innerHTML = `<div class="message-signal"><p>${echapper(MESSAGE_SIGNAL)}</p>${ajout}${sources ? `<p class="note">D'après : ${sources}.</p>` : ""}</div>`;
  });

  const zoneEffacer = /** @type {HTMLElement} */ (el.querySelector("#effacer-zone"));
  zoneEffacer.addEventListener("click", (ev) => {
    const cible = /** @type {HTMLElement} */ (ev.target);
    if (cible.id === "profil-effacer") {
      zoneEffacer.innerHTML = `<p>Effacer toutes les réponses et les réglages du profil ?</p>
        <div class="rangee"><button class="bouton-petit" type="button" id="effacer-oui">Oui, tout effacer</button><button class="bouton-petit" type="button" id="effacer-non">Annuler</button></div>`;
      /** @type {HTMLElement | null} */ (zoneEffacer.querySelector("#effacer-non"))?.focus();
    } else if (cible.id === "effacer-oui") {
      effacerProfil();
      if (donnees) appliquerProfil(donnees);
      annoncer("Profil effacé");
      afficher(el);
      /** @type {HTMLElement | null} */ (el.querySelector("h1"))?.focus();
    } else if (cible.id === "effacer-non") {
      zoneEffacer.innerHTML = `<button class="bouton-large" type="button" id="profil-effacer">Effacer mon profil</button>`;
    }
  });

  rafraichir();
  chargerDonnees()
    .then((d) => { donnees = d; if (el.contains(zonePistes)) zonePistes.innerHTML = rendrePistes(d, p); })
    .catch(() => { zonePistes.innerHTML = `<p class="note">Les données n'ont pas pu être chargées. Vérifiez la connexion, puis rouvrez cet écran.</p>`; });
}
