// @ts-check
// Étape 2 : Mon plat. Les aliments choisis, leurs quantités, ce que la personne a déjà, et ce que l'ensemble apporte.
import { total, depasseLimitePlat, nutrimentsSuivis } from "../../engine/plat.js";
import { reference } from "../../engine/classement.js";
import { nombre, pourcent, valeurCiqual } from "../../engine/affichage.js";
import { echapper, etapes, annoncer, rafraichirEtapes } from "../html.js";
import { platActuel, modifierElement, retirerDuPlat, viderLePlat } from "../plat-etat.js";
import { avertissementExclus } from "./exclusions.js";

/** @typedef {import("../donnees.js").Donnees} Donnees */
/** @typedef {import("../../engine/plat.js").Total} Total */

/**
 * Lit une quantité tapée (« 80 », « 12,5 »). NaN si ce n'est pas un nombre de grammes raisonnable.
 * @param {string} s
 */
export function lireGrammes(s) {
  const t = s.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(t)) return NaN;
  const g = Number(t);
  return g > 0 && g <= 5000 ? g : NaN;
}

/**
 * Texte d'un total : « au moins » quand des teneurs manquent, « environ » quand il y a des traces.
 * @param {Total} t
 * @param {string} unite
 */
export function texteTotal(t, unite) {
  if (t.type === "inconnu") return `<span class="inconnu">inconnu</span>`;
  if (t.n === 0 && t.approches > 0) return t.inconnus ? "traces, au moins" : "traces";
  const prefixe = t.inconnus ? "au moins " : t.approches ? "environ " : "";
  return `${prefixe}${nombre(t.n)} ${echapper(unite)}`;
}

/**
 * @param {HTMLElement} el
 * @param {Donnees} d
 */
export function afficher(el, d) {
  const plat = platActuel(d);
  document.title = "Mon plat · NutriStrat";
  if (plat.length === 0) {
    el.innerHTML = `
      <p class="retour"><a href="#/cuisiner">← Nutriments</a></p>
      <h1 tabindex="-1">Mon plat</h1>
      ${etapes(2)}
      <section class="carte">
        <p>Votre plat est vide pour l'instant.</p>
        <p>Choisissez un nutriment, puis touchez <strong>+</strong> à côté d'un aliment pour l'ajouter avec sa portion habituelle. Vous pourrez changer la quantité ici.</p>
        <a class="bouton-principal" href="#/cuisiner">Choisir un nutriment</a>
      </section>`;
    return;
  }

  el.innerHTML = `
    <p class="retour"><a href="#/cuisiner">← Nutriments</a></p>
    <h1 tabindex="-1">Mon plat</h1>
    ${etapes(2)}
    <p class="chapeau">Ajustez les quantités et indiquez ce que vous avez déjà : l'appli additionne ce que le plat apporte.</p>
    ${avertissementExclus(d, plat)}
    <ul class="plat" id="plat">${plat.map((e) => ligneElement(d, e)).join("")}</ul>
    <section id="apports" aria-labelledby="titre-apports"></section>
    <a class="bouton-principal" href="#/cuisiner/recette">Étape 3 : la recette</a>
    <a class="bouton-large lien-courses" id="vers-courses" href="#/cuisiner/courses"></a>
    <div class="vider" id="vider">
      <button type="button" class="bouton-discret" data-vider="demander">Vider le plat</button>
    </div>
    <p class="note">Les teneurs sont celles des aliments tels que vous les avez choisis (cuits ou crus). Les pertes dues à la cuisson sont calculées avec la recette, à l'étape 3.</p>`;

  const liste = /** @type {HTMLUListElement} */ (el.querySelector("#plat"));
  const apports = /** @type {HTMLElement} */ (el.querySelector("#apports"));
  const versCourses = /** @type {HTMLAnchorElement} */ (el.querySelector("#vers-courses"));
  const vider = /** @type {HTMLElement} */ (el.querySelector("#vider"));

  function dessinerResume() {
    const p = platActuel(d);
    const nb = p.filter((e) => !e.aiDeja).length;
    versCourses.textContent = nb ? `Liste de courses : ${nb} aliment${nb > 1 ? "s" : ""} à acheter` : "Liste de courses : vous avez déjà tout";
    apports.innerHTML = sectionApports(d);
  }

  /** @type {Map<number, number>} */
  const minuteries = new Map();
  liste.addEventListener("input", (ev) => {
    const champ = /** @type {HTMLInputElement} */ (ev.target);
    if (champ.dataset.champ !== "g") return;
    const li = /** @type {HTMLElement} */ (champ.closest("li"));
    const code = Number(li.dataset.code);
    const erreur = /** @type {HTMLElement} */ (li.querySelector(".erreur"));
    const g = lireGrammes(champ.value);
    if (Number.isNaN(g)) { erreur.textContent = "Tapez un nombre de grammes, par exemple 80."; return; }
    erreur.textContent = "";
    clearTimeout(minuteries.get(code));
    minuteries.set(code, window.setTimeout(() => { modifierElement(d, code, { g }); dessinerResume(); }, 250));
  });
  liste.addEventListener("change", (ev) => {
    const x = /** @type {HTMLInputElement} */ (ev.target);
    if (x.type !== "radio") return;
    const code = Number(/** @type {HTMLElement} */ (x.closest("li")).dataset.code);
    modifierElement(d, code, { aiDeja: x.value === "ai", dansPanier: false });
    dessinerResume();
  });
  liste.addEventListener("click", (ev) => {
    const b = /** @type {HTMLElement} */ (ev.target).closest("button.retirer");
    if (!b) return;
    const li = /** @type {HTMLElement} */ (b.closest("li"));
    const code = Number(li.dataset.code);
    const nom = d.parCode.get(code)?.nom ?? "";
    const suivant = /** @type {HTMLElement | null} */ (li.nextElementSibling ?? li.previousElementSibling);
    retirerDuPlat(d, code);
    annoncer(`${nom} : retiré de mon plat.`);
    if (platActuel(d).length === 0) { afficher(el, d); /** @type {HTMLElement | null} */ (el.querySelector("h1"))?.focus(); return; }
    li.remove();
    rafraichirEtapes(el);
    dessinerResume();
    /** @type {HTMLElement | null} */ (suivant?.querySelector("input[data-champ]"))?.focus();
  });
  vider.addEventListener("click", (ev) => {
    const b = /** @type {HTMLElement} */ (ev.target).closest("[data-vider]");
    if (!b) return;
    const quoi = /** @type {HTMLElement} */ (b).dataset.vider;
    if (quoi === "demander") {
      vider.innerHTML = `<p>Retirer tous les aliments du plat ?</p>
        <button type="button" class="bouton-discret" data-vider="oui">Oui, vider</button>
        <button type="button" class="bouton-discret" data-vider="non">Non, garder</button>`;
      /** @type {HTMLElement | null} */ (vider.querySelector('[data-vider="non"]'))?.focus();
    } else if (quoi === "oui") {
      viderLePlat();
      annoncer("Le plat est vide.");
      afficher(el, d);
      /** @type {HTMLElement | null} */ (el.querySelector("h1"))?.focus();
    } else {
      vider.innerHTML = `<button type="button" class="bouton-discret" data-vider="demander">Vider le plat</button>`;
      /** @type {HTMLElement | null} */ (vider.querySelector("button"))?.focus();
    }
  });
  dessinerResume();
}

/**
 * Une ligne du plat : nom, quantité, j'ai / à acheter, retirer.
 * @param {Donnees} d
 * @param {import("../../engine/plat.js").Element} e
 */
function ligneElement(d, e) {
  const al = /** @type {import("../../engine/aliments.js").Aliment} */ (d.parCode.get(e.code));
  const nom = echapper(al.nom);
  const lien = `#/cuisiner/a/${al.code}${e.nut ? "/" + encodeURIComponent(e.nut) : ""}`;
  const pour = e.nut ? `<span class="element-pour">pour : ${echapper(d.nutriments.nutriments[e.nut].nom)}</span>` : "";
  return `<li class="element" data-code="${al.code}">
    <a class="element-nom" href="${lien}">${nom}</a>${pour}
    <div class="element-reglages">
      <label class="qte-courte">
        <span class="cache">Quantité de ${nom}, en grammes</span>
        <input inputmode="decimal" autocomplete="off" data-champ="g" value="${valeurCiqual(e.g)}"><span aria-hidden="true">g</span>
      </label>
      <fieldset class="segmente petit">
        <legend class="cache">${nom} : déjà chez moi ou à acheter</legend>
        <label><input type="radio" name="s-${al.code}" value="ai"${e.aiDeja ? " checked" : ""}><span>J'ai</span></label>
        <label><input type="radio" name="s-${al.code}" value="acheter"${e.aiDeja ? "" : " checked"}><span>À acheter</span></label>
      </fieldset>
      <button type="button" class="retirer" aria-label="Retirer ${nom} du plat">✕</button>
    </div>
    <span class="aide erreur" role="status"></span>
  </li>`;
}

/**
 * Ce que le plat apporte : les nutriments suivis en premier, puis tous les nutriments.
 * @param {Donnees} d
 */
function sectionApports(d) {
  const plat = platActuel(d);
  const defs = d.nutriments.nutriments;
  const suivis = nutrimentsSuivis(plat);
  const carte = (/** @type {string} */ id) => {
    const def = defs[id];
    const t = total(d.cat, plat, d.parCode, id);
    const ref = reference(def);
    const pc = t.type === "mesure" && ref ? (t.n / ref.valeur) * 100 : null;
    const alerte = depasseLimitePlat(d.cat, plat, d.parCode, id);
    const notes = [];
    if (t.inconnus) notes.push(`Teneur inconnue pour ${t.inconnus} aliment${t.inconnus > 1 ? "s" : ""} : le vrai total est au moins celui-ci.`);
    if (alerte) notes.push(`<strong class="texte-alerte">Le plat dépasse la limite de sécurité par jour (${valeurCiqual(def.limite.valeur)} ${echapper(def.unite)}${def.limite.col ? ", " + echapper(def.limite.detail ?? "") : ""}).</strong>`);
    return `<div class="apport">
      <div class="ligne-haut"><a class="ligne-nom" href="#/cuisiner/n/${encodeURIComponent(id)}">${echapper(def.nom)}</a>
        <span class="ligne-qte"><strong>${texteTotal(t, def.unite)}</strong>${pc !== null ? `<span class="ligne-pc">${pourcent(pc)} ${ref?.sorte === "limite" ? "de la limite" : "du repère"} par jour</span>` : ""}</span></div>
      ${pc !== null ? `<span class="barre${ref?.sorte === "limite" ? " barre-limite" : ""}" aria-hidden="true"><span style="width:${Math.min(100, pc).toFixed(1)}%"></span></span>` : ""}
      ${notes.map((n) => `<p class="note">${n}</p>`).join("")}
    </div>`;
  };
  const tableau = d.nutriments.categories.map((/** @type {any} */ c) => `
    <h3>${echapper(c.nom)}</h3>
    <table class="composition"><tbody>${c.groupes.flatMap((/** @type {any} */ g) => g.nutriments).map((/** @type {string} */ id) => {
      const def = defs[id];
      const t = total(d.cat, plat, d.parCode, id);
      const ref = reference(def);
      const pc = t.type === "mesure" && ref && t.n > 0 ? pourcent((t.n / ref.valeur) * 100) : "";
      const alerte = depasseLimitePlat(d.cat, plat, d.parCode, id) ? ` <span class="badge alerte">au-dessus de la limite</span>` : "";
      return `<tr${suivis.includes(id) ? ' class="choisi"' : ""}><th scope="row"><a href="#/cuisiner/n/${encodeURIComponent(id)}">${echapper(def.nom)}</a></th><td>${texteTotal(t, def.unite)}${alerte}</td><td class="pc">${pc}</td></tr>`;
    }).join("")}</tbody></table>`).join("");
  return `<h2 id="titre-apports">Ce que le plat apporte</h2>
    ${suivis.length ? `<div class="carte">${suivis.map(carte).join("")}</div>` : ""}
    <details class="carte"><summary>Tous les nutriments du plat</summary>${tableau}</details>`;
}
