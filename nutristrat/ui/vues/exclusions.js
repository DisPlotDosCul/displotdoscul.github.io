// @ts-check
// Ce que je ne mange pas : alimentation (végétarienne, végétalienne), les 14 allergènes à déclarer en Europe,
// et les aliments retirés un par un. Les aliments exclus disparaissent de l'explorateur, du placard des recettes
// et des idées « pour compléter dans la journée ». Tout reste sur l'appareil.
//   #/exclusions
import { ALLERGENES, motifExclusion, filtreExclusions } from "../../engine/exclusions.js";
import { normaliser } from "../../engine/classement.js";
import { chargerExclusions, garderExclusions, retirerAliment } from "../../storage/exclusions.js";
import { chargerProfil, garderProfil } from "../../storage/profil.js";
import { chargerDonnees } from "../donnees.js";
import { echapper, annoncer } from "../html.js";
import { lienSource } from "./nutriment.js";

/** @typedef {import("../donnees.js").Donnees} Donnees */

export const titre = "Ce que je ne mange pas";

const REGIMES = /** @type {const} */ ([
  ["omnivore", "Je mange de tout"],
  ["vegetarien", "Sans viande ni poisson (végétarien)"],
  ["vegetalien", "Rien d'origine animale (végétalien, végan)"],
]);

/** @param {HTMLElement} el */
export function afficher(el) {
  el.innerHTML = `<h1 tabindex="-1">${titre}</h1><p class="chapeau">Chargement…</p>`;
  chargerDonnees().then((d) => dessiner(el, d));
}

/**
 * @param {HTMLElement} el
 * @param {Donnees} d
 */
function dessiner(el, d) {
  const ex = chargerExclusions();
  const regime = ex.regime === "vegetarien" || ex.regime === "vegetalien" ? ex.regime : "omnivore";
  const garder = filtreExclusions(ex);
  const nbExclus = d.cat.aliments.filter((al) => !garder(al)).length;
  const retires = [...ex.aliments].map((c) => d.parCode.get(c)).filter((al) => al !== undefined);

  el.innerHTML = `
    <p class="retour"><a href="#/profil">← Mon profil</a></p>
    <h1 tabindex="-1">${titre}</h1>
    <p class="chapeau">Les aliments exclus disparaissent de l'explorateur, du placard des recettes et des idées pour compléter la journée. Vos choix restent sur ce téléphone.</p>
    <p class="resume" id="nb-exclus" role="status">${nbExclus ? `${nbExclus.toLocaleString("fr-FR")} aliment${nbExclus > 1 ? "s" : ""} sur ${d.cat.aliments.length.toLocaleString("fr-FR")} retiré${nbExclus > 1 ? "s" : ""}.` : "Aucun aliment retiré."}</p>

    <section class="carte" aria-labelledby="t-regime">
      <h2 id="t-regime">Alimentation</h2>
      <fieldset class="segmente">
        <legend class="cache">Alimentation</legend>
        ${REGIMES.map(([v, lib]) => `<label><input type="radio" name="regime" value="${v}"${regime === v ? " checked" : ""}><span>${lib}</span></label>`).join("")}
      </fieldset>
      <p class="note">Même réponse que « Vous mangez… » dans <a href="#/profil">Mon profil</a> : elle adapte aussi le repère de zinc. Les fromages faits avec de la présure animale ne sont pas repérés : l'étiquette le dit.</p>
    </section>

    <section class="carte" aria-labelledby="t-allergenes">
      <h2 id="t-allergenes">Allergies et intolérances</h2>
      <p class="note">Les 14 allergènes que les fabricants doivent signaler en Europe (${lienSource(d, "ue-1169-2011", "règlement (UE) 1169/2011, annexe II")}).</p>
      <div class="allergenes">
        ${ALLERGENES.map((a) => `<label class="case"><input type="checkbox" data-allergene="${a.id}"${ex.allergenes.has(a.id) ? " checked" : ""}><span>${echapper(a.nom)}${a.detail ? `<span class="note bloc">${echapper(a.detail)}</span>` : ""}</span></label>`).join("")}
      </div>
      <p class="avertissement">L'appli repère les allergènes d'après le nom et la famille de chaque aliment dans la table Ciqual, en écartant large en cas de doute. Elle ne connaît ni les traces, ni la recette exacte d'un produit de marque : lisez toujours l'étiquette, et suivez les conseils de votre allergologue.</p>
      <p class="note">Les pignons de pin et la châtaigne ne font pas partie des 14 : retirez-les ci-dessous si besoin.</p>
    </section>

    <section class="carte" aria-labelledby="t-aliments">
      <h2 id="t-aliments">Aliments retirés un par un</h2>
      <p class="note">Ceux que vous n'aimez pas ou ne supportez pas. Aussi depuis la fiche d'un aliment : « Ne plus me proposer cet aliment ».</p>
      ${retires.length ? `<ul class="retires">${retires.map((al) => `<li><span>${echapper(al.nom)}</span><button type="button" class="bouton-petit" data-remettre="${al.code}">Remettre</button></li>`).join("")}</ul>` : `<p>Aucun pour l'instant.</p>`}
      <div class="champ">
        <label for="cherche-exclu">Retirer un aliment</label>
        <input id="cherche-exclu" type="search" autocomplete="off" placeholder="Par exemple : foie, huître, céleri">
      </div>
      <ul class="retires" id="trouves" aria-live="polite"></ul>
    </section>`;

  // Alimentation : enregistrée dans le profil.
  el.querySelectorAll('input[name="regime"]').forEach((x) => x.addEventListener("change", () => {
    const v = /** @type {"omnivore" | "vegetarien" | "vegetalien"} */ (/** @type {HTMLInputElement} */ (x).value);
    garderProfil({ ...chargerProfil(), alimentation: v });
    redessiner(el, d, "Alimentation enregistrée.");
  }));
  // Allergènes.
  el.querySelectorAll("[data-allergene]").forEach((x) => x.addEventListener("change", () => {
    const c = /** @type {HTMLInputElement} */ (x);
    const e = chargerExclusions();
    const id = /** @type {string} */ (c.dataset.allergene);
    if (c.checked) e.allergenes.add(id); else e.allergenes.delete(id);
    garderExclusions(e);
    majCompte(el, d);
  }));
  // Aliments retirés.
  el.querySelectorAll("[data-remettre]").forEach((b) => b.addEventListener("click", () => {
    retirerAliment(Number(/** @type {HTMLElement} */ (b).dataset.remettre), false);
    redessiner(el, d, "Aliment remis.");
  }));
  const champ = /** @type {HTMLInputElement} */ (el.querySelector("#cherche-exclu"));
  const trouves = /** @type {HTMLElement} */ (el.querySelector("#trouves"));
  champ.addEventListener("input", () => {
    const mots = normaliser(champ.value.trim()).split(/\s+/).filter(Boolean);
    if (!mots.length || mots.join("").length < 2) { trouves.innerHTML = ""; return; }
    const e = chargerExclusions();
    const l = d.cat.aliments.filter((al) => !e.aliments.has(al.code) && mots.every((m) => normaliser(al.nom).includes(m))).slice(0, 8);
    trouves.innerHTML = l.length
      ? l.map((al) => `<li><span>${echapper(al.nom)}</span><button type="button" class="bouton-petit" data-retirer="${al.code}">Retirer</button></li>`).join("")
      : `<li><span class="note">Aucun aliment trouvé.</span></li>`;
    trouves.querySelectorAll("[data-retirer]").forEach((b) => b.addEventListener("click", () => {
      retirerAliment(Number(/** @type {HTMLElement} */ (b).dataset.retirer), true);
      redessiner(el, d, "Aliment retiré.");
    }));
  });
}

/** Redessine en gardant la position de la page. @param {HTMLElement} el @param {Donnees} d @param {string} message */
function redessiner(el, d, message) {
  const y = window.scrollY;
  dessiner(el, d);
  window.scrollTo(0, y);
  annoncer(message);
}

/** @param {HTMLElement} el @param {Donnees} d */
function majCompte(el, d) {
  const garder = filtreExclusions(chargerExclusions());
  const n = d.cat.aliments.filter((al) => !garder(al)).length;
  /** @type {HTMLElement} */ (el.querySelector("#nb-exclus")).textContent = n
    ? `${n.toLocaleString("fr-FR")} aliment${n > 1 ? "s" : ""} sur ${d.cat.aliments.length.toLocaleString("fr-FR")} retiré${n > 1 ? "s" : ""}.`
    : "Aucun aliment retiré.";
}

/**
 * Avertissement pour un plat qui contient des aliments exclus (choisis avant l'exclusion), ou "" s'il n'y en a pas.
 * @param {Donnees} d
 * @param {{ code: number }[]} elements
 * @returns {string} HTML
 */
export function avertissementExclus(d, elements) {
  const ex = chargerExclusions();
  const l = elements.map((e) => d.parCode.get(e.code)).filter((al) => al !== undefined)
    .map((al) => ({ al, motif: motifExclusion(al, ex) })).filter((x) => x.motif);
  if (!l.length) return "";
  return `<p class="avertissement">Dans ce plat, ${l.length > 1 ? "des aliments sont exclus" : "un aliment est exclu"} par <a href="#/exclusions">ce que vous ne mangez pas</a> : ${l.map((x) => `${echapper(x.al.nom)} (${echapper(/** @type {string} */ (x.motif))})`).join(" ; ")}.</p>`;
}

/**
 * Bandeau pour une fiche d'aliment, un plat ou une recette : pourquoi l'aliment est exclu.
 * @param {import("../../engine/aliments.js").Aliment} al
 * @returns {string | null}
 */
export function motifPourAliment(al) {
  return motifExclusion(al, chargerExclusions());
}
