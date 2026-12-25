// @ts-check
// Mise en forme des nombres pour l'affichage, à la française. Le calcul reste en pleine précision ailleurs.
import { pourcentArrondi } from "./classement.js";

const ESPACE_FINE = "\u202F";

/**
 * Écrit une quantité lisiblement : entier au-dessus de 100 (« 1 600 »), 2 chiffres significatifs en dessous
 * (« 13 », « 2,9 », « 0,0033 »). Les tables de composition varient bien plus que cela d'un échantillon à l'autre :
 * plus de chiffres donnerait une fausse impression de précision.
 * @param {number} x
 * @returns {string}
 */
export function nombre(x) {
  if (!Number.isFinite(x) || x < 0) throw new RangeError("nombre : quantité positive attendue, reçu " + x);
  if (x === 0) return "0";
  if (x >= 100) return grouper(String(Math.round(x)));
  const s = String(Number(x.toPrecision(2)));
  if (s.includes("e")) return x.toFixed(8).replace(/0+$/, "").replace(".", ",");
  return s.replace(".", ",");
}

/**
 * Écrit une valeur de Ciqual telle que la table la donne (3 chiffres significatifs au plus), à la française.
 * @param {number} x
 * @returns {string}
 */
export function valeurCiqual(x) {
  if (!Number.isFinite(x) || x < 0) throw new RangeError("valeurCiqual : quantité positive attendue, reçu " + x);
  if (x >= 1000) return grouper(String(Math.round(x)));
  const s = String(x);
  return s.includes("e") ? x.toFixed(8).replace(/0+$/, "").replace(".", ",") : s.replace(".", ",");
}

/** @param {string} entier */
function grouper(entier) {
  return entier.replace(/\B(?=(\d{3})+(?!\d))/g, ESPACE_FINE);
}

/**
 * Pourcentage affiché : arrondi à 5 %, plafonné à « 100 % et plus », « moins de 5 % » en dessous.
 * @param {number} p
 * @returns {string}
 */
export function pourcent(p) {
  const r = pourcentArrondi(p);
  if (r >= 100) return "100" + ESPACE_FINE + "% et plus";
  if (r === 0) return "moins de 5" + ESPACE_FINE + "%";
  return r + ESPACE_FINE + "%";
}

/**
 * Masse d'aliment lisible : « 80 g », « 1 g », « 0,5 g », « 1,2 kg ».
 * @param {number} g
 * @returns {string}
 */
export function masse(g) {
  if (g >= 1000) return String(Number((g / 1000).toPrecision(2))).replace(".", ",") + ESPACE_FINE + "kg";
  return nombre(g) + ESPACE_FINE + "g";
}
