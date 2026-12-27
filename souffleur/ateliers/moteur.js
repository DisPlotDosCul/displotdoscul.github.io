// Le moteur de calcul, réglé pour cet appareil.
import * as reserve from './reserve.js';
const coeurs = navigator.hardwareConcurrency || 2;
/** combien de cœurs pour chacun : lire est plus lourd que reconnaître les voix, et il en reste un peu pour le téléphone */
export const FILS = { plume: coeurs >= 12 ? 6 : coeurs >= 8 ? 4 : coeurs >= 6 ? 3 : 2, ouie: coeurs >= 12 ? 4 : coeurs >= 8 ? 3 : coeurs >= 4 ? 2 : 1 };
/** ce navigateur connaît-il l'instruction qui multiplie seize nombres d'un coup ? (extension « relaxed SIMD ») */
export const saitVite = () => { try { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 19, 1, 17, 0, 65, 1, 253, 15, 65, 2, 253, 15, 65, 3, 253, 15, 253, 147, 2, 11])); } catch { return false; } };
/** Trois moteurs : gpu, la carte graphique ; vite, le processeur avec cette instruction ; sinon celui qui marche partout. */
export async function moteur(fils, { gpu, vite } = {}) {
  const m = await import(gpu ? '../moteur/ort.jspi.min.mjs' : '../moteur/ort.wasm.min.mjs'), ici = f => new URL('../moteur/' + f, import.meta.url).href; m.env.wasm.wasmPaths = vite && !gpu ? { mjs: ici('ort-wasm-relaxedsimd-threaded.mjs'), wasm: ici('ort-wasm-relaxedsimd-threaded.wasm') } : ici('');
  m.env.wasm.numThreads = self.crossOriginIsolated ? fils : 1; m.env.logLevel = 'error'; return m;
}
export const session = async (ort, n, d, gpu) => ort.InferenceSession.create(await reserve.octets(n), { executionProviders: [gpu ? 'webgpu' : 'wasm'], graphOptimizationLevel: 'all', logSeverityLevel: 3, ...(d ? { externalData: [{ path: d, data: await reserve.octets(d) }] } : {}) });
/** un modèle dont les poids ont été relus en 8 bits ; sur(p) pendant la première fois */
export async function leger(ort, nom, sur, garder) {
  const ici = f => fetch(new URL('../oreille/' + f, import.meta.url)).then(r => { if (!r.ok) throw Error('reseau'); return r; }), plan = await (await ici(nom + '.json')).json(), w = await reserve.alleger(plan, sur, garder);
  return ort.InferenceSession.create(new Uint8Array(await (await ici(nom + '.onnx')).arrayBuffer()), { executionProviders: ['wasm'], graphOptimizationLevel: 'all', logSeverityLevel: 3, externalData: [{ path: plan.nom, data: w }] });
}
/** une moitié d'un gros modèle ; ses poids sont déjà relus */
export async function moitie(ort, plan, nom) { const r = await fetch(new URL(`../oreille/${nom}.onnx`, import.meta.url)); if (!r.ok) throw Error('reseau'); return ort.InferenceSession.create(new Uint8Array(await r.arrayBuffer()), { executionProviders: ['wasm'], graphOptimizationLevel: 'all', logSeverityLevel: 3, externalData: [{ path: plan.nom, data: await reserve.octets(plan.nom) }] }); }
/** Un atelier dit « bonjour » dès qu'il est prêt. Juste après une mise à jour de l'appli, il arrive que le navigateur n'en livre jamais le code, sans le dire : on en ouvre alors un autre. */
export const ouvrirAtelier = url => new Promise((ok, non) => { let n = 0; const tenter = () => { const w = new Worker(url, { type: 'module' }), t = setTimeout(() => { w.terminate(); if (++n < 4) tenter(); else non(Error('atelier')); }, 10000 + 10000 * n); w.onmessage = e => { if (!e.data?.bonjour) return; clearTimeout(t); w.onmessage = w.onerror = null; ok(w); }; w.onerror = e => { clearTimeout(t); w.terminate(); non(Error(e.message || 'atelier')); }; }; tenter(); });
