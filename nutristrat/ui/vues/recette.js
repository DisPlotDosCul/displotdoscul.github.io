// @ts-check
// Étape 3 : la recette. L'appli propose des façons de cuisiner le plat (bol, poêlée, plaque au four, velouté,
// salade, bol sucré), dans le temps choisi et avec ce qu'il y a dans le placard, puis affiche la recette choisie :
// ingrédients, étapes à cocher avec minuteurs, ce que le plat apporte après cuisson, et pourquoi chaque geste.
//   #/cuisiner/recette        temps, four, placard et recettes proposées
//   #/cuisiner/recette/<id>   une recette (id = format-modèle, recalculée à partir du plat et des réglages)
import { genererRecettes, apport, TEMPS_PROPOSES } from "../../engine/recette.js";
import { nutrimentsSuivis } from "../../engine/plat.js";
import { reference } from "../../engine/classement.js";
import { nombre, pourcent, masse } from "../../engine/affichage.js";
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

/** @param {Donnees} d @returns {Resultat} */
function generer(d) {
  const plat = platActuel(d);
  const r = reglagesRecette();
  const placard = placardCoche(d);
  const cle = JSON.stringify([plat.map((e) => [e.code, e.g, e.nut ?? ""]), r.minutes, r.four, [...placard].sort()]);
  if (memo?.cle !== cle) {
    memo = { cle, res: genererRecettes({ elements: plat, cat: d.cat, parCode: d.parCode, cuisine: d.cuisine, retention: d.retention, achats: d.achats, minutes: r.minutes, placard, four: r.four }) };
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
    <label class="case"><input type="checkbox" id="four"${r.four ? " checked" : ""}><span>J'ai un four</span></label>
    <details class="filtres" id="placard">
      <summary><span>Mon placard : <span id="nb-placard">${coches.size}</span> ingrédients cochés</span></summary>
      <p class="note">Cochez ce que vous avez déjà chez vous. Les recettes n'utiliseront que ça, en plus de votre plat.</p>
      ${[...groupes].map(([g, l]) => `<h3>${echapper(g)}</h3>
        <div class="placard">${l.map((p) => `<label class="case"><input type="checkbox" data-placard="${echapper(p.id)}"${coches.has(p.id) ? " checked" : ""}><span>${echapper(p.nom)}</span></label>`).join("")}</div>`).join("")}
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
  el.querySelectorAll('input[name="temps"]').forEach((x) => x.addEventListener("change", () => {
    const v = /** @type {HTMLInputElement} */ (x).value;
    changer({ minutes: v === "" ? null : Number(v) });
  }));
  el.querySelector("#four")?.addEventListener("change", (ev) => changer({ four: /** @type {HTMLInputElement} */ (ev.target).checked }));
  el.querySelectorAll("[data-placard]").forEach((x) => x.addEventListener("change", () => {
    const ids = [...el.querySelectorAll("[data-placard]")].filter((c) => /** @type {HTMLInputElement} */ (c).checked).map((c) => /** @type {string} */ (/** @type {HTMLElement} */ (c).dataset.placard));
    /** @type {HTMLElement} */ (el.querySelector("#nb-placard")).textContent = String(ids.length);
    changer({ placard: ids });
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
    ${res.autres.length ? `<h3>Autres façons</h3>
      <ul class="puces">${res.autres.map((x) => `<li><a class="puce" href="#/cuisiner/recette/${encodeURIComponent(x.id)}">${echapper(x.formatNom)}${x.modeleNom ? " " + echapper(x.modeleNom) : ""}<span class="puce-note">${duree(x.total)}</span></a></li>`).join("")}</ul>` : ""}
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
  const duPlat = r.ingredients.filter((i) => i.origine === "plat");
  const duPlacard = r.ingredients.filter((i) => i.origine !== "plat");
  // « ½ oignon » se lit seul ; sinon le nom puis la quantité (« Chou kale 150 g »).
  const ligneIngredient = (/** @type {import("../../engine/recette.js").Ingredient} */ i) =>
    `<li>${i.quantite && i.quantite.toLowerCase().includes(i.nom.toLowerCase()) ? `<strong>${echapper(maj(i.quantite))}</strong>` : `<span>${echapper(maj(i.nom))}</span> <strong>${echapper(i.quantite ?? masse(i.g))}</strong>`}${i.achat ? `<span class="note bloc">${echapper(i.achat.replace(/^≈ /, "environ ") + (/sec$/.test(i.achat) ? " (à peser avant cuisson)" : ""))}</span>` : ""}</li>`;

  el.innerHTML = `
    <p class="retour"><a href="#/cuisiner/recette">← Recettes proposées</a></p>
    <h1 tabindex="-1">${echapper(r.titre)}</h1>
    ${etapes(3)}
    <p class="resume">Environ ${duree(r.total)}, dont ${duree(r.actif)} de travail.${r.depasse && reglages.minutes ? ` C'est ${duree(r.depasse)} de plus que les ${reglages.minutes} min choisies.` : ""}</p>
    ${peutGarderEcranAllume() ? `<label class="case"><input type="checkbox" id="ecran"${ecranVoulu ? " checked" : ""}><span>Garder l'écran allumé pendant la recette</span></label>` : ""}
    ${r.avertissements.map((a) => `<p class="avertissement">${echapper(a)}</p>`).join("")}
    <section class="carte">
      <h2>Ingrédients <span class="note">pour 1 personne</span></h2>
      <ul class="ingredients">${duPlat.map(ligneIngredient).join("")}</ul>
      ${duPlacard.length ? `<h3>Du placard</h3><ul class="ingredients">${duPlacard.map(ligneIngredient).join("")}</ul>` : ""}
    </section>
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
    ${sectionApports(d, r)}
    <section class="carte">
      <h2>Pourquoi cette recette</h2>
      ${blocExplications(d, "Goût", r.gout)}
      ${blocExplications(d, "Nutriments", r.nutriments)}
      ${blocExplications(d, "Sécurité", r.securite)}
    </section>
    <div class="actions-courses">
      <button type="button" class="bouton-principal" id="partager">${peutPartager() ? "Partager la recette" : "Copier la recette"}</button>
    </div>
    <p class="note">Temps de cuisson : d'après les sources citées à chaque étape ; « indicatif » quand aucune source ne le donne. Pertes à la cuisson : table de rétention de l'USDA (2007), appliquée seulement aux aliments que la recette fait cuire ; un aliment que Ciqual décrit déjà cuit ne perd rien de plus.</p>`;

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

/**
 * Ce que le plat apporte après cuisson, pour les nutriments choisis dans l'explorateur.
 * @param {Donnees} d
 * @param {Recette} r
 * @returns {string} HTML
 */
function sectionApports(d, r) {
  const suivis = nutrimentsSuivis(platActuel(d));
  if (!suivis.length) return "";
  const defs = d.nutriments.nutriments;
  const lignes = suivis.map((id) => {
    const def = defs[id];
    if (!def) return "";
    const a = apport(r, d.cat, d.parCode, d.retention, id);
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
      notes.push(`${perte > 0 ? `Environ ${perte} % perdus à la cuisson` : "Pas de perte notable à la cuisson"} (${nombre(a.avant)} ${unite} avant), d'après la table de rétention de l'USDA (${lienSource(d, "usda-r6", "source")}).`);
      if (a.estimationBasse) notes.push("Velouté : compté comme un légume bouilli et égoutté. Une partie de ce qui passe dans l'eau est mangée avec la soupe : le vrai chiffre est sans doute un peu plus haut.");
    } else {
      valeur = a.avant;
      notes.push(`Chiffre avant cuisson : aucune table ne mesure la perte de ce nutriment à la cuisson${a.sansFacteur.length ? ` pour ${echapper(a.sansFacteur.join(", "))}` : ""}. Le vrai chiffre est sans doute un peu plus bas.`);
    }
    if (a.inconnus) notes.push(`Teneur inconnue pour ${a.inconnus} ingrédient${a.inconnus > 1 ? "s" : ""} : le vrai total est au moins celui-ci.`);
    const pc = ref && valeur > 0 ? (valeur / ref.valeur) * 100 : null;
    return `<div class="apport">
      <div class="ligne-haut"><a class="ligne-nom" href="#/cuisiner/n/${encodeURIComponent(id)}">${echapper(def.nom)}</a>
        <span class="ligne-qte"><strong>${auMoins}${nombre(valeur)} ${unite}</strong>${pc !== null ? `<span class="ligne-pc">${pourcent(pc)} ${ref?.sorte === "limite" ? "de la limite" : "du repère"} par jour</span>` : ""}</span></div>
      ${pc !== null ? `<span class="barre${ref?.sorte === "limite" ? " barre-limite" : ""}" aria-hidden="true"><span style="width:${Math.min(100, pc).toFixed(1)}%"></span></span>` : ""}
      ${notes.map((n) => `<p class="note">${n}</p>`).join("")}
    </div>`;
  }).join("");
  return `<section class="carte"><h2>Ce que le plat apporte, une fois cuisiné</h2>${lignes}
    <p class="note">Avec les ingrédients du placard (huile, citron, herbes…). Une pincée d'épice ou d'herbe dont la teneur est inconnue n'est pas comptée.</p></section>`;
}

/**
 * La recette en texte simple, pour la partager ou la garder dans une note.
 * @param {Recette} r
 * @returns {string}
 */
export function texteRecette(r) {
  const fine = (/** @type {string} */ s) => s.replace(/\u202F/g, " ");
  const l = [r.titre, `Environ ${fine(duree(r.total))}, dont ${fine(duree(r.actif))} de travail. Pour 1 personne.`, "", "Ingrédients"];
  for (const i of r.ingredients) l.push(`- ${maj(i.nom)} : ${fine(i.quantite ?? masse(i.g))}${i.achat ? ` (${i.achat.replace(/^≈ /, "environ ")})` : ""}`);
  l.push("", "Étapes");
  r.etapes.forEach((et, k) => l.push(`${k + 1}. ${et.texte}`));
  if (r.avertissements.length) l.push("", ...r.avertissements);
  l.push("", "Recette générée par NutriStrat");
  return l.join("\n");
}
