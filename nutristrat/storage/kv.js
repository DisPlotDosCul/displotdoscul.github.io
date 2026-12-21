// @ts-check
// Stockage clé-valeur sur l'appareil. Tout passe par ici : le jour où l'appli est emballée avec Capacitor,
// seul ce fichier change. Si le navigateur refuse le stockage (navigation privée stricte), on garde en mémoire
// le temps de la visite, sans planter.
const PREFIXE = "nutristrat.";
/** @type {Map<string, string>} */
const memoire = new Map();

/**
 * @param {string} cle
 * @returns {any} la valeur enregistrée (JSON), ou undefined
 */
export function lire(cle) {
  let brut = null;
  try { brut = localStorage.getItem(PREFIXE + cle); } catch { brut = memoire.get(cle) ?? null; }
  if (brut === null) return undefined;
  try { return JSON.parse(brut); } catch { return undefined; }
}

/**
 * @param {string} cle
 * @param {any} valeur une valeur JSON ; undefined efface la clé
 */
export function ecrire(cle, valeur) {
  if (valeur === undefined) {
    try { localStorage.removeItem(PREFIXE + cle); } catch { memoire.delete(cle); }
    return;
  }
  const brut = JSON.stringify(valeur);
  try { localStorage.setItem(PREFIXE + cle, brut); } catch { memoire.set(cle, brut); }
}
