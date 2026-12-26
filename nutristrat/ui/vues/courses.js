// @ts-check
// Liste de courses : ce qu'il faut acheter pour le plat, rangé par rayon, à cocher au magasin.
// Le riz, les pâtes, les lentilles et les haricots choisis cuits s'achètent secs : la quantité est convertie.
import { aAcheter } from "../../engine/plat.js";
import { masse } from "../../engine/affichage.js";
import { echapper, etapes, annoncer } from "../html.js";
import { platActuel, modifierElement } from "../plat-etat.js";
import { lienSource } from "./nutriment.js";
import { partagerTexte, copierTexte, peutPartager } from "../../platform/web.js";
import { compteurPersonnes, brancherCompteur, personnes, textePersonnes } from "../personnes.js";

/** @typedef {import("../donnees.js").Donnees} Donnees */
/** @typedef {import("../../engine/plat.js").Element} Element */

/**
 * Ce qu'on lit sur la liste pour un élément : « Lentilles sèches : environ 37 g » ou « Carotte, crue : 80 g ».
 * @param {Donnees} d
 * @param {Element} e
 * @param {number} [n] nombre de personnes : le plat est la part d'une personne
 * @returns {{ titre: string, quantite: string, precision: string, source?: string }}
 */
export function ligneAchat(d, e, n = 1) {
  const al = /** @type {import("../../engine/aliments.js").Aliment} */ (d.parCode.get(e.code));
  const g = e.g * n;
  const a = aAcheter(al, g, d.achats);
  if (!a.nom) return { titre: al.nom, quantite: masse(g), precision: "" };
  const titre = a.nom.charAt(0).toUpperCase() + a.nom.slice(1);
  return {
    titre,
    quantite: "environ " + masse(a.g),
    precision: `pour ${masse(g)} une fois cuit (« ${al.nom} »)${a.detail ? ", " + a.detail : ""}`,
    source: a.source,
  };
}

/**
 * @param {HTMLElement} el
 * @param {Donnees} d
 */
export function afficher(el, d) {
  document.title = "Liste de courses · NutriStrat";
  const plat = platActuel(d);
  const aAcheterListe = plat.filter((e) => !e.aiDeja);
  const dejaLa = plat.filter((e) => e.aiDeja);
  const groupes = Object.entries(d.familles.groupes);
  const n = personnes();

  if (plat.length === 0) {
    el.innerHTML = `
      <p class="retour"><a href="#/cuisiner/plat">← Mon plat</a></p>
      <h1 tabindex="-1">Liste de courses</h1>
      ${etapes(2)}
      <section class="carte"><p>Le plat est vide : ajoutez des aliments depuis l'explorateur de nutriments.</p>
        <a class="bouton-principal" href="#/cuisiner">Choisir un nutriment</a></section>`;
    return;
  }

  const sources = new Set();
  const rayons = groupes.map(([cle, nomGroupe]) => {
    const dans = aAcheterListe.filter((e) => d.parCode.get(e.code)?.groupe === cle);
    if (!dans.length) return "";
    return `<h2 class="rayon">${echapper(nomGroupe)}</h2>
      <ul class="courses">${dans.map((e) => {
        const l = ligneAchat(d, e, n);
        if (l.source) sources.add(l.source);
        return `<li><label class="case-courses">
          <input type="checkbox" data-code="${e.code}"${e.dansPanier ? " checked" : ""}>
          <span><strong>${echapper(l.titre)}</strong> : ${l.quantite}${l.precision ? `<span class="note bloc">${echapper(l.precision)}</span>` : ""}</span>
        </label></li>`;
      }).join("")}</ul>`;
  }).join("");

  el.innerHTML = `
    <p class="retour"><a href="#/cuisiner/plat">← Mon plat</a></p>
    <h1 tabindex="-1">Liste de courses</h1>
    ${etapes(2)}
    ${compteurPersonnes(n)}
    <p class="chapeau">Le plat choisi est la part d'une personne : les quantités sont multipliées. Cochez au fur et à mesure dans le magasin.</p>
    ${aAcheterListe.length ? rayons : `<section class="carte"><p>Vous avez déjà tout ce qu'il faut.</p></section>`}
    <p class="resume" id="reste" role="status"></p>
    <div class="actions-courses">
      ${aAcheterListe.length ? `<button type="button" class="bouton-principal" id="partager">${peutPartager() ? "Partager la liste" : "Copier la liste"}</button>
      <button type="button" class="bouton-discret" id="decocher">Tout décocher</button>` : ""}
    </div>
    ${dejaLa.length ? `<section class="carte">
      <h2>Déjà chez moi</h2>
      <ul class="deja">${dejaLa.map((e) => `<li><span>${echapper(d.parCode.get(e.code)?.nom ?? "")}</span>
        <button type="button" class="bouton-discret" data-acheter="${e.code}">À acheter</button></li>`).join("")}</ul>
    </section>` : ""}
    ${sources.size ? `<p class="note">Quantité sèche = quantité cuite ÷ rendement de cuisson mesuré (${d.achats.regles.map((/** @type {any} */ r) => `${echapper(r.achat)} ×${String(r.rendement).replace(".", ",")}`).join(", ")}). Source : ${[...sources].map((s) => lienSource(d, s, "Bognár 2002")).join(", ")}.</p>` : ""}`;

  brancherCompteur(el, () => { const y = window.scrollY; afficher(el, d); window.scrollTo(0, y); });
  const reste = /** @type {HTMLElement} */ (el.querySelector("#reste"));
  function compter() {
    const p = platActuel(d).filter((e) => !e.aiDeja);
    const n = p.filter((e) => !e.dansPanier).length;
    reste.textContent = p.length === 0 ? "" : n === 0 ? "Tout est dans le panier." : `Encore ${n} article${n > 1 ? "s" : ""} à prendre.`;
  }

  el.querySelectorAll('input[type="checkbox"][data-code]').forEach((x) => x.addEventListener("change", () => {
    const c = /** @type {HTMLInputElement} */ (x);
    modifierElement(d, Number(c.dataset.code), { dansPanier: c.checked });
    compter();
  }));
  el.querySelector("#decocher")?.addEventListener("click", () => {
    for (const e of platActuel(d)) if (e.dansPanier) modifierElement(d, e.code, { dansPanier: false });
    el.querySelectorAll('input[type="checkbox"][data-code]').forEach((c) => { /** @type {HTMLInputElement} */ (c).checked = false; });
    compter();
  });
  el.querySelector("#partager")?.addEventListener("click", async () => {
    const texte = texteListe(d);
    const r = await partagerTexte("Liste de courses", texte);
    if (r === "copie") annoncer("Liste copiée : vous pouvez la coller dans un message ou une note.");
    else if (r === "echec") {
      const ok = await copierTexte(texte);
      annoncer(ok === "copie" ? "Liste copiée." : "Impossible de copier sur cet appareil.");
    }
  });
  el.querySelectorAll("[data-acheter]").forEach((b) => b.addEventListener("click", () => {
    modifierElement(d, Number(/** @type {HTMLElement} */ (b).dataset.acheter), { aiDeja: false, dansPanier: false });
    afficher(el, d);
    /** @type {HTMLElement | null} */ (el.querySelector("h1"))?.focus();
  }));
  compter();
}

/**
 * La liste en texte simple, pour la partager ou la coller dans une note.
 * @param {Donnees} d
 * @returns {string}
 */
export function texteListe(d) {
  const plat = platActuel(d).filter((e) => !e.aiDeja);
  const n = personnes();
  const lignes = [`Liste de courses (NutriStrat), pour ${textePersonnes(n)}`];
  for (const [cle, nomGroupe] of Object.entries(d.familles.groupes)) {
    const dans = plat.filter((e) => d.parCode.get(e.code)?.groupe === cle);
    if (!dans.length) continue;
    lignes.push("", String(nomGroupe));
    for (const e of dans) {
      const l = ligneAchat(d, e, n);
      lignes.push(`${e.dansPanier ? "☑" : "☐"} ${l.titre} : ${l.quantite.replace(/\u202F/g, " ")}`);
    }
  }
  return lignes.join("\n");
}
