// @ts-check
// Nombres : le moteur calcule en pleine précision et n'arrondit qu'une fois, pour l'affichage.
// Fonctions pures : ni page, ni stockage.

/**
 * Arrondit à `decimales` chiffres après la virgule, moitié vers le haut (8,45 → 8,5).
 * On nettoie d'abord le bruit des nombres à virgule flottante : 1,005 × 100 vaut 100,49999999999999 en JavaScript,
 * ce qui donnerait 1,00 au lieu de 1,01 avec un simple Math.round.
 * @param {number} x nombre positif ou nul
 * @param {number} [decimales=1]
 * @returns {number}
 */
export function arrondir(x, decimales = 1) {
  if (!Number.isFinite(x)) throw new RangeError("arrondir : nombre attendu, reçu " + x);
  if (x < 0) throw new RangeError("arrondir : nombre positif attendu, reçu " + x);
  if (!Number.isInteger(decimales) || decimales < 0 || decimales > 6) throw new RangeError("arrondir : 0 à 6 décimales");
  const f = 10 ** decimales;
  const net = Number((x * f).toPrecision(15));
  return Math.round(net) / f;
}

/**
 * Écrit un nombre à la française avec un nombre fixe de décimales : 8.4 → « 8,4 », 10 → « 10,0 ».
 * @param {number} x
 * @param {number} [decimales=1]
 * @returns {string}
 */
export function enFrancais(x, decimales = 1) {
  return arrondir(x, decimales).toFixed(decimales).replace(".", ",");
}

/**
 * Somme d'une liste de nombres, compensée (Kahan-Neumaier) : l'erreur ne s'accumule pas sur de longues listes.
 * @param {number[]} valeurs
 * @returns {number}
 */
export function somme(valeurs) {
  let s = 0, c = 0;
  for (const v of valeurs) {
    if (!Number.isFinite(v)) throw new RangeError("somme : nombre attendu, reçu " + v);
    const t = s + v;
    c += Math.abs(s) >= Math.abs(v) ? (s - t) + v : (v - t) + s;
    s = t;
  }
  return s + c;
}
