// Des poids qui voyagent en 8 bits, vérifiés à l'arrivée, gardés sur l'appareil, et remis en nombres à virgule au moment de servir (fabriqués par docs/souffleur/fine.py et isoler.py).
import * as reserve from './reserve.js';
const ici = async f => { const r = await fetch(new URL('../oreille/' + f, import.meta.url)); if (!r.ok) throw Error('reseau'); return new Uint8Array(await r.arrayBuffer()); }, juste = async (u, h) => btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', u)))) === h;
export const plan = async nom => JSON.parse(new TextDecoder().decode(await ici(nom + '.json')));
export async function corps(nom, h) { let q = await reserve.octets(nom + '.bin').catch(() => null); if (!q || !await juste(q, h)) { q = await ici(nom + '.bin'); if (!await juste(q, h)) throw Error('abime'); await reserve.ecrire(nom + '.bin', q).catch(() => 0); } return q; }
/** p : { octets, debut, e, q, r : longueurs des échelles, des poids en 8 bits et des poids exacts ; t : [place, nombre, rangées] ; b : [place, source, octets] } */
export function deplier(C, p) {
  const o = C.byteOffset + (p.debut || 0), E = new Float32Array(C.buffer.slice(o, o + p.e)), W = new Int8Array(C.buffer, o + p.e, p.q), S = new Uint8Array(p.octets), F = new Float32Array(S.buffer, 0, p.octets >> 2); let e = 0, w = 0;
  for (const [pos, n, c] of p.t) { const l = n / c; let k = pos / 4; for (let i = 0; i < c; i++) { const s = E[e++]; for (let j = 0; j < l; j++) F[k++] = W[w++] * s; } }
  for (const [pos, de, n] of p.b || []) S.set(new Uint8Array(C.buffer, o + p.e + p.q + de, n), pos); return S;
}
/** le modèle : son dessin, et ses poids */
export const monter = async (ort, dessin, donnees, poids) => ort.InferenceSession.create(await ici(dessin), { executionProviders: ['wasm'], graphOptimizationLevel: 'all', logSeverityLevel: 3, externalData: [{ path: donnees, data: poids }] });
