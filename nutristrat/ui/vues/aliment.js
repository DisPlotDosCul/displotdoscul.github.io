// @ts-check
// Fiche d'un aliment : tous ses nutriments pour la quantité choisie, avec le repère, la fiabilité,
// les messages de biodisponibilité et les consignes de préparation.
import { allergenesDe, motifExclusion, ALLERGENES } from "../../engine/exclusions.js";
import { chargerExclusions, retirerAliment } from "../../storage/exclusions.js";
import { teneur } from "../../engine/aliments.js";
import { reference, niveau, depasseLimite } from "../../engine/classement.js";
import { nombre, pourcent, masse, valeurCiqual } from "../../engine/affichage.js";
import { messages, consignes } from "../../engine/biodispo.js";
import { echapper, etapes, annoncer, rafraichirEtapes } from "../html.js";
import { elementDuPlat, mettreDansLePlat, retirerDuPlat } from "../plat-etat.js";
import { lienSource, phraseReference, badges, STATUT_PORTION } from "./nutriment.js";

/** @typedef {import("../donnees.js").Donnees} Donnees */
/** @typedef {import("../../engine/aliments.js").Aliment} Aliment */

const ORIGINE = Object.freeze({ vegetale: "origine végétale", animale: "origine animale", autre: "" });

/** Quantité choisie pour chaque aliment, le temps de la visite. @type {Map<number, number>} */
const quantites = new Map();

/**
 * Lit une quantité tapée (« 80 », « 12,5 »). NaN si ce n'est pas un nombre de grammes raisonnable.
 * @param {string} s
 */
function lireGrammes(s) {
  const t = s.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(t)) return NaN;
  const g = Number(t);
  return g > 0 && g <= 5000 ? g : NaN;
}

/**
 * Texte d'une teneur ramenée à une quantité d'aliment.
 * @param {import("../../engine/aliments.js").Teneur} t
 * @param {number} g
 * @param {string} unite
 */
function texteQuantite(t, g, unite) {
  if (t.type === "inconnu") return `<span class="inconnu">inconnu</span>`;
  if (t.type === "traces") return "traces";
  const q = (t.n * g) / 100;
  if (t.type === "max") return `moins de ${nombre(q)} ${echapper(unite)}`;
  return `${nombre(q)} ${echapper(unite)}`;
}

/**
 * @param {HTMLElement} el
 * @param {Donnees} d
 * @param {number} code
 * @param {string | undefined} idNutriment
 */
export function afficher(el, d, code, idNutriment) {
  const al = d.cat.aliments.find((a) => a.code === code);
  const defs = d.nutriments.nutriments;
  const nut = idNutriment && idNutriment in defs ? idNutriment : undefined;
  const retour = nut
    ? `<a href="#/cuisiner/n/${encodeURIComponent(nut)}">← ${echapper(defs[nut].nom)}</a>`
    : `<a href="#/cuisiner">← Tous les nutriments</a>`;
  if (!al) {
    el.innerHTML = `<p class="retour">${retour}</p><h1 tabindex="-1">Aliment introuvable</h1><p>Cet aliment n'est pas dans la table.</p>`;
    return;
  }
  const p = al.portion;
  const sourcePortion = p.source ? ` Source : ${lienSource(d, p.source)}.` : p.statut === "provisoire" ? " Aucune source pour l'instant." : "";
  const groupe = d.familles.groupes[al.groupe];
  const consigne = consignes(d.biodispo, al);
  const depart = elementDuPlat(d, code)?.g ?? quantites.get(code) ?? p.g;

  el.innerHTML = `
    <p class="retour">${retour}</p>
    <h1 tabindex="-1">${echapper(al.nom)}</h1>
    ${etapes(1)}
    <p class="note">${echapper(groupe)}${ORIGINE[al.origine] ? ", " + ORIGINE[al.origine] : ""}${al.aCuire ? ", avant préparation" : ""}${al.petiteQuantite ? ", mangé en petite quantité" : ""}.</p>
    ${consigne.map((m) => `<p class="avertissement"><strong>Sécurité :</strong> ${echapper(m.message)} <span class="note">(${echapper(m.solidite)}, ${lienSource(d, m.source, "source")})</span></p>`).join("")}
    <section class="carte">
      <div class="champ">
        <label for="qte">Quantité (g)</label>
        <span class="aide" id="qte-aide">Portion habituelle : ${masse(p.g)}${p.mesure ? " (" + echapper(p.mesure) + ")" : ""}, ${STATUT_PORTION[p.statut]}.${p.detail ? " " + echapper(p.detail) + "." : ""}${sourcePortion}</span>
        <input id="qte" inputmode="decimal" autocomplete="off" aria-describedby="qte-aide qte-erreur" value="${valeurCiqual(depart)}">
        <span class="aide" id="qte-erreur" role="status"></span>
      </div>
      <div class="raccourcis">
        <button type="button" class="puce" data-g="${p.g}">Portion (${masse(p.g)})</button>
        <button type="button" class="puce" data-g="100">100 g</button>
      </div>
      <div class="actions-plat" id="actions-plat"></div>
    </section>
    <div id="exclusion-aliment">${blocExclusion(al)}</div>
    <div id="focus-nutriment"></div>
    <div id="tableau"></div>
    <p class="note">Teneurs : ${lienSource(d, "ciqual-2025", "table Ciqual 2025")} de l'ANSES (Agence nationale de sécurité sanitaire de l'alimentation, de l'environnement et du travail), aliment n° ${al.code}, pour 100 g de partie comestible, ramenées à la quantité choisie. Aliments cuits sans sel ni matière grasse ajoutés.</p>`;
  document.title = al.nom + " · NutriStrat";

  const zoneExclusion = /** @type {HTMLElement} */ (el.querySelector("#exclusion-aliment"));
  const brancherExclusion = () => zoneExclusion.querySelector("#retirer-aliment")?.addEventListener("click", () => {
    const retire = !chargerExclusions().aliments.has(al.code);
    retirerAliment(al.code, retire);
    zoneExclusion.innerHTML = blocExclusion(al);
    brancherExclusion();
    annoncer(retire ? "Aliment retiré : il ne sera plus proposé." : "Aliment remis.");
  });
  brancherExclusion();

  const champ = /** @type {HTMLInputElement} */ (el.querySelector("#qte"));
  const erreur = /** @type {HTMLElement} */ (el.querySelector("#qte-erreur"));
  const zoneFocus = /** @type {HTMLElement} */ (el.querySelector("#focus-nutriment"));
  const zoneTableau = /** @type {HTMLElement} */ (el.querySelector("#tableau"));
  const zonePlat = /** @type {HTMLElement} */ (el.querySelector("#actions-plat"));
  let gActuel = depart;

  function dessinerActionsPlat() {
    const e = elementDuPlat(d, code);
    if (!e) zonePlat.innerHTML = `<button type="button" class="bouton-principal" data-plat="ajouter">Ajouter ${masse(gActuel)} à mon plat</button>`;
    else if (e.g !== gActuel) zonePlat.innerHTML = `<button type="button" class="bouton-principal" data-plat="ajouter">Mettre ${masse(gActuel)} dans mon plat (au lieu de ${masse(e.g)})</button>
      <a class="lien-plat" href="#/cuisiner/plat">Voir mon plat</a>`;
    else zonePlat.innerHTML = `<p class="dans-plat">✓ Dans mon plat : ${masse(e.g)}. <a href="#/cuisiner/plat">Voir mon plat</a></p>
      <button type="button" class="bouton-discret" data-plat="retirer">Retirer de mon plat</button>`;
  }
  zonePlat.addEventListener("click", (ev) => {
    const b = /** @type {HTMLElement} */ (ev.target).closest("[data-plat]");
    if (!b) return;
    const nomCourt = /** @type {Aliment} */ (al).nom;
    if (/** @type {HTMLElement} */ (b).dataset.plat === "ajouter") {
      mettreDansLePlat(d, code, gActuel, nut);
      annoncer(`${nomCourt} : ${masse(gActuel)} dans mon plat.`, { lien: "#/cuisiner/plat", libelle: "Voir mon plat" });
    } else {
      retirerDuPlat(d, code);
      annoncer(`${nomCourt} : retiré de mon plat.`);
    }
    dessinerActionsPlat();
    rafraichirEtapes(el);
    /** @type {HTMLElement | null} */ (zonePlat.querySelector("button"))?.focus();
  });

  /** @param {number} g */
  function dessiner(g) {
    zoneFocus.innerHTML = nut ? carteNutriment(d, /** @type {Aliment} */ (al), nut, g) : "";
    zoneTableau.innerHTML = d.nutriments.categories.map((/** @type {any} */ c) => `
      <section class="carte">
        <h2>${echapper(c.nom)}</h2>
        ${c.groupes.map((/** @type {any} */ gr) => `
          <h3>${echapper(gr.nom)}</h3>
          <table class="composition">
            <tbody>${gr.nutriments.map((/** @type {string} */ id) => ligneTableau(d, /** @type {Aliment} */ (al), id, g, id === nut)).join("")}</tbody>
          </table>`).join("")}
      </section>`).join("");
  }

  function lire() {
    const g = lireGrammes(champ.value);
    if (Number.isNaN(g)) { erreur.textContent = "Tapez un nombre de grammes, par exemple 80."; return; }
    erreur.textContent = "";
    quantites.set(code, g);
    gActuel = g;
    dessiner(g);
    dessinerActionsPlat();
  }
  champ.addEventListener("input", lire);
  el.querySelectorAll("[data-g]").forEach((b) => b.addEventListener("click", () => {
    champ.value = valeurCiqual(Number(/** @type {HTMLElement} */ (b).dataset.g));
    lire();
  }));
  dessiner(depart);
  dessinerActionsPlat();
}

/**
 * La carte du nutriment choisi : quantité, pourcentage, badges, biodisponibilité.
 * @param {Donnees} d
 * @param {Aliment} al
 * @param {string} id
 * @param {number} g
 */
function carteNutriment(d, al, id, g) {
  const def = d.nutriments.nutriments[id];
  const t = teneur(d.cat, al, id);
  const ref = reference(def);
  let detail = "";
  if (t.type === "mesure") {
    const q = (t.n * g) / 100;
    const pc = ref ? (q / ref.valeur) * 100 : null;
    const ligne = {
      aliment: al, teneur: t, masse: g, quantite: q, pourcent: pc,
      niveau: ref?.sorte === "repere" && pc !== null && g === al.portion.g ? niveau(pc) : null,
      depasseLimite: depasseLimite(d.cat, al, def, id, g),
    };
    detail = `<p class="grand">${nombre(q)} ${echapper(def.unite)} dans ${masse(g)}${pc !== null ? `, soit <strong>${pourcent(pc)}</strong> ${ref?.sorte === "limite" ? "de la limite par jour" : "du repère par jour"}` : ""}.</p>
      ${badges(ligne).replace("Une portion dépasse", "Cette quantité dépasse")}
      <p class="note">Ciqual : ${valeurCiqual(t.n / (def.facteur ?? 1))} ${def.facteur === 1000 ? "g" : echapper(def.unite)} pour 100 g${t.confiance ? ", fiabilité " + t.confiance : ""}.</p>`;
  } else if (t.type === "inconnu") {
    detail = `<p>Ciqual ne connaît pas la teneur de cet aliment : l'appli ne devine pas.</p>`;
  } else {
    detail = `<p>${texteQuantite(t, g, def.unite)} : Ciqual ne donne pas de chiffre précis.</p>`;
  }
  const msg = messages(d.biodispo, al, id);
  return `<section class="carte carte-focus">
    <h2>${echapper(def.nom)}</h2>
    ${detail}
    ${phraseReference(d, def)}
    ${msg.map((m) => `<p class="biodispo">${echapper(m.message)} <span class="note">Solidité : ${echapper(m.solidite)}. ${lienSource(d, m.source, "Source")}</span></p>`).join("")}
  </section>`;
}

/**
 * Une ligne du tableau de composition.
 * @param {Donnees} d
 * @param {Aliment} al
 * @param {string} id
 * @param {number} g
 * @param {boolean} choisi
 */
function ligneTableau(d, al, id, g, choisi) {
  const def = d.nutriments.nutriments[id];
  const t = teneur(d.cat, al, id);
  const ref = reference(def);
  let pc = "";
  if (t.type === "mesure" && ref) pc = pourcent(((t.n * g) / 100 / ref.valeur) * 100);
  const fiab = t.type !== "inconnu" && t.confiance ? `<span class="fiab" title="Fiabilité Ciqual">${t.confiance}</span>` : "";
  const alerte = t.type === "mesure" && depasseLimite(d.cat, al, def, id, g) ? ` <span class="badge alerte">au-dessus de la limite par jour</span>` : "";
  return `<tr${choisi ? ' class="choisi"' : ""}>
    <th scope="row"><a href="#/cuisiner/n/${encodeURIComponent(id)}">${echapper(def.nom)}</a></th>
    <td>${texteQuantite(t, g, def.unite)}${alerte}</td>
    <td class="pc">${pc}${fiab}</td>
  </tr>`;
}

/**
 * Allergènes repérés, motif d'exclusion et bouton « Ne plus me proposer cet aliment ».
 * @param {import("../../engine/aliments.js").Aliment} al
 * @returns {string} HTML
 */
function blocExclusion(al) {
  const ex = chargerExclusions();
  const motif = motifExclusion(al, ex);
  const noms = allergenesDe(al).map((id) => (ALLERGENES.find((a) => a.id === id)?.nom ?? id).toLowerCase());
  return `<section class="carte">
    ${motif ? `<p class="avertissement">Exclu : ${echapper(motif)}. Il n'apparaît plus dans l'explorateur ni dans les recettes (<a href="#/exclusions">modifier</a>).</p>` : ""}
    <p class="note">${noms.length ? `Allergènes repérés d'après le nom : ${echapper(noms.join(", "))}.` : "Aucun des 14 allergènes à déclarer n'est repéré dans le nom."} L'étiquette fait foi.</p>
    <button type="button" class="bouton-discret" id="retirer-aliment">${ex.aliments.has(al.code) ? "Remettre cet aliment" : "Ne plus me proposer cet aliment"}</button>
  </section>`;
}
