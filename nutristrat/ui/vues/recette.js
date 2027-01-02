// @ts-check
// Étape 3 : la recette. L'appli propose des façons de cuisiner le plat (bol, poêlée, plaque au four, velouté,
// salade, bol sucré), dans le temps choisi et avec ce qu'il y a dans le placard, puis affiche la recette choisie :
// ingrédients, étapes à cocher avec minuteurs, ce que le plat apporte après cuisson, et pourquoi chaque geste.
//   #/cuisiner/recette        temps, four, placard et recettes proposées
//   #/cuisiner/recette/<id>   une recette (id = format-modèle, recalculée à partir du plat et des réglages)
import { genererRecettes, apport, principalesSources, TEMPS_PROPOSES } from "../../engine/recette.js";
import { nutrimentsSuivis, total } from "../../engine/plat.js";
import { reference, classer, normaliser } from "../../engine/classement.js";
import { nombre, pourcent, masse, valeurCiqual } from "../../engine/affichage.js";
import { filtreExclusions, exclusionsActives } from "../../engine/exclusions.js";
import { chargerExclusions } from "../../storage/exclusions.js";
import { compteurPersonnes, brancherCompteur, textePersonnes } from "../personnes.js";
import { avertissementExclus } from "./exclusions.js";
import { echapper, etapes, annoncer } from "../html.js";
import { platActuel } from "../plat-etat.js";
import { lienSource } from "./nutriment.js";
import { reglagesRecette, enregistrerReglagesRecette } from "../../storage/preferences.js";
import { garderEcranAllume, peutGarderEcranAllume, vibrer, partagerTexte, copierTexte, peutPartager } from "../../platform/web.js";

/** @typedef {import("../donnees.js").Donnees} Donnees */
/** @typedef {import("../../engine/recette.js").Recette} Recette */
/** @typedef {ReturnType<typeof genererRecettes>} Resultat */

/** Dernier calcul, gardé tant que le plat et les réglages ne changent pas. @type {{ cle: string, res: Resultat } | null} */
let memo = null;

/** @param {Donnees} d @returns {Set<string>} */
function placardCoche(d) {
  const r = reglagesRecette();
  return new Set(r.placard ?? d.cuisine.placard.filter((/** @type {any} */ p) => p.defaut).map((/** @type {any} */ p) => p.id));
}

/**
 * Les ingrédients du placard que les exclusions retirent (allergène, régime, aliment retiré), avec le motif.
 * @param {Donnees} d
 * @returns {Map<string, string>} identifiant → motif
 */
export function placardExclu(d) {
  const ex = chargerExclusions();
  /** @type {Map<string, string>} */
  const m = new Map();
  if (!exclusionsActives(ex)) return m;
  const garder = filtreExclusions(ex);
  for (const p of d.cuisine.placard) {
    const al = d.parCode.get(p.code);
    if (al && !garder(al)) m.set(p.id, p.nom);
  }
  return m;
}

/** @param {Donnees} d @returns {Resultat} */
function generer(d) {
  const plat = platActuel(d);
  const r = reglagesRecette();
  const exclus = placardExclu(d);
  const placard = new Set([...placardCoche(d)].filter((id) => !exclus.has(id)));
  const cle = JSON.stringify([plat.map((e) => [e.code, e.g, e.nut ?? ""]), r.minutes, r.four, [...placard].sort(), r.personnes]);
  if (memo?.cle !== cle) {
    memo = { cle, res: genererRecettes({ elements: plat, cat: d.cat, parCode: d.parCode, cuisine: d.cuisine, retention: d.retention, achats: d.achats, minutes: r.minutes, placard, four: r.four, personnes: r.personnes }) };
  }
  return memo.res;
}

/** « 25 min », « 1 h 05 ». @param {number} m */
function duree(m) {
  if (m < 60) return `${m}\u202Fmin`;
  const h = Math.floor(m / 60), r = m % 60;
  return `${h}\u202Fh${r ? " " + String(r).padStart(2, "0") : ""}`;
}

/** @param {string} s */
const maj = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** « vitamine A » au milieu d'une phrase, mais « EPA » reste en capitales. @param {string} s */
const minuscule = (s) => (/^\p{Lu}\p{Ll}/u.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);

/**
 * Nom court d'une source pour un lien : jusqu'à l'année (« Okunade et al. 2018 »), sinon jusqu'aux deux-points.
 * @param {string} titre
 */
export function nomCourtSource(titre) {
  const annee = /^([^(:]{3,60}?\b(?:19|20)\d{2})\b/.exec(titre);
  if (annee) return annee[1].replace(/[.,]\s*$/, "");
  const court = titre.split(/ : | \(/)[0];
  return court.length > 60 ? court.slice(0, 57).replace(/\s+\S*$/, "") + "…" : court;
}

/**
 * @param {HTMLElement} el
 * @param {Donnees} d
 * @param {string} [id]
 */
export function afficher(el, d, id) {
  if (id) afficherRecette(el, d, id);
  else afficherChoix(el, d);
}

// ---------------------------------------------------------------------------------------------------------------
// Choix : temps, four, placard, recettes proposées.

/**
 * @param {HTMLElement} el
 * @param {Donnees} d
 */
function afficherChoix(el, d) {
  document.title = "Recette · NutriStrat";
  arreterEcranAllume();
  const plat = platActuel(d);
  if (!plat.length) {
    el.innerHTML = `
      <p class="retour"><a href="#/cuisiner/plat">← Mon plat</a></p>
      <h1 tabindex="-1">Recette</h1>
      ${etapes(3)}
      <section class="carte"><p>Le plat est vide : choisissez d'abord des aliments dans l'explorateur de nutriments.</p>
        <a class="bouton-principal" href="#/cuisiner">Choisir un nutriment</a></section>`;
    return;
  }
  const r = reglagesRecette();
  const coches = placardCoche(d);
  const exclus = placardExclu(d);
  const groupes = /** @type {Map<string, any[]>} */ (new Map());
  for (const p of d.cuisine.placard) groupes.set(p.groupe, [...(groupes.get(p.groupe) ?? []), p]);
  const libelleTemps = (/** @type {number | null} */ m) => (m === null ? "Sans limite" : m === 60 ? "1 h" : `${m} min`);

  el.innerHTML = `
    <p class="retour"><a href="#/cuisiner/plat">← Mon plat</a></p>
    <h1 tabindex="-1">Recette</h1>
    ${etapes(3)}
    <p class="chapeau">L'appli propose des façons de cuisiner votre plat, dans le temps que vous avez, avec ce qu'il y a dans votre placard.</p>
    <fieldset class="segmente">
      <legend>Temps disponible</legend>
      ${TEMPS_PROPOSES.map((m) => `<label><input type="radio" name="temps" value="${m ?? ""}"${m === r.minutes ? " checked" : ""}><span>${libelleTemps(m)}</span></label>`).join("")}
    </fieldset>
    <div id="zone-personnes">${compteurPersonnes(r.personnes)}</div>
    <p class="note">Le plat choisi dans l'explorateur est la part d'une personne : les quantités sont multipliées, les apports restent donnés pour une part.</p>
    <label class="case"><input type="checkbox" id="four"${r.four ? " checked" : ""}><span>J'ai un four</span></label>
    <details class="filtres" id="placard">
      <summary><span>Mon placard : <span id="nb-placard">${[...coches].filter((id) => !exclus.has(id)).length}</span> ingrédients cochés</span></summary>
      <p class="note">Cochez ce que vous avez déjà chez vous. Les recettes n'utiliseront que ça, en plus de votre plat.</p>
      ${[...groupes].map(([g, l]) => `<h3>${echapper(g)}</h3>
        <div class="placard">${l.map((p) => exclus.has(p.id)
          ? `<label class="case exclu"><input type="checkbox" disabled><span>${echapper(p.nom)} <span class="note">(exclu)</span></span></label>`
          : `<label class="case"><input type="checkbox" data-placard="${echapper(p.id)}"${coches.has(p.id) ? " checked" : ""}><span>${echapper(p.nom)}</span></label>`).join("")}</div>`).join("")}
      ${exclus.size ? `<p class="note">Grisés : retirés par <a href="#/exclusions">mes exclusions</a>.</p>` : ""}
      <button type="button" class="bouton-discret" id="placard-base">Revenir au placard de base</button>
    </details>
    <section id="propositions" aria-live="polite"></section>`;

  const zone = /** @type {HTMLElement} */ (el.querySelector("#propositions"));
  const dessiner = () => { zone.innerHTML = propositions(d); };
  dessiner();

  const changer = (/** @type {Partial<import("../../storage/preferences.js").ReglagesRecette>} */ c) => {
    enregistrerReglagesRecette({ ...reglagesRecette(), ...c });
    dessiner();
  };
  const zonePersonnes = /** @type {HTMLElement} */ (el.querySelector("#zone-personnes"));
  const brancher = () => brancherCompteur(zonePersonnes, (n) => { zonePersonnes.innerHTML = compteurPersonnes(n); brancher(); dessiner(); });
  brancher();
  el.querySelectorAll('input[name="temps"]').forEach((x) => x.addEventListener("change", () => {
    const v = /** @type {HTMLInputElement} */ (x).value;
    changer({ minutes: v === "" ? null : Number(v) });
  }));
  el.querySelector("#four")?.addEventListener("change", (ev) => changer({ four: /** @type {HTMLInputElement} */ (ev.target).checked }));
  el.querySelectorAll("[data-placard]").forEach((x) => x.addEventListener("change", () => {
    const ids = [...el.querySelectorAll("[data-placard]")].filter((c) => /** @type {HTMLInputElement} */ (c).checked).map((c) => /** @type {string} */ (/** @type {HTMLElement} */ (c).dataset.placard));
    /** @type {HTMLElement} */ (el.querySelector("#nb-placard")).textContent = String(ids.length);
    // Un ingrédient exclu reste coché en mémoire : il revient si l'exclusion est retirée.
    changer({ placard: [...ids, ...[...coches].filter((id) => exclus.has(id))] });
  }));
  el.querySelector("#placard-base")?.addEventListener("click", () => {
    enregistrerReglagesRecette({ ...reglagesRecette(), placard: null });
    const ouvert = /** @type {HTMLDetailsElement} */ (el.querySelector("#placard")).open;
    afficherChoix(el, d);
    /** @type {HTMLDetailsElement} */ (el.querySelector("#placard")).open = ouvert;
    annoncer("Placard de base remis.");
  });
}

/** @param {Donnees} d @returns {string} HTML */
function propositions(d) {
  const res = generer(d);
  const r = reglagesRecette();
  if (!res.recettes.length) {
    return `<section class="carte"><p>Aucun aliment du plat ne se cuisine : ${res.aCote.length ? `il n'y a que des boissons (${echapper(res.aCote.join(", "))}).` : "ajoutez un légume, une céréale ou une protéine."}</p></section>`;
  }
  const carte = (/** @type {Recette} */ x) => `
    <a class="carte recette-carte" href="#/cuisiner/recette/${encodeURIComponent(x.id)}">
      <span class="recette-titre">${echapper(x.titre)}</span>
      <span class="recette-temps">Environ ${duree(x.total)}, dont ${duree(x.actif)} de travail</span>
      ${x.depasse ? `<span class="badge alerte">${duree(x.depasse)} de plus que le temps choisi</span>` : ""}
    </a>`;
  const aucuneNeTient = r.minutes !== null && res.recettes.every((x) => x.depasse > 0);
  return `
    <h2>${res.recettes.length > 1 ? "Recettes proposées" : "Recette proposée"}</h2>
    ${aucuneNeTient ? `<p class="avertissement">Aucune façon de cuisiner ce plat ne tient en ${r.minutes} min : voici la plus rapide.</p>` : ""}
    ${res.recettes.map(carte).join("")}
    ${res.autres.length ? `<h3>Autres façons de cuisiner ce plat</h3>
      ${res.autres.map(carte).join("")}` : ""}
    ${res.aCote.length ? `<p class="note">À boire ou à manger à côté : ${echapper(res.aCote.join(", "))}.</p>` : ""}
    ${res.ignores.length ? `<p class="note">Pas utilisés dans la recette : ${echapper(res.ignores.join(", "))}.</p>` : ""}
    <p class="note">Temps estimés. Les cuissons suivent les sources citées dans chaque recette ; quand une durée n'a pas de source, elle est marquée « indicatif ». Le temps de préparation (couper, mélanger) est une estimation.</p>`;
}

// ---------------------------------------------------------------------------------------------------------------
// Une recette.

/** Étapes cochées, par recette, le temps de la visite. @type {Map<string, Set<number>>} */
const cochees = new Map();
/** Minuteurs en cours : clé « recette:étape » → heure de fin (ms). @type {Map<string, number>} */
const minuteurs = new Map();
/** @type {number | undefined} */
let horloge;
let ecranVoulu = true;

function arreterEcranAllume() { garderEcranAllume(false); }
window.addEventListener("hashchange", () => { if (!/^#\/cuisiner\/recette\/./.test(location.hash)) arreterEcranAllume(); });

/**
 * @param {HTMLElement} el
 * @param {Donnees} d
 * @param {string} id
 */
function afficherRecette(el, d, id) {
  const res = generer(d);
  const r = [...res.recettes, ...res.autres].find((x) => x.id === id);
  if (!r) {
    el.innerHTML = `
      <p class="retour"><a href="#/cuisiner/recette">← Recettes proposées</a></p>
      <h1 tabindex="-1">Recette</h1>
      <section class="carte"><p>Cette recette n'existe plus : le plat ou les réglages ont changé.</p>
        <a class="bouton-principal" href="#/cuisiner/recette">Voir les recettes proposées</a></section>`;
    return;
  }
  document.title = `${r.titre} · NutriStrat`;
  const reglages = reglagesRecette();
  const faites = cochees.get(r.id) ?? new Set();
  cochees.set(r.id, faites);
  const autres = [...res.recettes, ...res.autres].filter((x) => x.id !== r.id);
  const apports = calculerApports(d, r);

  el.innerHTML = `
    <p class="retour"><a href="#/cuisiner/recette">← Recettes proposées</a></p>
    <h1 tabindex="-1">${echapper(r.titre)}</h1>
    ${etapes(3)}
    <p class="resume">Environ ${duree(r.total)}, dont ${duree(r.actif)} de travail.${r.depasse && reglages.minutes ? ` C'est ${duree(r.depasse)} de plus que les ${reglages.minutes} min choisies.` : ""}</p>
    ${autres.length ? `<p class="autres-facons"><span>Autre façon :</span> ${autres.map((x) => `<a class="puce" href="#/cuisiner/recette/${encodeURIComponent(x.id)}">${echapper(x.formatNom)}</a>`).join(" ")}</p>` : ""}
    ${peutGarderEcranAllume() ? `<label class="case"><input type="checkbox" id="ecran"${ecranVoulu ? " checked" : ""}><span>Garder l'écran allumé pendant la recette</span></label>` : ""}
    ${avertissementExclus(d, r.ingredients)}
    ${r.avertissements.map((a) => `<p class="avertissement">${echapper(a)}</p>`).join("")}
    ${sectionFormule(d, r, apports)}
    <h2>Étapes</h2>
    <ol class="etapes-recette">${r.etapes.map((et, k) => `
      <li>
        <label class="case-courses">
          <input type="checkbox" data-etape="${k}"${faites.has(k) ? " checked" : ""}>
          <span><span class="etape-temps">${et.debut === 0 ? "Au début" : `À ${duree(et.debut)}`}</span>${echapper(et.texte)}${et.note ? `<span class="note bloc">${echapper(et.note)}</span>` : ""}</span>
        </label>
        <div class="etape-outils">
          ${et.minutes ? `<button type="button" class="bouton-discret minuteur" data-minuteur="${k}" data-minutes="${et.minutes[1]}"></button>` : ""}
          ${et.source ? `<span class="note">Source : ${lienSource(d, et.source, nomCourtSource(d.sources[et.source]?.titre ?? ""))}</span>` : ""}
        </div>
      </li>`).join("")}
    </ol>
    <p class="resume" id="avancement" role="status"></p>
    ${sectionApports(d, r, apports)}
    <section class="carte">
      <h2>Pourquoi cette recette</h2>
      ${blocExplications(d, "Goût", r.gout)}
      ${blocExplications(d, "Nutriments", r.nutriments)}
      ${blocExplications(d, "Sécurité", r.securite)}
    </section>
    <div class="actions-courses">
      <button type="button" class="bouton-principal" id="partager">${peutPartager() ? "Partager la recette" : "Copier la recette"}</button>
    </div>
    <p class="note">Temps de cuisson : d'après les sources citées à chaque étape ; « indicatif » quand aucune source ne le donne. Pertes à la cuisson : table de rétention de l'USDA (département de l'Agriculture des États-Unis, 2007), appliquée seulement aux aliments que la recette fait cuire ; un aliment que Ciqual décrit déjà cuit ne perd rien de plus.</p>`;

  // Nombre de personnes : la recette est recalculée, la page garde sa position.
  brancherCompteur(el, () => { const y = window.scrollY; afficherRecette(el, d, id); window.scrollTo(0, y); });

  // Écran allumé.
  const caseEcran = /** @type {HTMLInputElement | null} */ (el.querySelector("#ecran"));
  if (caseEcran) {
    garderEcranAllume(ecranVoulu).then((ok) => { if (ecranVoulu && !ok) caseEcran.checked = false; });
    caseEcran.addEventListener("change", async () => {
      ecranVoulu = caseEcran.checked;
      const ok = await garderEcranAllume(ecranVoulu);
      if (ecranVoulu && !ok) { caseEcran.checked = false; annoncer("Ce téléphone n'a pas permis de garder l'écran allumé."); }
    });
  }

  // Étapes cochées.
  const avancement = /** @type {HTMLElement} */ (el.querySelector("#avancement"));
  const compter = () => {
    const n = faites.size;
    avancement.textContent = n === 0 ? "" : n === r.etapes.length ? "Toutes les étapes sont faites. Bon appétit !" : `${n} étape${n > 1 ? "s" : ""} sur ${r.etapes.length}.`;
  };
  el.querySelectorAll("[data-etape]").forEach((x) => x.addEventListener("change", () => {
    const c = /** @type {HTMLInputElement} */ (x);
    const k = Number(c.dataset.etape);
    if (c.checked) faites.add(k); else faites.delete(k);
    compter();
  }));
  compter();

  // Minuteurs.
  el.querySelectorAll("[data-minuteur]").forEach((b) => b.addEventListener("click", () => {
    const bouton = /** @type {HTMLElement} */ (b);
    const cle = `${r.id}:${bouton.dataset.minuteur}`;
    if (minuteurs.has(cle)) minuteurs.delete(cle);
    else minuteurs.set(cle, Date.now() + Number(bouton.dataset.minutes) * 60000);
    rafraichirMinuteurs(el, r);
  }));
  rafraichirMinuteurs(el, r);

  el.querySelector("#partager")?.addEventListener("click", async () => {
    const texte = texteRecette(r);
    const s = await partagerTexte(r.titre, texte);
    if (s === "copie") annoncer("Recette copiée : vous pouvez la coller dans un message ou une note.");
    else if (s === "echec") annoncer((await copierTexte(texte)) === "copie" ? "Recette copiée." : "Impossible de copier sur cet appareil.");
  });
}

/** Met à jour les boutons de minuteur ; l'horloge tourne tant qu'un minuteur est en cours. @param {HTMLElement} el @param {Recette} r */
function rafraichirMinuteurs(el, r) {
  const maintenant = Date.now();
  el.querySelectorAll("[data-minuteur]").forEach((b) => {
    const bouton = /** @type {HTMLElement} */ (b);
    const cle = `${r.id}:${bouton.dataset.minuteur}`;
    const fin = minuteurs.get(cle);
    if (fin === undefined) { bouton.textContent = `Minuteur ${bouton.dataset.minutes} min`; bouton.removeAttribute("aria-pressed"); return; }
    const reste = Math.max(0, Math.round((fin - maintenant) / 1000));
    if (reste === 0) {
      minuteurs.delete(cle);
      bouton.textContent = `Minuteur ${bouton.dataset.minutes} min`;
      bouton.removeAttribute("aria-pressed");
      vibrer([300, 150, 300, 150, 300]);
      annoncer(`Minuteur terminé : étape ${Number(bouton.dataset.minuteur) + 1}.`);
      return;
    }
    bouton.setAttribute("aria-pressed", "true");
    bouton.textContent = `${Math.floor(reste / 60)}:${String(reste % 60).padStart(2, "0")} · arrêter`;
  });
  clearInterval(horloge);
  if ([...minuteurs.keys()].some((k) => k.startsWith(r.id + ":")) && el.isConnected)
    horloge = window.setInterval(() => {
      if (!el.querySelector("[data-minuteur]")) { clearInterval(horloge); return; }
      rafraichirMinuteurs(el, r);
    }, 1000);
}

/** @param {Donnees} d @param {string} titre @param {import("../../engine/recette.js").Explication[]} l */
function blocExplications(d, titre, l) {
  if (!l.length) return "";
  return `<h3>${titre}</h3><ul class="explications">${l.map((x) => `<li>${echapper(x.texte)}${x.source ? ` <span class="note">(${lienSource(d, x.source, "source")})</span>` : ""}</li>`).join("")}</ul>`;
}

/** Ce que fait chaque ingrédient du placard dans la recette. */
const ROLES_PLACARD = /** @type {Record<string, string>} */ ({
  gras: "Matière grasse : cuisson et sauce",
  ail: "Goût",
  base: "Base aromatique : goût",
  cuisson: "Épice : goût",
  umami: "Umami : donne de la profondeur, permet de saler moins",
  acide: "Acidité en finition : relève le goût, permet de saler moins",
  moutarde: "Lie l'huile et l'acide de la sauce",
  finition: "Herbe fraîche : arôme",
  croquant: "Croquant : texture",
  poivre: "Goût",
  sel: "Sel, à ajuster après avoir goûté",
});
/** Rôle d'un aliment du plat choisi sans nutriment précis. */
const ROLES_PLAT = /** @type {Record<string, string>} */ ({
  legume: "Légume", feculent: "Féculent", legumineuse: "Légumineuse", proteine: "Protéine", fruit: "Fruit",
  laitier: "Laitier", oleagineux: "Fruit à coque ou graine", graisse: "Matière grasse", aromate: "Aromate", sucre: "Touche sucrée",
});

/**
 * Les apports de la recette pour les nutriments suivis, calculés une fois par affichage.
 * @param {Donnees} d
 * @param {Recette} r
 * @returns {Map<string, import("../../engine/recette.js").Apport>}
 */
function calculerApports(d, r) {
  const m = new Map();
  for (const id of nutrimentsSuivis(platActuel(d))) if (d.nutriments.nutriments[id]) m.set(id, apport(r, d.cat, d.parCode, d.retention, id));
  return m;
}

/**
 * La formule : un tableau ingrédient, quantité (au gramme près, avec la mesure en cuillères ou en pièces), rôle.
 * @param {Donnees} d
 * @param {Recette} r
 * @param {Map<string, import("../../engine/recette.js").Apport>} apports
 * @returns {string} HTML
 */
function sectionFormule(d, r, apports) {
  const defs = d.nutriments.nutriments;
  const nut = new Map(platActuel(d).map((e) => [e.code, e.nut]));
  // Pour chaque ingrédient : les nutriments suivis dont il est une source principale, avec sa part.
  /** @type {Map<string, string[]>} */
  const apporte = new Map();
  for (const [id, a] of apports) {
    for (const s of principalesSources(a)) apporte.set(s.nom, [...(apporte.get(s.nom) ?? []), `${minuscule(defs[id].nom)} (${Math.round(s.part * 100)}\u202F%)`]);
  }
  const ligne = (/** @type {import("../../engine/recette.js").Ingredient} */ i) => {
    let detail = "";
    if (i.quantite) detail = /^\d+(?:,\d+)? g\b/.test(i.quantite) ? i.quantite.replace(/^\d+(?:,\d+)? g,? ?/, "") : i.quantite;
    const achat = i.achat ? i.achat.replace(/^≈ /, "environ ") + (/sec$/.test(i.achat) ? " (à peser avant cuisson)" : "") : "";
    const choisi = i.origine === "plat" ? nut.get(i.code) : undefined;
    const role = i.origine === "plat"
      ? (choisi && defs[choisi] ? `Choisi pour : ${minuscule(defs[choisi].nom)}` : ROLES_PLAT[i.t.role] ?? "Ingrédient du plat")
      : ROLES_PLACARD[i.usage ?? ""] ?? "Assaisonnement";
    const sources = apporte.get(i.nom);
    return `<tr>
      <th scope="row">${echapper(maj(i.nom))}</th>
      <td><strong>${masse(i.g)}</strong>${detail ? `<span class="note bloc">${echapper(detail)}</span>` : ""}${achat ? `<span class="note bloc">${echapper(achat)}</span>` : ""}</td>
      <td>${echapper(role)}${sources ? `<span class="note bloc">Apporte : ${echapper(sources.join(", "))}</span>` : ""}</td>
    </tr>`;
  };
  const duPlat = r.ingredients.filter((i) => i.origine === "plat");
  const duPlacard = r.ingredients.filter((i) => i.origine !== "plat");
  return `<section class="carte">
      <h2>Formule</h2>
      ${compteurPersonnes(r.personnes)}
      <table class="formule">
        <thead><tr><th scope="col">Ingrédient</th><th scope="col">Quantité</th><th scope="col">Rôle</th></tr></thead>
        <tbody>${duPlat.map(ligne).join("")}
          ${duPlacard.length ? `<tr class="separateur"><th colspan="3" scope="colgroup">Du placard</th></tr>${duPlacard.map(ligne).join("")}` : ""}
        </tbody>
      </table>
      <p class="note">Quantités pour ${textePersonnes(r.personnes)}, à peser dans l'état indiqué par le nom (cru, cuit ou sec). Entre parenthèses après un nutriment : la part que l'ingrédient en apporte dans le plat, après cuisson.</p>
    </section>`;
}

/**
 * Les aliments qui apportent le plus de ce nutriment par portion, hors plat, exclusions respectées, sans dépasser
 * une limite de sécurité, et de trois groupes d'aliments différents (viandes, légumes, fruits à coque…).
 * @param {Donnees} d
 * @param {Recette} r
 * @param {string} id
 * @returns {import("../../engine/classement.js").Ligne[]}
 */
export function pourCompleter(d, r, id) {
  const dansPlat = new Set(r.ingredients.map((i) => i.code));
  const c = classer(d.cat, id, { base: "portion", garder: filtreExclusions(chargerExclusions()) });
  const groupes = new Set();
  /** @type {Set<string>} */
  const motsPris = new Set();
  /** @type {import("../../engine/classement.js").Ligne[]} */
  const l = [];
  for (const x of c.mesures) {
    if (dansPlat.has(x.aliment.code) || x.depasseLimite || x.aliment.petiteQuantite || groupes.has(x.aliment.groupe)) continue;
    // Pas deux fois le même aliment sous deux formes (« cerise acérola » et « jus d'acérola »).
    const mots = motsDistinctifs(x.aliment.nom);
    if (mots.some((m) => motsPris.has(m))) continue;
    groupes.add(x.aliment.groupe);
    for (const m of mots) motsPris.add(m);
    l.push(x);
    if (l.length === 3) break;
  }
  return l;
}

/** Mots qui disent ce qu'est l'aliment, sans les mots de préparation. */
const MOTS_GENERIQUES = new Set(["chair", "peau", "noyau", "pepins", "crue", "cruee", "cuite", "cuits", "fraiche", "frais", "sans", "avec", "precision",
  "prelevee", "prelevees", "prelevement", "martinique", "guadeloupe", "reunion", "antilles", "appertise", "appertisee", "egoutte", "egouttee",
  "surgele", "surgelee", "bouilli", "bouillie", "l'eau", "seche", "sechee", "deshydrate", "deshydratee", "nature", "preemballe", "preemballee",
  "moyen", "aliment", "entier", "entiere", "grille", "grillee", "salee", "salees", "ajoute", "ajoutee", "sucre", "sucree", "poele", "poelee"]);
/** @param {string} nom */
function motsDistinctifs(nom) {
  return normaliser(nom).replace(/^(jus|puree|compote|confiture|nectar|soupe|veloute|creme) d[eu']s?\s?/, "").split(/[^a-z]+/)
    .filter((m) => m.length >= 5 && !MOTS_GENERIQUES.has(m));
}

/**
 * Ce que le plat apporte après cuisson, pour les nutriments choisis dans l'explorateur : par part, avec les
 * ingrédients qui l'apportent, la marge face à la limite de sécurité, et quoi manger d'autre dans la journée.
 * @param {Donnees} d
 * @param {Recette} r
 * @param {Map<string, import("../../engine/recette.js").Apport>} apports
 * @returns {string} HTML
 */
function sectionApports(d, r, apports) {
  if (!apports.size) return "";
  const defs = d.nutriments.nutriments;
  const P = r.personnes;
  /** @type {string[]} */
  const manques = [];
  const lignes = [...apports].map(([id, a]) => {
    const def = defs[id];
    const unite = echapper(def.unite);
    const ref = reference(def);
    if (a.avant === 0 && a.inconnus) return `<div class="apport"><div class="ligne-haut"><span class="ligne-nom">${echapper(def.nom)}</span><span class="ligne-qte"><strong class="inconnu">inconnu</strong></span></div></div>`;
    const auMoins = a.inconnus ? "au moins " : "";
    /** @type {string[]} */
    const notes = [];
    let valeur = a.apres;
    if (a.methode === "stable") notes.push("La cuisson ne le détruit pas : seul le poids des aliments change (l'eau).");
    else if (a.methode === "aucune") notes.push("Rien n'est chauffé : pas de perte.");
    else if (a.chiffre) {
      const perte = a.avant > 0 ? Math.round((1 - a.apres / a.avant) * 100) : 0;
      notes.push(`${perte > 0 ? `Environ ${perte} % perdus à la cuisson` : "Pas de perte notable à la cuisson"} (${nombre(a.avant)} ${unite} avant), d'après la table de rétention de l'USDA (département de l'Agriculture des États-Unis) (${lienSource(d, "usda-r6", "source")}).`);
      if (a.estimationBasse) notes.push("Velouté : compté comme un légume bouilli et égoutté. Une partie de ce qui passe dans l'eau est mangée avec la soupe : le vrai chiffre est sans doute un peu plus haut.");
    } else {
      valeur = a.avant;
      notes.push(`Chiffre avant cuisson : aucune table ne mesure la perte de ce nutriment à la cuisson${a.sansFacteur.length ? ` pour ${echapper(a.sansFacteur.join(", "))}` : ""}. Le vrai chiffre est sans doute un peu plus bas.`);
    }
    if (a.inconnus) notes.push(`Teneur inconnue pour ${a.inconnus} ingrédient${a.inconnus > 1 ? "s" : ""} : le vrai total est au moins celui-ci.`);
    // Qui l'apporte.
    const sources = principalesSources(a);
    if (sources.length) notes.push(`Surtout apporté par : ${echapper(sources.map((x) => `${x.nom} (${Math.round(x.part * 100)}\u202F%)`).join(", "))}.`);
    // Marge face à la limite de sécurité : total avant cuisson, teneurs mesurées seulement (la cuisson ne fait que baisser).
    if (def.limite && !def.limiter) {
      const lim = def.limite;
      const t = total(d.cat, r.ingredients.map((i) => ({ code: i.code, g: i.g / P })), d.parCode, id, lim.col);
      const pcLim = (t.n / lim.valeur) * 100;
      const debut = `Limite de sécurité : ${valeurCiqual(lim.valeur)} ${unite} par jour${lim.detail ? `, ${echapper(lim.detail)}` : ""}.`;
      const fin = ` <span class="note">Source : ${lienSource(d, lim.source, nomSource(d, lim.source))}</span>`;
      if (t.n === 0) notes.push(`${debut} Ce plat n'en apporte pas : rien à surveiller.${fin}`);
      else if (pcLim > 100) notes.push(`<strong>${debut} Une part en apporte ${nombre(t.n)} ${unite}, soit plus que la limite d'une journée.</strong>${fin}`);
      else notes.push(`${debut} Une part en apporte au plus ${nombre(t.n)} ${unite}, soit ${pourcent(pcLim)} de la limite${pcLim < 50 ? " : la marge est large" : ""}.${fin}`);
    }
    const pc = ref && valeur > 0 ? (valeur / ref.valeur) * 100 : null;
    if (ref?.sorte === "repere" && (pc === null || pc < 100)) manques.push(id);
    return `<div class="apport">
      <div class="ligne-haut"><a class="ligne-nom" href="#/cuisiner/n/${encodeURIComponent(id)}">${echapper(def.nom)}</a>
        <span class="ligne-qte"><strong>${auMoins}${nombre(valeur)} ${unite}</strong>${pc !== null ? `<span class="ligne-pc">${pourcent(pc)} ${ref?.sorte === "limite" ? "de la limite" : "du repère"} par jour</span>` : ""}</span></div>
      ${pc !== null ? `<span class="barre${ref?.sorte === "limite" ? " barre-limite" : ""}" aria-hidden="true"><span style="width:${Math.min(100, pc).toFixed(1)}%"></span></span>` : ""}
      ${notes.map((n) => `<p class="note">${n}</p>`).join("")}
    </div>`;
  }).join("");

  // Ce qui reste sous le repère : quoi manger d'autre dans la journée.
  const completer = manques.map((id) => {
    const def = defs[id];
    const l = pourCompleter(d, r, id);
    if (!l.length) return "";
    return `<li><strong>${echapper(def.nom)}</strong> : ${echapper(l.map((x) => `${x.aliment.nom} (${masse(/** @type {number} */ (x.masse))} : ${nombre(/** @type {number} */ (x.quantite))} ${def.unite})`).join(" ; "))}. <a href="#/cuisiner/n/${encodeURIComponent(id)}">Tout le classement</a></li>`;
  }).filter(Boolean);

  return `<section class="carte"><h2>Ce que le plat apporte, une fois cuisiné</h2>
    <p class="note">Pour une part${P > 1 ? ` (le plat est pour ${textePersonnes(P)})` : ""}.</p>
    ${lignes}
    <p class="note">Avec les ingrédients du placard (huile, citron, herbes…). Une pincée d'épice ou d'herbe dont la teneur est inconnue n'est pas comptée. Pas de chiffre pour 100 g : le poids final dépend de l'eau perdue à la cuisson, que l'appli ne connaît pas.</p>
    ${completer.length ? `<h3>Pour compléter dans la journée</h3>
      <p class="note">Les repères sont pour la journée entière : un seul repas n'a pas à tout couvrir. Aliments qui en apportent le plus par portion, hors de ce plat${exclusionsActives(chargerExclusions()) ? ", sans vos exclusions" : ""} :</p>
      <ul class="explications">${completer.join("")}</ul>` : ""}
  </section>`;
}

/** Nom court d'une source pour un lien (« EFSA 2024 »), ou « source ». @param {Donnees} d @param {string} id */
function nomSource(d, id) {
  const t = d.sources[id]?.titre;
  return t ? nomCourtSource(t) : "source";
}

/**
 * La recette en texte simple, pour la partager ou la garder dans une note.
 * @param {Recette} r
 * @returns {string}
 */
export function texteRecette(r) {
  const fine = (/** @type {string} */ s) => s.replace(/\u202F/g, " ");
  const l = [r.titre, `Environ ${fine(duree(r.total))}, dont ${fine(duree(r.actif))} de travail. Pour ${textePersonnes(r.personnes)}.`, "", "Ingrédients"];
  for (const i of r.ingredients) {
    const mesure = i.quantite && !/^\d+(?:,\d+)? g\b/.test(i.quantite) ? ` (${i.quantite})` : "";
    l.push(`- ${maj(i.nom)} : ${fine(masse(i.g))}${mesure}${i.achat ? ` (${i.achat.replace(/^≈ /, "environ ")})` : ""}`);
  }
  l.push("", "Étapes");
  r.etapes.forEach((et, k) => l.push(`${k + 1}. ${et.texte}`));
  if (r.avertissements.length) l.push("", ...r.avertissements);
  l.push("", "Recette générée par NutriStrat");
  return l.join("\n");
}
