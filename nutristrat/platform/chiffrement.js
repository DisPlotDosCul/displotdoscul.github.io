// @ts-check
// Chiffrement des notes du crayon pour la tâche du soir de Claude, comme dans le Ciné-club :
// la note est chiffrée avec une clé AES-GCM de 256 bits tirée au hasard, et cette clé est chiffrée avec la clé
// publique de la tâche (RSA-OAEP, SHA-256). Seule la tâche, qui garde la clé privée, peut relire la note.
// Marche dans le navigateur comme dans Node (tests).

/** Clé publique de la tâche du soir NutriStrat (format SPKI, en base64). La clé privée n'est que dans la tâche. */
export const CLE_PUBLIQUE_TACHE = "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAt78MwRy+73Qzg5Z34u3k1w1/H43IYR5xSkWe1vabhFPa50iMmx7qfKp2zuVA9fVubRWL1FOUXo32NFJI+Jvii/LHEMfdnKcKp0NLtPyL9vaR9Tshgafza45ZuQ1/YllMmmstb065dxdg6QP5eokvx5YzVXRUQ2mbg0AnS+bXtlPyRCtX1VJsB3rwvRdwtLvON/yxPIrTqY+4c8W6zEW6lkCjOkjqcYyJmrAU1BBz9rWEIzJZDT8hVTHG/gY74sPbJOiG38tBzVGXkWkI3ES0WGdZ97TYVIHuBUSniZz8bwxwUdxKO57HjeeqIsiHNd6C8ht7R2MhQHrMGojl3EHJsQIDAQAB";

/** @param {ArrayBuffer | Uint8Array} buf */
export function versBase64(buf) {
  const a = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]);
  return btoa(s);
}

/** @param {string} b64 */
export function depuisBase64(b64) {
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

/**
 * @param {unknown} objet ce qui sera relu par la tâche (rendu en JSON)
 * @param {string} [clePublique] SPKI en base64 ; par défaut celle de la tâche du soir
 * @returns {Promise<{ k: string, iv: string, c: string }>} clé AES chiffrée, vecteur d'initialisation, texte chiffré
 */
export async function chiffrerPour(objet, clePublique = CLE_PUBLIQUE_TACHE) {
  const subtle = globalThis.crypto.subtle;
  const pub = await subtle.importKey("spki", depuisBase64(clePublique), { name: "RSA-OAEP", hash: "SHA-256" }, false, ["encrypt"]);
  const aes = await subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt"]);
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const c = await subtle.encrypt({ name: "AES-GCM", iv }, aes, new TextEncoder().encode(JSON.stringify(objet)));
  const k = await subtle.encrypt({ name: "RSA-OAEP" }, pub, await subtle.exportKey("raw", aes));
  return { k: versBase64(k), iv: versBase64(iv), c: versBase64(c) };
}
